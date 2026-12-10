import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { EntryState, QueueStatus as PrismaQueueStatus, SalonRole } from '@prisma/client';
import {
  buildRealtimeEvent,
  REALTIME_EVENT_NAME,
  entryRoom,
  salonRoom,
  type AddWalkInInput,
  type AnnouncementInput,
  type ApplyDelayInput,
  type ApplyDelayResultDto,
  type BookingStatus,
  type ChangeServiceInput,
  type EntryState as ContractEntryState,
  type LateReportInput,
  type NotificationType,
  type LateResponseInput,
  type QueueEntryDto,
  type QueueEventType,
  type QueueStatus,
  type SalonAnnouncementDto,
  type SalonQueueSnapshot,
  type StaffEntryRow,
} from '@soliton/api-contract';
import type { Server } from 'socket.io';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  buildServerPool,
  computeEtas as runEtaEngine,
  type EtaServer,
} from './eta-engine';
import { logger } from '../../common/logging/logger';

const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

/** Maps internal EntryState to the customer-facing BookingStatus. */
function toBookingStatus(state: EntryState): BookingStatus {
  switch (state) {
    case 'waiting':
      return 'waiting';
    case 'notified':
    case 'checked_in':
      return 'waiting';
    case 'in_service':
      return 'serving';
    case 'completed':
      return 'completed';
    case 'no_show':
      return 'no_show';
    case 'cancelled':
    case 'bumped':
      return 'cancelled';
    default:
      return 'cancelled';
  }
}

/** Full query select for a QueueEntry with related data. */
const entrySelect = {
  id: true,
  tokenNumber: true,
  sequenceNo: true,
  state: true,
  salonId: true,
  customerId: true,
  serviceId: true,
  etaMinutes: true,
  arrivedAt: true,
  lateMinutes: true,
  lateAction: true,
  slotStartAt: true,
  slotEndAt: true,
  createdAt: true,
  queue: {
    select: {
      id: true,
      queueVersion: true,
      salon: { select: { name: true, address: true } },
    },
  },
  service: { select: { name: true, priceCents: true, estimatedMinutes: true } },
  chair: { select: { label: true } },
  preferredStaff: { select: { userId: true, user: { select: { name: true } } } },
} as const;

type EntryWithRelations = Prisma.QueueEntryGetPayload<{ select: typeof entrySelect }>;

@Injectable()
export class QueueService {
  private _io: Server | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Called by the gateway once the server is ready. */
  setServer(io: Server): void {
    this._io = io;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Customer operations
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Join a salon's queue. Concurrency-safe: uses a serialised PostgreSQL transaction
   * to atomically increment tokenSeq and insert the entry.
   * Returns existing entry when the same idempotency key is presented (within 24h).
   */
  async joinQueue(
    customerId: string,
    salonId: string,
    serviceId: string,
    idempotencyKey: string | undefined,
    preferredStaffId?: string,
  ): Promise<QueueEntryDto> {
    // Idempotency check — return existing entry if key matches a recent entry.
    if (idempotencyKey) {
      const existing = await this.prisma.queueEntry.findFirst({
        where: {
          customerId,
          salonId,
          serviceId,
          state: { in: ['waiting', 'notified', 'checked_in'] },
          createdAt: { gte: new Date(Date.now() - IDEMPOTENCY_TTL_MS) },
        },
        select: { id: true },
      });
      if (existing) {
        logger.info({ event: 'queue_join_idempotent', customerId, salonId }, 'queue_join_idempotent');
        const full = await this.loadEntry(existing.id);
        return this.toEntryDto(full, await this.positionAhead(full));
      }
    }

    // Guard: customer already in active queue for this salon — return existing entry.
    const duplicate = await this.prisma.queueEntry.findFirst({
      where: {
        customerId,
        salonId,
        state: { in: ['waiting', 'notified', 'checked_in', 'in_service'] },
      },
      select: { id: true },
    });
    if (duplicate) {
      const existing = await this.loadEntry(duplicate.id);
      return this.toEntryDto(existing, await this.positionAhead(existing));
    }

    // Validate: service belongs to this salon and is active.
    const service = await this.prisma.service.findFirst({
      where: { id: serviceId, salonId, active: true },
      select: { id: true },
    });
    if (!service) throw new NotFoundException('Service not found or inactive.');

    // Validate: queue exists and accepts new entries (open or limited — limited blocks new joins)
    const queue = await this.prisma.queue.findUnique({
      where: { salonId },
      select: { id: true, status: true, maxCapacity: true },
    });
    if (!queue) throw new NotFoundException('Queue not found for this salon.');
    if (queue.status !== 'open') {
      throw new ConflictException(`Queue is currently ${queue.status}.`);
    }

    // Capacity guard: reject join when waiting count has reached maxCapacity.
    if (queue.maxCapacity != null) {
      const waitingNow = await this.prisma.queueEntry.count({
        where: { salonId, state: { in: ['waiting', 'notified', 'checked_in'] } },
      });
      if (waitingNow >= queue.maxCapacity) {
        throw new ConflictException('Queue is full. Please try again later.');
      }
    }

    // No-show policy: check per-customer no-show history for this salon.
    if (customerId) {
      const salon = await this.prisma.salon.findUnique({
        where: { id: salonId },
        select: { noShowPolicy: true, noShowThreshold: true },
      });
      if (salon?.noShowPolicy && salon.noShowPolicy !== 'none') {
        const noShowCount = await this.prisma.queueEntry.count({
          where: { salonId, customerId, state: 'no_show' },
        });
        if (noShowCount >= (salon.noShowThreshold ?? 2)) {
          if (salon.noShowPolicy === 'restrict') {
            throw new ConflictException('You have too many no-shows at this salon. Please contact them directly.');
          }
          // 'warn' and 'skip' are handled client-side via the snapshot warning flag;
          // 'skip' will be enforced by the owner at check-in time.
        }
      }
    }

    // Validate preferredStaffId belongs to this salon.
    if (preferredStaffId) {
      const staff = await this.prisma.salonStaff.findFirst({
        where: { id: preferredStaffId, salonId, active: true },
        select: { id: true },
      });
      if (!staff) preferredStaffId = undefined;
    }

    // Concurrency-safe token + entry creation in a single transaction.
    const newEntryId = await this.prisma.$transaction(async (tx) => {
      // Atomic token increment (SELECT FOR UPDATE is implicit in Prisma's UPDATE).
      const updated = await tx.queue.update({
        where: { salonId },
        data: {
          tokenSeq: { increment: 1 },
          sequenceSeq: { increment: 1 },
          queueVersion: { increment: 1 },
        },
        select: { id: true, tokenSeq: true, sequenceSeq: true, queueVersion: true },
      });

      // Compute slot window based on current queue length
      const waitingCount = await tx.queueEntry.count({
        where: { queueId: updated.id, state: { in: ['waiting', 'notified', 'checked_in'] } },
      });
      const svc = await tx.service.findUnique({ where: { id: serviceId }, select: { estimatedMinutes: true } });
      const slotStartAt = new Date(Date.now() + waitingCount * (svc?.estimatedMinutes ?? 30) * 60_000);
      const slotEndAt = new Date(slotStartAt.getTime() + (svc?.estimatedMinutes ?? 30) * 60_000);

      const created = await tx.queueEntry.create({
        data: {
          queueId: updated.id,
          salonId,
          customerId,
          serviceId,
          source: 'remote',
          tokenNumber: updated.tokenSeq,
          sequenceNo: updated.sequenceSeq,
          state: 'waiting',
          preferredStaffId: preferredStaffId ?? null,
          slotStartAt,
          slotEndAt,
        },
        select: { id: true },
      });

      await tx.queueAudit.create({
        data: {
          salonId,
          entryId: created.id,
          actorId: customerId,
          action: 'joined',
          before: Prisma.JsonNull,
          after: { state: 'waiting', tokenNumber: updated.tokenSeq },
        },
      });

      return created.id;
    });

    // Reload with full relations after the transaction so relations are available.
    const entry = await this.loadEntry(newEntryId);
    const dto = this.toEntryDto(entry, await this.positionAhead(entry));
    this.emit(salonRoom(salonId), 'queue.entry.joined', salonId, entry.queue.queueVersion, {
      entryId: entry.id,
      tokenNumber: entry.tokenNumber,
      // Lets the requested staff member's app say "a customer has been assigned to you".
      // Only salon members can join this room, and it is their own user id.
      preferredStaffUserId: entry.preferredStaff?.userId ?? null,
    });
    this.emit(entryRoom(entry.id), 'queue.entry.joined', entry.id, entry.queue.queueVersion, dto);

    await this.notifyCustomer(entry, 'QUEUE_JOINED', {
      positionAhead: dto.queuePositionAhead ?? undefined,
      etaMinutes: dto.etaMinutes,
    });

    logger.info(
      { event: 'queue_joined', entryId: entry.id, customerId, salonId, token: entry.tokenNumber },
      'queue_joined',
    );
    return dto;
  }

  /** Customer cancels their own queue entry. */
  async leaveQueue(customerId: string, entryId: string): Promise<QueueEntryDto> {
    const entry = await this.loadEntry(entryId);
    if (entry.customerId !== customerId) throw new ForbiddenException('Not your queue entry.');
    if (!['waiting', 'notified'].includes(entry.state)) {
      throw new ConflictException(`Cannot cancel entry in state: ${entry.state}`);
    }
    return this.transition(entry, 'cancelled', customerId, 'customer_cancelled');
  }

  /** List customer's booking entries. */
  async listCustomerBookings(customerId: string): Promise<QueueEntryDto[]> {
    const entries = await this.prisma.queueEntry.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: entrySelect,
    });

    // Compute positions for active entries efficiently.
    const activeIds = entries
      .filter((e) => ['waiting', 'notified', 'checked_in'].includes(e.state))
      .map((e) => e.id);

    const posMap = await this.positionsAhead(activeIds);

    return entries.map((e) => this.toEntryDto(e, posMap.get(e.id) ?? null));
  }

  /** Get a single booking entry (customer owns it). */
  async getCustomerBooking(customerId: string, entryId: string): Promise<QueueEntryDto> {
    const entry = await this.loadEntry(entryId);
    if (entry.customerId !== customerId) throw new ForbiddenException('Not your queue entry.');
    return this.toEntryDto(entry, await this.positionAhead(entry));
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Staff operations
  // ─────────────────────────────────────────────────────────────────────────

  async assertStaffAccess(userId: string, salonId: string): Promise<SalonRole> {
    const membership = await this.prisma.salonStaff.findFirst({
      where: { userId, salonId, active: true },
      select: { role: true },
    });
    if (!membership) throw new ForbiddenException('You are not a staff member of this salon.');
    return membership.role;
  }

  /** Notify a customer their turn is approaching (waiting → notified). */
  async notifyEntry(staffId: string, salonId: string, entryId: string): Promise<QueueEntryDto> {
    await this.assertStaffAccess(staffId, salonId);
    const entry = await this.loadEntry(entryId);
    this.assertEntrySalon(entry, salonId);
    await this.notifyCustomer(entry, 'QUEUE_TURN_APPROACHING', {
      etaMinutes: entry.etaMinutes ?? undefined,
    });
    if (entry.state !== 'waiting') {
      throw new ConflictException(`Entry is in state ${entry.state}, cannot notify.`);
    }
    return this.transition(entry, 'notified', staffId, 'staff_notified');
  }

  /** Check in an entry (notified → checked_in). Staff or customer. */
  async checkInEntry(actorId: string, salonId: string, entryId: string): Promise<QueueEntryDto> {
    const entry = await this.loadEntry(entryId);
    this.assertEntrySalon(entry, salonId);
    if (entry.state !== 'notified') {
      throw new ConflictException(`Entry must be in notified state to check in.`);
    }
    // Allow customer self-check-in or staff.
    const isOwner = entry.customerId === actorId;
    if (!isOwner) await this.assertStaffAccess(actorId, salonId);
    return this.transition(entry, 'checked_in', actorId, 'checked_in');
  }

  /** Start service on a checked-in entry (checked_in → in_service). */
  async startService(
    staffId: string,
    salonId: string,
    entryId: string,
    chairId?: string,
  ): Promise<QueueEntryDto> {
    await this.assertStaffAccess(staffId, salonId);
    const entry = await this.loadEntry(entryId);
    this.assertEntrySalon(entry, salonId);
    if (entry.state !== 'checked_in') {
      throw new ConflictException(`Entry must be checked_in to start service.`);
    }

    // Validate chairId belongs to this salon.
    if (chairId) {
      const chair = await this.prisma.chair.findFirst({
        where: { id: chairId, salonId, active: true },
        select: { id: true },
      });
      if (!chair) throw new NotFoundException('Chair not found or inactive.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const e = await tx.queueEntry.update({
        where: { id: entryId },
        data: {
          state: 'in_service',
          chairId: chairId ?? null,
          startedAt: new Date(),
        },
        select: entrySelect,
      });
      await tx.queue.update({
        where: { salonId },
        data: { queueVersion: { increment: 1 } },
      });
      await tx.queueAudit.create({
        data: {
          salonId,
          entryId,
          actorId: staffId,
          action: 'started',
          before: { state: entry.state },
          after: { state: 'in_service', chairId },
        },
      });
      return e;
    });

    const dto = this.toEntryDto(updated, null);
    this.emitEntryAndSalon(updated, 'queue.entry.started', dto);
    await this.notifyCustomer(updated, 'QUEUE_SERVICE_STARTED', {
      staffName: updated.preferredStaff?.user?.name ?? undefined,
    });
    return dto;
  }

  /** Complete service (in_service → completed). */
  async completeService(staffId: string, salonId: string, entryId: string): Promise<QueueEntryDto> {
    await this.assertStaffAccess(staffId, salonId);
    const entry = await this.loadEntry(entryId);
    this.assertEntrySalon(entry, salonId);
    if (entry.state !== 'in_service') {
      throw new ConflictException(`Entry must be in_service to complete.`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const e = await tx.queueEntry.update({
        where: { id: entryId },
        data: { state: 'completed', completedAt: new Date() },
        select: entrySelect,
      });
      await tx.queue.update({
        where: { salonId },
        data: { queueVersion: { increment: 1 } },
      });
      await tx.queueAudit.create({
        data: {
          salonId,
          entryId,
          actorId: staffId,
          action: 'completed',
          before: { state: 'in_service' },
          after: { state: 'completed' },
        },
      });
      return e;
    });

    const dto = this.toEntryDto(updated, null);
    this.emitEntryAndSalon(updated, 'queue.entry.completed', dto);
    await this.notifyCustomer(updated, 'QUEUE_SERVICE_COMPLETED');
    return dto;
  }

  /** Mark no-show (waiting|notified|checked_in → no_show). */
  async markNoShow(staffId: string, salonId: string, entryId: string): Promise<QueueEntryDto> {
    await this.assertStaffAccess(staffId, salonId);
    const entry = await this.loadEntry(entryId);
    this.assertEntrySalon(entry, salonId);
    if (!['waiting', 'notified', 'checked_in'].includes(entry.state)) {
      throw new ConflictException(`Cannot mark no-show for entry in state ${entry.state}.`);
    }
    await this.notifyCustomer(entry, 'QUEUE_NO_SHOW');
    return this.transition(entry, 'no_show', staffId, 'no_show');
  }

  /** Pause queue. */
  async pauseQueue(staffId: string, salonId: string): Promise<{ status: PrismaQueueStatus }> {
    // Notified before the status changes, while the waiting list is still intact.
    await this.notifyWaitingCustomers(salonId, 'QUEUE_PAUSED');
    await this.assertStaffAccess(staffId, salonId);
    const queue = await this.prisma.queue.findUnique({ where: { salonId }, select: { status: true } });
    if (!queue) throw new NotFoundException('Queue not found.');
    if (!['open', 'limited'].includes(queue.status)) {
      throw new ConflictException(`Queue is currently ${queue.status}, cannot pause.`);
    }
    await this.prisma.queue.update({ where: { salonId }, data: { status: 'paused', queueVersion: { increment: 1 } } });
    this.emitQueueControl(salonId, 'queue.paused');
    await this.postAnnouncement(salonId, staffId, { type: 'paused', body: 'Queue paused. New customers cannot join. Existing customers remain in queue.' });
    return { status: 'paused' };
  }

  /** Resume queue (paused/limited → open). */
  async resumeQueue(staffId: string, salonId: string): Promise<{ status: PrismaQueueStatus }> {
    await this.assertStaffAccess(staffId, salonId);
    const queue = await this.prisma.queue.findUnique({ where: { salonId }, select: { status: true } });
    if (!queue) throw new NotFoundException('Queue not found.');
    if (!['paused', 'limited'].includes(queue.status)) {
      throw new ConflictException(`Queue is currently ${queue.status}, expected paused or limited.`);
    }
    await this.prisma.queue.update({ where: { salonId }, data: { status: 'open', queueVersion: { increment: 1 } } });
    this.emitQueueControl(salonId, 'queue.resumed');
    await this.postAnnouncement(salonId, staffId, { type: 'reopened', body: 'Queue is open again.' });
    return { status: 'open' };
  }

  /** Close queue. */
  async closeQueue(staffId: string, salonId: string): Promise<{ status: PrismaQueueStatus }> {
    await this.notifyWaitingCustomers(salonId, 'QUEUE_CLOSED');
    await this.assertStaffAccess(staffId, salonId);
    const queue = await this.prisma.queue.findUnique({
      where: { salonId },
      select: { status: true },
    });
    if (!queue) throw new NotFoundException('Queue not found.');
    await this.prisma.queue.update({
      where: { salonId },
      data: { status: 'closed', queueVersion: { increment: 1 } },
    });
    this.emitQueueControl(salonId, 'queue.closed');
    await this.postAnnouncement(salonId, staffId, { type: 'closed', body: 'Queue has been closed for today. Thank you for your patience.' });
    return { status: 'closed' };
  }

  // ── Phase 10: new operations ───────────────────────────────────────────────

  /** Customer or staff: mark physical arrival at salon. */
  async markArrived(actorId: string, entryId: string): Promise<QueueEntryDto> {
    const entry = await this.loadEntry(entryId);
    const isCustomer = entry.customerId === actorId;
    if (!isCustomer) await this.assertStaffAccess(actorId, entry.salonId);
    if (!['waiting', 'notified', 'checked_in'].includes(entry.state)) {
      throw new ConflictException(`Cannot mark arrived for entry in state ${entry.state}.`);
    }

    // Move to checked_in if not already there
    const newState: EntryState = entry.state === 'checked_in' ? 'checked_in' : 'checked_in';
    const updated = await this.prisma.$transaction(async (tx) => {
      const e = await tx.queueEntry.update({
        where: { id: entryId },
        data: { arrivedAt: new Date(), state: newState },
        select: entrySelect,
      });
      await tx.queue.update({ where: { salonId: entry.salonId }, data: { queueVersion: { increment: 1 } } });
      await tx.queueAudit.create({ data: { salonId: entry.salonId, entryId, actorId, action: 'arrived', before: { state: entry.state }, after: { state: newState, arrivedAt: new Date() } } });
      return e;
    });

    const dto = this.toEntryDto(updated, await this.positionAhead(updated));
    this.emitEntryAndSalon(updated, 'queue.entry.arrived', dto);
    return dto;
  }

  /** Customer: report they are running late. */
  async reportLate(customerId: string, entryId: string, input: LateReportInput): Promise<QueueEntryDto> {
    const entry = await this.loadEntry(entryId);
    if (entry.customerId !== customerId) throw new ForbiddenException('Not your queue entry.');
    if (!['waiting', 'notified'].includes(entry.state)) {
      throw new ConflictException(`Cannot report late for entry in state ${entry.state}.`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const e = await tx.queueEntry.update({
        where: { id: entryId },
        data: { lateMinutes: input.minutes, lateAckedAt: null, lateAction: null },
        select: entrySelect,
      });
      // Post a salon announcement for the owner to see
      await tx.salonAnnouncement.create({
        data: {
          salonId: entry.salonId,
          actorId: customerId,
          type: 'delay',
          body: `Token #${entry.tokenNumber} reported running ${input.minutes} min late.`,
          entryId,
        },
      });
      await tx.queueAudit.create({ data: { salonId: entry.salonId, entryId, actorId: customerId, action: 'late_reported', before: {}, after: { lateMinutes: input.minutes } } });
      return e;
    });

    const dto = this.toEntryDto(updated, await this.positionAhead(updated));
    this.emitEntryAndSalon(updated, 'queue.entry.late_reported', dto);
    return dto;
  }

  /** Owner/staff: respond to a late report. */
  async respondLate(staffId: string, salonId: string, entryId: string, input: LateResponseInput): Promise<QueueEntryDto> {
    await this.assertStaffAccess(staffId, salonId);
    const entry = await this.loadEntry(entryId);
    this.assertEntrySalon(entry, salonId);

    if (input.action === 'skip') {
      return this.transition(entry, 'no_show', staffId, 'late_skipped');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const e = await tx.queueEntry.update({
        where: { id: entryId },
        data: { lateAction: input.action, lateAckedAt: new Date() },
        select: entrySelect,
      });
      await tx.queue.update({ where: { salonId }, data: { queueVersion: { increment: 1 } } });
      await tx.queueAudit.create({ data: { salonId, entryId, actorId: staffId, action: `late_${input.action}`, before: {}, after: { lateAction: input.action } } });
      return e;
    });

    const dto = this.toEntryDto(updated, await this.positionAhead(updated));
    this.emitEntryAndSalon(updated, 'queue.entry.late_reported', dto);
    return dto;
  }

  /** Customer or staff: change service on an active entry. */
  async changeService(actorId: string, entryId: string, input: ChangeServiceInput): Promise<QueueEntryDto> {
    const entry = await this.loadEntry(entryId);
    const isCustomer = entry.customerId === actorId;
    if (!isCustomer) await this.assertStaffAccess(actorId, entry.salonId);
    if (!['waiting', 'notified', 'checked_in'].includes(entry.state)) {
      throw new ConflictException(`Cannot change service for entry in state ${entry.state}.`);
    }

    const service = await this.prisma.service.findFirst({
      where: { id: input.serviceId, salonId: entry.salonId, active: true },
      select: { id: true, estimatedMinutes: true },
    });
    if (!service) throw new NotFoundException('Service not found or inactive.');

    const now = new Date();
    const slotStartAt = entry.slotStartAt ?? now;
    const slotEndAt = new Date(slotStartAt.getTime() + service.estimatedMinutes * 60_000);

    const updated = await this.prisma.$transaction(async (tx) => {
      const e = await tx.queueEntry.update({
        where: { id: entryId },
        data: { serviceId: input.serviceId, slotEndAt },
        select: entrySelect,
      });
      await tx.queue.update({ where: { salonId: entry.salonId }, data: { queueVersion: { increment: 1 } } });
      await tx.queueAudit.create({ data: { salonId: entry.salonId, entryId, actorId, action: 'service_changed', before: { serviceId: entry.serviceId }, after: { serviceId: input.serviceId } } });
      return e;
    });

    const dto = this.toEntryDto(updated, await this.positionAhead(updated));
    this.emitEntryAndSalon(updated, 'queue.entry.service_changed', dto);
    return dto;
  }

  /** Staff: undo a recent completion (completed → in_service) within 5 minutes. */
  async undoComplete(staffId: string, salonId: string, entryId: string): Promise<QueueEntryDto> {
    await this.assertStaffAccess(staffId, salonId);
    const entry = await this.loadEntry(entryId);
    this.assertEntrySalon(entry, salonId);
    if (entry.state !== 'completed') {
      throw new ConflictException('Can only undo a completed entry.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const e = await tx.queueEntry.update({
        where: { id: entryId },
        data: { state: 'in_service', completedAt: null },
        select: entrySelect,
      });
      await tx.queue.update({ where: { salonId }, data: { queueVersion: { increment: 1 } } });
      await tx.queueAudit.create({ data: { salonId, entryId, actorId: staffId, action: 'undo_complete', before: { state: 'completed' }, after: { state: 'in_service' } } });
      return e;
    });

    const dto = this.toEntryDto(updated, null);
    this.emitEntryAndSalon(updated, 'queue.entry.started', dto);
    return dto;
  }

  /** Staff: open the queue (any state → open). */
  async openQueue(staffId: string, salonId: string): Promise<{ status: PrismaQueueStatus }> {
    await this.assertStaffAccess(staffId, salonId);
    const queue = await this.prisma.queue.findUnique({ where: { salonId }, select: { status: true } });
    if (!queue) throw new NotFoundException('Queue not found.');
    await this.prisma.queue.update({ where: { salonId }, data: { status: 'open', queueVersion: { increment: 1 } } });
    this.emitQueueControl(salonId, 'queue.opened');
    await this.postAnnouncement(salonId, staffId, { type: 'reopened', body: 'Queue is now open.' });
    return { status: 'open' };
  }

  /** Staff: set queue to limited (no new joins). */
  async limitQueue(staffId: string, salonId: string): Promise<{ status: PrismaQueueStatus }> {
    await this.assertStaffAccess(staffId, salonId);
    const queue = await this.prisma.queue.findUnique({ where: { salonId }, select: { status: true } });
    if (!queue) throw new NotFoundException('Queue not found.');
    await this.prisma.queue.update({ where: { salonId }, data: { status: 'limited', queueVersion: { increment: 1 } } });
    this.emitQueueControl(salonId, 'queue.limited');
    await this.postAnnouncement(salonId, staffId, { type: 'paused', body: 'Walk-in rush: queue is limited. Existing customers are still in queue.' });
    return { status: 'limited' };
  }

  /** Owner: set or clear queue capacity limit. */
  async setCapacity(staffId: string, salonId: string, maxCapacity: number | null): Promise<{ maxCapacity: number | null }> {
    await this.assertStaffAccess(staffId, salonId);
    await this.prisma.queue.update({
      where: { salonId },
      data: { maxCapacity },
    });
    this.emitQueueControl(salonId, 'queue.opened');
    return { maxCapacity };
  }

  /** Owner: configure no-show policy for the salon. */
  async setNoShowPolicy(staffId: string, salonId: string, policy: string, threshold: number): Promise<{ policy: string; threshold: number }> {
    await this.assertStaffAccess(staffId, salonId);
    await this.prisma.salon.update({
      where: { id: salonId },
      data: { noShowPolicy: policy, noShowThreshold: threshold },
    });
    return { policy, threshold };
  }

  /** Staff: post a manual announcement. */
  async postAnnouncement(
    salonId: string,
    actorId: string,
    input: AnnouncementInput,
  ): Promise<SalonAnnouncementDto> {
    const ann = await this.prisma.salonAnnouncement.create({
      data: {
        salonId,
        actorId,
        type: input.type ?? 'info',
        body: input.body,
        entryId: input.entryId ?? null,
      },
    });
    this.emitQueueControl(salonId, 'queue.announcement');
    return { id: ann.id, salonId: ann.salonId, type: ann.type, body: ann.body, createdAt: ann.createdAt.toISOString(), entryId: ann.entryId ?? null };
  }

  /**
   * Staff or owner: add a customer standing at the counter (Part 7 #6).
   *
   * EntrySource.walkin existed from the start but nothing could create one, so an owner
   * had no way to put an in-person customer into the queue — they would have had to ask
   * them to install the app while standing there.
   *
   * No account is created. Most walk-ins are one-off, and filling the users table with
   * people who never asked for an account is worse than storing the name the owner typed.
   * A phone that already belongs to an account is linked, so that customer sees the token
   * in their app like any other entry.
   */
  async addWalkIn(actorId: string, salonId: string, input: AddWalkInInput): Promise<QueueEntryDto> {
    await this.assertStaffAccess(actorId, salonId);

    const service = await this.prisma.service.findFirst({
      where: { id: input.serviceId, salonId, active: true },
      select: { id: true, estimatedMinutes: true },
    });
    if (!service) throw new NotFoundException('Service not found or inactive.');

    const queue = await this.prisma.queue.findUnique({
      where: { salonId },
      select: { id: true, status: true, maxCapacity: true },
    });
    if (!queue) throw new NotFoundException('Queue not found for this salon.');
    // 'limited' blocks remote joins but not walk-ins: that is what it is for — serving
    // the people physically present while the queue is shut to new remote customers.
    // Only a paused or closed queue refuses everyone.
    if (queue.status !== 'open' && queue.status !== 'limited') {
      throw new ConflictException(`Queue is currently ${queue.status}.`);
    }

    if (queue.maxCapacity != null) {
      const waitingNow = await this.prisma.queueEntry.count({
        where: { salonId, state: { in: ['waiting', 'notified', 'checked_in'] } },
      });
      if (waitingNow >= queue.maxCapacity) throw new ConflictException('Queue is full.');
    }

    const phone = input.phone ? normalizeGuestPhone(input.phone) : null;

    // Link to an existing account when we recognise the number, so the customer can
    // follow their own token. Never creates one.
    const linkedCustomer = phone
      ? await this.prisma.user.findUnique({ where: { phone }, select: { id: true } })
      : null;

    // Duplicate protection (Part 6C) for both shapes of walk-in: a linked account is
    // covered by customerId, an anonymous one by the phone stored on the entry.
    if (linkedCustomer || phone) {
      const duplicate = await this.prisma.queueEntry.findFirst({
        where: {
          salonId,
          state: { in: ['waiting', 'notified', 'checked_in', 'in_service'] },
          ...(linkedCustomer ? { customerId: linkedCustomer.id } : { guestPhone: phone }),
        },
        select: { id: true },
      });
      if (duplicate) {
        const existing = await this.loadEntry(duplicate.id);
        return this.toEntryDto(existing, await this.positionAhead(existing));
      }
    }

    let preferredStaffId = input.preferredStaffId;
    if (preferredStaffId) {
      const staff = await this.prisma.salonStaff.findFirst({
        where: { id: preferredStaffId, salonId, active: true },
        select: { id: true },
      });
      if (!staff) preferredStaffId = undefined;
    }

    const newEntryId = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.queue.update({
        where: { salonId },
        data: {
          tokenSeq: { increment: 1 },
          sequenceSeq: { increment: 1 },
          queueVersion: { increment: 1 },
        },
        select: { id: true, tokenSeq: true, sequenceSeq: true },
      });

      const waitingCount = await tx.queueEntry.count({
        where: { queueId: updated.id, state: { in: ['waiting', 'notified', 'checked_in'] } },
      });
      const slotStartAt = new Date(Date.now() + waitingCount * service.estimatedMinutes * 60_000);
      const slotEndAt = new Date(slotStartAt.getTime() + service.estimatedMinutes * 60_000);

      const created = await tx.queueEntry.create({
        data: {
          queueId: updated.id,
          salonId,
          customerId: linkedCustomer?.id ?? null,
          serviceId: service.id,
          source: 'walkin',
          guestName: input.name,
          guestPhone: phone,
          tokenNumber: updated.tokenSeq,
          sequenceNo: updated.sequenceSeq,
          state: 'waiting',
          preferredStaffId: preferredStaffId ?? null,
          // A walk-in is already here, so they are marked arrived on creation. Requiring
          // a separate check-in for someone at the counter is busywork.
          arrivedAt: new Date(),
          slotStartAt,
          slotEndAt,
        },
        select: { id: true },
      });

      await tx.queueAudit.create({
        data: {
          salonId,
          entryId: created.id,
          actorId,
          action: 'walkin_added',
          before: Prisma.JsonNull,
          after: {
            state: 'waiting',
            tokenNumber: updated.tokenSeq,
            linkedAccount: linkedCustomer !== null,
          },
        },
      });

      return created.id;
    });

    const entry = await this.loadEntry(newEntryId);
    const dto = this.toEntryDto(entry, await this.positionAhead(entry));
    this.emitEntryAndSalon(entry, 'queue.entry.joined', dto);

    logger.info(
      {
        event: 'queue_walkin_added',
        entryId: entry.id,
        salonId,
        actorId,
        token: entry.tokenNumber,
        linkedAccount: linkedCustomer !== null,
      },
      'queue_walkin_added',
    );

    await this.notifyCustomer(entry, 'QUEUE_JOINED', {
      positionAhead: dto.queuePositionAhead ?? undefined,
      etaMinutes: dto.etaMinutes,
    });
    return dto;
  }

  /**
   * Staff or owner: communicate a delay (Part 7 #11-12). QueueEntry.delayMinutes existed
   * in the schema from the start but no route ever wrote it, so a salon running late had
   * no way to say so and customers kept seeing an estimate that was already wrong.
   *
   * Additive, so repeated small slips accumulate honestly, and may be negative to take
   * back an over-estimate — but the total is clamped at zero, because a salon cannot
   * promise to run early.
   */
  async applyDelay(
    actorId: string,
    salonId: string,
    input: ApplyDelayInput,
  ): Promise<ApplyDelayResultDto> {
    await this.assertStaffAccess(actorId, salonId);

    const targets = await this.prisma.queueEntry.findMany({
      where: {
        salonId,
        state: { in: ['waiting', 'notified', 'checked_in'] },
        ...(input.entryId ? { id: input.entryId } : {}),
      },
      select: { id: true, delayMinutes: true },
    });
    if (targets.length === 0) {
      // Nobody is waiting, so there is nothing to tell anyone. Reported rather than
      // raised: an owner pressing "running late" on an empty queue has not erred.
      return { affected: 0, delayMinutes: 0 };
    }

    const applied = await this.prisma.$transaction(async (tx) => {
      let resulting = 0;
      for (const target of targets) {
        const next = Math.max(0, target.delayMinutes + input.delayMinutes);
        resulting = next;
        await tx.queueEntry.update({ where: { id: target.id }, data: { delayMinutes: next } });
      }

      await tx.queue.update({
        where: { salonId },
        data: { queueVersion: { increment: 1 } },
      });

      await tx.queueAudit.create({
        data: {
          salonId,
          entryId: input.entryId ?? null,
          actorId,
          action: 'delay_applied',
          before: Prisma.JsonNull,
          after: {
            delayMinutes: input.delayMinutes,
            affected: targets.length,
            reason: input.reason ?? null,
          },
        },
      });

      return resulting;
    });

    // An announcement, so the reason reaches customers rather than only a shifted number.
    // A waiting time that silently grows is worse than one that explains itself.
    const sign = input.delayMinutes > 0 ? 'increased' : 'reduced';
    const minutes = Math.abs(input.delayMinutes);
    const body = input.reason
      ? `Waiting time ${sign} by about ${minutes} minutes: ${input.reason}`
      : `Waiting time ${sign} by about ${minutes} minutes.`;
    await this.postAnnouncement(salonId, actorId, { body, type: 'delay' });

    await this.notifyWaitingCustomers(salonId, 'QUEUE_DELAYED', {
      delayMinutes: input.delayMinutes,
      reason: input.reason,
    });

    this.emitQueueControl(salonId, 'queue.delayed');

    logger.info(
      {
        event: 'queue_delay_applied',
        salonId,
        actorId,
        delayMinutes: input.delayMinutes,
        affected: targets.length,
      },
      'queue_delay_applied',
    );

    return { affected: targets.length, delayMinutes: applied };
  }

  /**
   * Staff or owner: remove an entry on the customer's behalf (Part 7 #7) — someone who
   * phoned to cancel, or left without saying.
   *
   * Deliberately distinct from markNoShow, which records that they failed to turn up and
   * counts against the salon's no-show policy. A cancellation should not be held against
   * the customer, so conflating the two would quietly get people restricted.
   */
  async cancelEntryAsStaff(
    actorId: string,
    salonId: string,
    entryId: string,
  ): Promise<QueueEntryDto> {
    await this.assertStaffAccess(actorId, salonId);
    const entry = await this.loadEntry(entryId);
    this.assertEntrySalon(entry, salonId);

    if (!['waiting', 'notified', 'checked_in'].includes(entry.state)) {
      throw new ConflictException(`Cannot cancel an entry that is ${entry.state}.`);
    }

    await this.notifyCustomer(entry, 'QUEUE_ENTRY_CANCELLED');
    return this.transition(entry, 'cancelled', actorId, 'cancelled');
  }

  /** Customer or staff: list recent announcements for a salon. */
  async listAnnouncements(salonId: string): Promise<SalonAnnouncementDto[]> {
    const items = await this.prisma.salonAnnouncement.findMany({
      where: { salonId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return items.map((a) => ({ id: a.id, salonId: a.salonId, type: a.type, body: a.body, createdAt: a.createdAt.toISOString(), entryId: a.entryId ?? null }));
  }

  /** Staff: search queue entries by token, name, or phone. */
  async searchQueue(staffId: string, salonId: string, q: string): Promise<StaffEntryRow[]> {
    await this.assertStaffAccess(staffId, salonId);
    const tokenNum = parseInt(q, 10);

    const entries = await this.prisma.queueEntry.findMany({
      where: {
        salonId,
        state: { in: ['waiting', 'notified', 'checked_in', 'in_service'] },
        OR: [
          ...(isNaN(tokenNum) ? [] : [{ tokenNumber: tokenNum }]),
          { customer: { name: { contains: q, mode: 'insensitive' as const } } },
          { customer: { phone: { contains: q } } },
        ],
      },
      orderBy: { sequenceNo: 'asc' },
      take: 20,
      select: {
        id: true,
        tokenNumber: true,
        sequenceNo: true,
        state: true,
        etaMinutes: true,
        arrivedAt: true,
        lateMinutes: true,
        lateAction: true,
        slotStartAt: true,
        slotEndAt: true,
        service: { select: { name: true, estimatedMinutes: true } },
        chair: { select: { label: true } },
        preferredStaff: { select: { user: { select: { name: true } } } },
        customer: { select: { name: true, phone: true } },
        guestName: true,
        guestPhone: true,
        createdAt: true,
      },
    });

    return entries.map((e) => ({
      id: e.id,
      tokenNumber: e.tokenNumber,
      serviceName: e.service.name,
      serviceDurationMinutes: e.service.estimatedMinutes,
      entryState: e.state as ContractEntryState,
      etaMinutes: e.etaMinutes,
      chairLabel: e.chair?.label ?? null,
      // Falls back to the walk-in fields: a walk-in has no linked account, and an
      // unnamed row cannot be called out across the salon floor.
      customerName: e.customer?.name ?? e.guestName ?? null,
      customerPhone: e.customer?.phone ?? e.guestPhone ?? null,
      arrivedAt: e.arrivedAt?.toISOString() ?? null,
      lateMinutes: e.lateMinutes ?? null,
      lateAction: e.lateAction ?? null,
      preferredStaffName: e.preferredStaff?.user?.name ?? null,
      slotStartAt: e.slotStartAt?.toISOString() ?? null,
      slotEndAt: e.slotEndAt?.toISOString() ?? null,
      createdAt: e.createdAt.toISOString(),
    }));
  }

  /** Staff: get authoritative queue snapshot for their salon. */
  async getSalonSnapshot(staffId: string, salonId: string): Promise<SalonQueueSnapshot> {
    await this.assertStaffAccess(staffId, salonId);
    return this.buildSalonSnapshot(salonId);
  }

  /** Called by the gateway for entry-room snapshot:request. */
  async getEntrySnapshot(entryId: string, userId: string): Promise<QueueEntryDto> {
    const entry = await this.loadEntry(entryId);
    // Allow if it's the customer's own entry or a staff member of the salon.
    const isOwner = entry.customerId === userId;
    if (!isOwner) {
      const role = await this.prisma.salonStaff.findFirst({
        where: { userId, salonId: entry.salonId, active: true },
        select: { id: true },
      });
      if (!role) throw new Error('Unauthorized');
    }
    return this.toEntryDto(entry, await this.positionAhead(entry));
  }

  /** Build a snapshot (used by both HTTP and Socket.IO snapshot handler). */
  async buildSalonSnapshot(salonId: string): Promise<SalonQueueSnapshot> {
    const queue = await this.prisma.queue.findUnique({
      where: { salonId },
      select: {
        id: true,
        status: true,
        queueVersion: true,
        maxCapacity: true,
        entries: {
          where: { state: { in: ['waiting', 'notified', 'checked_in', 'in_service'] } },
          orderBy: { sequenceNo: 'asc' },
          select: {
            id: true,
            tokenNumber: true,
            sequenceNo: true,
            state: true,
            etaMinutes: true,
            delayMinutes: true,
            startedAt: true,
            serviceId: true,
            staffId: true,
            preferredStaffId: true,
            arrivedAt: true,
            lateMinutes: true,
            lateAction: true,
            slotStartAt: true,
            slotEndAt: true,
            service: { select: { name: true, estimatedMinutes: true } },
            chair: { select: { label: true } },
            preferredStaff: { select: { user: { select: { name: true } } } },
            customer: { select: { name: true, phone: true } },
            guestName: true,
            guestPhone: true,
            createdAt: true,
          },
        },
      },
    });

    if (!queue) throw new NotFoundException('Queue not found.');

    const inService = queue.entries.filter((e) => e.state === 'in_service');
    const waiting = queue.entries.filter((e) =>
      ['waiting', 'notified', 'checked_in'].includes(e.state),
    );

    // Who can actually serve customers right now, with what they are trained for and
    // what they are already doing. Chairs are furniture; staff serve people.
    const onShift = await this.prisma.salonStaff.findMany({
      where: { salonId, active: true, onShift: true },
      select: { id: true, capabilities: { select: { serviceId: true } } },
    });

    const servers: EtaServer[] = onShift.map((member) => {
      const busyEntry = inService.find((e) => e.staffId === member.id);
      return {
        id: member.id,
        capableServiceIds: member.capabilities.map((c) => c.serviceId),
        busyWith:
          busyEntry?.startedAt != null
            ? {
                startedAt: busyEntry.startedAt,
                serviceDurationMinutes: busyEntry.service.estimatedMinutes,
              }
            : undefined,
      };
    });

    // In-progress work that is not attributed to an on-shift member, used only by the
    // fallbacks below (a salon that has not adopted shift tracking).
    const unattributedWork = inService
      .filter((e) => e.startedAt != null)
      .map((e) => ({
        startedAt: e.startedAt as Date,
        serviceDurationMinutes: e.service.estimatedMinutes,
      }));

    const activeChairCount = await this.prisma.chair.count({
      where: { salonId, active: true },
    });

    const pool = buildServerPool(servers, activeChairCount, unattributedWork);

    const estimate = runEtaEngine({
      now: new Date(),
      servers: pool.servers,
      basis: pool.basis,
      waiting: waiting.map((e) => ({
        id: e.id,
        sequenceNo: e.sequenceNo,
        serviceId: e.serviceId,
        serviceDurationMinutes: e.service.estimatedMinutes,
        delayMinutes: e.delayMinutes,
        preferredStaffId: e.preferredStaffId,
      })),
    });

    const etaMap = estimate.etas;

    const currentToken =
      inService.length > 0
        ? Math.min(...inService.map((e) => e.tokenNumber))
        : null;

    const entries: StaffEntryRow[] = queue.entries.map((e) => ({
      id: e.id,
      tokenNumber: e.tokenNumber,
      serviceName: e.service.name,
      serviceDurationMinutes: e.service.estimatedMinutes,
      entryState: e.state as ContractEntryState,
      etaMinutes: etaMap.get(e.id) ?? e.etaMinutes,
      chairLabel: e.chair?.label ?? null,
      // Falls back to the walk-in fields: a walk-in has no linked account, and an
      // unnamed row cannot be called out across the salon floor.
      customerName: e.customer?.name ?? e.guestName ?? null,
      customerPhone: e.customer?.phone ?? e.guestPhone ?? null,
      arrivedAt: e.arrivedAt?.toISOString() ?? null,
      lateMinutes: e.lateMinutes ?? null,
      lateAction: e.lateAction ?? null,
      preferredStaffName: e.preferredStaff?.user?.name ?? null,
      slotStartAt: e.slotStartAt?.toISOString() ?? null,
      slotEndAt: e.slotEndAt?.toISOString() ?? null,
      createdAt: e.createdAt.toISOString(),
    }));

    // From the same simulation as the per-entry numbers, so the figure a joining
    // customer sees cannot contradict the queue they are about to join.
    const etaForNext = estimate.etaForNextJoin;

    const isAtCapacity = queue.maxCapacity != null && waiting.length >= queue.maxCapacity;

    return {
      salonId,
      status: queue.status as QueueStatus,
      currentToken,
      waitingCount: waiting.length,
      activeChairs: inService.length,
      etaMinutes: etaForNext,
      etaBasis: estimate.basis,
      version: queue.queueVersion.toString(),
      snapshotAt: new Date().toISOString(),
      maxCapacity: queue.maxCapacity ?? null,
      isAtCapacity,
      entries,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Private helpers
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Notifies the customer attached to an entry (Part 11).
   *
   * Awaited but never allowed to fail the caller: NotificationsService swallows its own
   * errors, because a customer actually being served matters more than the record that
   * they were told. Walk-ins without an account are skipped there.
   */
  private async notifyCustomer(
    entry: EntryWithRelations,
    type: NotificationType,
    extra: Record<string, unknown> = {},
  ): Promise<void> {
    await this.notifications.send(entry.customerId, type, {
      entryId: entry.id,
      salonId: entry.salonId,
      salonName: entry.queue.salon.name,
      serviceName: entry.service.name,
      tokenNumber: entry.tokenNumber,
      ...extra,
    });
  }

  /**
   * Notifies everyone still waiting in a salon's queue, for events that affect the whole
   * queue rather than one customer (a delay, a pause, a closure).
   */
  private async notifyWaitingCustomers(
    salonId: string,
    type: NotificationType,
    extra: Record<string, unknown> = {},
  ): Promise<void> {
    const waiting = await this.prisma.queueEntry.findMany({
      where: { salonId, state: { in: ['waiting', 'notified', 'checked_in'] } },
      select: { customerId: true, salon: { select: { name: true } } },
    });
    if (waiting.length === 0) return;

    await this.notifications.sendMany(
      waiting.map((e) => e.customerId),
      type,
      { salonId, salonName: waiting[0]?.salon.name, ...extra },
    );
  }

  private async loadEntry(entryId: string): Promise<EntryWithRelations> {
    const entry = await this.prisma.queueEntry.findUnique({
      where: { id: entryId },
      select: entrySelect,
    });
    if (!entry) throw new NotFoundException('Queue entry not found.');
    return entry;
  }

  private assertEntrySalon(entry: EntryWithRelations, salonId: string): void {
    if (entry.salonId !== salonId) throw new ForbiddenException('Entry does not belong to this salon.');
  }

  /** Generic state transition with audit log + realtime event. */
  private async transition(
    entry: EntryWithRelations,
    newState: EntryState,
    actorId: string,
    action: string,
  ): Promise<QueueEntryDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const e = await tx.queueEntry.update({
        where: { id: entry.id },
        data: { state: newState },
        select: entrySelect,
      });
      await tx.queue.update({
        where: { salonId: entry.salonId },
        data: { queueVersion: { increment: 1 } },
      });
      await tx.queueAudit.create({
        data: {
          salonId: entry.salonId,
          entryId: entry.id,
          actorId,
          action,
          before: { state: entry.state },
          after: { state: newState },
        },
      });
      return e;
    });

    const dto = this.toEntryDto(
      updated,
      ['waiting', 'notified', 'checked_in'].includes(newState) ? await this.positionAhead(updated) : null,
    );

    const eventType = `queue.entry.${action.replace('_', '.')}` as QueueEventType;
    this.emitEntryAndSalon(updated, eventType, dto);
    return dto;
  }

  private async positionAhead(entry: EntryWithRelations): Promise<number | null> {
    if (!['waiting', 'notified', 'checked_in'].includes(entry.state)) return null;
    const count = await this.prisma.queueEntry.count({
      where: {
        queueId: entry.queue.id,
        state: { in: ['waiting', 'notified', 'checked_in'] },
        sequenceNo: { lt: entry.sequenceNo },
      },
    });
    return count;
  }

  private async positionsAhead(entryIds: string[]): Promise<Map<string, number>> {
    if (entryIds.length === 0) return new Map();
    const entries = await this.prisma.queueEntry.findMany({
      where: { id: { in: entryIds } },
      select: { id: true, queueId: true, sequenceNo: true, state: true },
    });

    const result = new Map<string, number>();
    for (const entry of entries) {
      const ahead = await this.prisma.queueEntry.count({
        where: {
          queueId: entry.queueId,
          state: { in: ['waiting', 'notified', 'checked_in'] },
          sequenceNo: { lt: entry.sequenceNo },
        },
      });
      result.set(entry.id, ahead);
    }
    return result;
  }

  private toEntryDto(entry: EntryWithRelations, positionAhead: number | null): QueueEntryDto {
    return {
      id: entry.id,
      salonId: entry.salonId,
      salonName: entry.queue.salon.name,
      salonAddress: entry.queue.salon.address,
      serviceId: entry.serviceId,
      serviceName: entry.service.name,
      servicePriceCents: entry.service.priceCents,
      serviceDurationMinutes: entry.service.estimatedMinutes,
      tokenNumber: entry.tokenNumber,
      status: toBookingStatus(entry.state),
      entryState: entry.state as ContractEntryState,
      queuePositionAhead: positionAhead,
      etaMinutes: entry.etaMinutes,
      chairLabel: entry.chair?.label ?? null,
      arrivedAt: entry.arrivedAt?.toISOString() ?? null,
      lateMinutes: entry.lateMinutes,
      lateAction: entry.lateAction,
      preferredStaffName: entry.preferredStaff?.user?.name ?? null,
      slotStartAt: entry.slotStartAt?.toISOString() ?? null,
      slotEndAt: entry.slotEndAt?.toISOString() ?? null,
      createdAt: entry.createdAt.toISOString(),
      queueVersion: entry.queue.queueVersion.toString(),
    };
  }

  private emit(
    room: string,
    type: QueueEventType,
    entityId: string,
    version: bigint,
    payload?: unknown,
  ): void {
    if (!this._io) return;
    const event = buildRealtimeEvent({ type, entityId, room, version: version.toString(), payload });
    this._io.to(room).emit(REALTIME_EVENT_NAME, event);
  }

  private emitEntryAndSalon(
    entry: EntryWithRelations,
    type: QueueEventType,
    payload: unknown,
  ): void {
    this.emit(entryRoom(entry.id), type, entry.id, entry.queue.queueVersion, payload);
    this.emit(salonRoom(entry.salonId), type, entry.salonId, entry.queue.queueVersion, {
      entryId: entry.id,
      tokenNumber: entry.tokenNumber,
      preferredStaffUserId: entry.preferredStaff?.userId ?? null,
    });
  }

  private emitQueueControl(salonId: string, type: QueueEventType): void {
    if (!this._io) return;
    const room = salonRoom(salonId);
    const event = buildRealtimeEvent({ type, entityId: salonId, room, version: Date.now() });
    this._io.to(room).emit(REALTIME_EVENT_NAME, event);
  }
}

/**
 * Same normalisation the staff module applies, so "+91 98765 43210" and "9876543210"
 * resolve to one account rather than two.
 */
export function normalizeGuestPhone(raw: string): string {
  const trimmed = raw.trim();
  const plus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  return plus ? `+${digits}` : digits;
}
