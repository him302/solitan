import type { PuffEvent } from './messages';
import type { PuffState } from './states';

/**
 * Puff's state machine (platform-neutral, pure, deterministic).
 *
 * Puff shows one of three layers, highest first:
 *   1. connection  — offline / request failed. Supersedes everything else.
 *   2. reaction    — a short one-off (joined the queue, moved up, new customer...). It
 *                    expires after `durationMs` and Puff settles back to the situation.
 *   3. situation   — the persistent state for where the user is (waiting, idle, empty queue).
 *
 * Every event must come from confirmed server data (a successful response or a realtime
 * push). Nothing here guesses: the caller passes the server's status and position.
 * Time is passed in (`now`) so transitions are testable without timers.
 */

export interface PuffQueueSnapshot {
  /** Server status of the customer's queue entry. */
  status: string;
  queuePositionAhead: number | null;
  arrivedAt?: string | null;
}

export type PuffMachineEvent =
  | { type: 'APP_OPENED' }
  | { type: 'OWNER_OPENED'; event?: PuffEvent }
  | { type: 'SEARCH_STARTED' }
  | { type: 'SEARCH_RESULTS'; count: number }
  | { type: 'QUEUE_JOINED' }
  | { type: 'QUEUE_UPDATE'; entry: PuffQueueSnapshot }
  | { type: 'APPOINTMENT_BOOKED' }
  | { type: 'APPOINTMENT_UPDATE'; status: string }
  | { type: 'REQUEST_FAILED' }
  | { type: 'CONNECTION_LOST' }
  | { type: 'CONNECTION_RESTORED' }
  | { type: 'OWNER_NEW_ENTRY' }
  | { type: 'OWNER_QUEUE_EMPTY' }
  | { type: 'OWNER_QUEUE_BUSY' }
  | { type: 'OWNER_SALON_CLOSED' }
  | { type: 'STAFF_TASK_ASSIGNED' }
  | { type: 'ADMIN_IDLE' }
  | { type: 'RESET' };

export type PuffMachineEventType = PuffMachineEvent['type'];

export interface PuffFrame {
  state: PuffState;
  /** The line Puff may say for this frame (still subject to the message policy). */
  event: PuffEvent | null;
}

interface Reaction extends PuffFrame {
  priority: number;
  until: number;
}

export interface PuffMachine {
  situation: PuffFrame;
  reaction: Reaction | null;
  connection: PuffFrame | null;
  /** Last server-reported number of people ahead, so "moving up" needs a real decrease. */
  lastAhead: number | null;
  /** Last status seen per tracked thing, so a repeated push does not replay a reaction. */
  lastStatus: string | null;
  /** When the last "moving up" reaction fired (cooldown). */
  lastMovedUpAt: number | null;
}

export const PUFF_REACTION_MS = {
  short: 2500,
  long: 4000,
} as const;

/** "Moving up" fires at most once per this window, however fast the queue moves. */
export const PUFF_MOVED_UP_COOLDOWN_MS = 10_000;

/** Reaction priorities: a lower one never interrupts a higher one that is still showing. */
export const PUFF_PRIORITY = {
  movedUp: 10,
  searchResult: 10,
  newEntry: 20,
  taskAssigned: 30,
  joined: 40,
  confirmed: 40,
  backOnline: 50,
  turnApproaching: 60,
  turnNow: 80,
} as const;

export const INITIAL_PUFF_MACHINE: PuffMachine = {
  situation: { state: 'idle', event: null },
  reaction: null,
  connection: null,
  lastAhead: null,
  lastStatus: null,
  lastMovedUpAt: null,
};

/** Creates a machine starting in a given situation. */
export function createPuffMachine(
  situation: PuffFrame = INITIAL_PUFF_MACHINE.situation,
): PuffMachine {
  return { ...INITIAL_PUFF_MACHINE, situation };
}

/** What Puff shows right now. */
export function puffFrame(machine: PuffMachine, now: number): PuffFrame {
  if (machine.connection) return machine.connection;
  if (machine.reaction && machine.reaction.until > now) {
    return { state: machine.reaction.state, event: machine.reaction.event };
  }
  return machine.situation;
}

/** Milliseconds until the current reaction expires (for a settle timer), or null. */
export function puffSettlesIn(machine: PuffMachine, now: number): number | null {
  if (machine.connection || !machine.reaction) return null;
  const left = machine.reaction.until - now;
  return left > 0 ? left : null;
}

function react(
  machine: PuffMachine,
  frame: PuffFrame,
  priority: number,
  durationMs: number,
  now: number,
): PuffMachine {
  const active = machine.reaction && machine.reaction.until > now ? machine.reaction : null;
  if (active && active.priority > priority) return machine;
  return { ...machine, reaction: { ...frame, priority, until: now + durationMs } };
}

function situate(machine: PuffMachine, frame: PuffFrame): PuffMachine {
  return { ...machine, situation: frame };
}

/** Queue entry → persistent situation (and an optional one-off reaction). */
function onQueueUpdate(machine: PuffMachine, entry: PuffQueueSnapshot, now: number): PuffMachine {
  const statusChanged = machine.lastStatus !== entry.status;
  let next: PuffMachine = { ...machine, lastStatus: entry.status };

  switch (entry.status) {
    case 'serving': {
      next = { ...next, lastAhead: null };
      if (entry.arrivedAt) {
        return situate(next, { state: 'helping', event: 'customer.service_started' });
      }
      // Called: persistent alert, with a celebratory "it's your turn" on the transition.
      next = situate(next, { state: 'alert', event: 'customer.token_called' });
      return statusChanged
        ? react(
            next,
            { state: 'excited', event: 'customer.token_called' },
            PUFF_PRIORITY.turnNow,
            PUFF_REACTION_MS.long,
            now,
          )
        : next;
    }
    case 'completed':
      return situate(
        { ...next, lastAhead: null },
        { state: 'celebrating', event: 'customer.service_completed' },
      );
    case 'cancelled':
    case 'no_show':
      return situate({ ...next, lastAhead: null }, { state: 'sad', event: null });
    case 'waiting': {
      const ahead = entry.queuePositionAhead;
      const previous = machine.lastAhead;
      next = { ...next, lastAhead: ahead };
      if (ahead === 0) {
        return situate(next, { state: 'pointing', event: 'customer.turn_approaching' });
      }
      next = situate(next, { state: 'waiting', event: 'customer.waiting' });
      const movedUp = ahead !== null && previous !== null && ahead < previous;
      const cooledDown =
        machine.lastMovedUpAt === null || now - machine.lastMovedUpAt >= PUFF_MOVED_UP_COOLDOWN_MS;
      if (movedUp && cooledDown) {
        const reacted = react(
          next,
          { state: 'happy', event: 'customer.position_updated' },
          PUFF_PRIORITY.movedUp,
          PUFF_REACTION_MS.short,
          now,
        );
        // Only start the cooldown if the reaction actually showed.
        return reacted.reaction !== next.reaction ? { ...reacted, lastMovedUpAt: now } : reacted;
      }
      return next;
    }
    default:
      return situate(next, { state: 'idle', event: null });
  }
}

/** Appointment status (server) → situation, with a reaction on real transitions. */
function onAppointmentUpdate(machine: PuffMachine, status: string): PuffMachine {
  const changed = machine.lastStatus !== status;
  const next: PuffMachine = { ...machine, lastStatus: status };
  switch (status) {
    case 'scheduled':
    case 'confirmed':
    case 'customer_on_way':
    case 'checked_in':
      return situate(next, { state: 'waiting', event: null });
    case 'in_service':
      return situate(next, {
        state: 'helping',
        event: changed ? 'customer.service_started' : null,
      });
    case 'completed':
      return situate(next, { state: 'celebrating', event: 'customer.service_completed' });
    case 'cancelled':
      return situate(next, { state: 'sad', event: 'customer.appointment_cancelled' });
    case 'no_show':
      return situate(next, { state: 'sad', event: null });
    default:
      return situate(next, { state: 'idle', event: null });
  }
}

/** The transition function. Pure: same input, same output. */
export function puffTransition(
  machine: PuffMachine,
  event: PuffMachineEvent,
  now: number,
): PuffMachine {
  switch (event.type) {
    case 'RESET':
      return INITIAL_PUFF_MACHINE;

    // Connection layer
    case 'CONNECTION_LOST':
      return { ...machine, connection: { state: 'offline', event: 'customer.offline' } };
    case 'REQUEST_FAILED':
      // A failure never hides "offline", which explains more.
      return machine.connection?.state === 'offline'
        ? machine
        : { ...machine, connection: { state: 'error', event: 'customer.error' } };
    case 'CONNECTION_RESTORED': {
      if (!machine.connection) return machine;
      const cleared = { ...machine, connection: null };
      return machine.connection.state === 'offline'
        ? react(
            cleared,
            { state: 'happy', event: 'customer.back_online' },
            PUFF_PRIORITY.backOnline,
            PUFF_REACTION_MS.short,
            now,
          )
        : cleared;
    }

    // Customer
    case 'APP_OPENED':
      return situate(machine, { state: 'welcome', event: 'customer.welcome' });
    case 'SEARCH_STARTED':
      return situate(machine, { state: 'searching', event: 'customer.searching' });
    case 'SEARCH_RESULTS':
      return event.count > 0
        ? situate(machine, { state: 'idle', event: null })
        : situate(machine, { state: 'confused', event: 'customer.no_results' });
    case 'QUEUE_JOINED':
      return react(
        situate(machine, { state: 'waiting', event: 'customer.waiting' }),
        { state: 'celebrating', event: 'customer.queue_joined' },
        PUFF_PRIORITY.joined,
        PUFF_REACTION_MS.long,
        now,
      );
    case 'QUEUE_UPDATE':
      return onQueueUpdate(machine, event.entry, now);
    case 'APPOINTMENT_UPDATE':
      return onAppointmentUpdate(machine, event.status);
    case 'APPOINTMENT_BOOKED':
      // Sent once, right after the booking request succeeded.
      return react(
        machine,
        { state: 'celebrating', event: 'customer.appointment_confirmed' },
        PUFF_PRIORITY.confirmed,
        PUFF_REACTION_MS.long,
        now,
      );

    // Owner / staff
    case 'OWNER_OPENED':
      return situate(machine, {
        state: 'welcome',
        event: event.event ?? 'owner.dashboard_welcome',
      });
    case 'OWNER_NEW_ENTRY':
      return react(
        machine,
        { state: 'excited', event: 'owner.new_queue_entry' },
        PUFF_PRIORITY.newEntry,
        PUFF_REACTION_MS.long,
        now,
      );
    case 'OWNER_QUEUE_EMPTY':
      return situate(machine, { state: 'sleeping', event: 'owner.queue_empty' });
    case 'OWNER_QUEUE_BUSY':
      return situate(machine, { state: 'idle', event: null });
    case 'OWNER_SALON_CLOSED':
      return situate(machine, { state: 'sleeping', event: 'owner.salon_closed' });
    case 'STAFF_TASK_ASSIGNED':
      return react(
        machine,
        { state: 'pointing', event: 'staff.task_assigned' },
        PUFF_PRIORITY.taskAssigned,
        PUFF_REACTION_MS.long,
        now,
      );

    // Admin
    case 'ADMIN_IDLE':
      return situate(machine, { state: 'idle', event: null });
  }
}
