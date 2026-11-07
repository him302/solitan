/**
 * Deterministic appointment slot generator.
 *
 * Generates HH:mm slots from salon operating hours, slots each service-duration
 * apart. A slot is unavailable when existing appointments at that time ≥ active
 * chair count (capacity limit). No paid APIs, no AI, no randomness.
 */

export interface SlotInput {
  /** Salon opening time, HH:mm (e.g. "09:00"). */
  openTime: string;
  /** Salon closing time, HH:mm. The last slot start must allow the service to finish by this time. */
  closeTime: string;
  /** Service duration in minutes. */
  serviceDurationMinutes: number;
  /** Number of active chairs in the salon. */
  activeChairs: number;
  /** ISO-8601 date string (YYYY-MM-DD) for which to generate slots. */
  date: string;
  /** Appointments already booked on this date (any status that occupies a slot). */
  existingAppointments: Array<{
    scheduledAt: Date;
    durationMinutes: number;
  }>;
  /** Current server time — slots in the past are unavailable. */
  now: Date;
  /** Salon timezone offset in minutes (default: +330 = IST for Raipur pilot). */
  timezoneOffsetMinutes?: number;
}

export interface Slot {
  startsAt: string;   // ISO-8601
  endsAt: string;     // ISO-8601
  available: boolean;
  reason?: string;
}

function parseHHmm(hhmm: string, date: string, timezoneOffsetMinutes: number = 330): Date {
  const [h, m] = hhmm.split(':').map(Number);
  // Midnight UTC for the given date.
  const d = new Date(`${date}T00:00:00.000Z`);
  // Calculate local midnight: UTC midnight + timezone offset.
  // E.g., IST is +330 minutes, so local midnight is UTC 18:30 the previous day.
  const localMidnightMs = d.getTime() - timezoneOffsetMinutes * 60_000;
  // Now add the salon's local time to get the slot time in UTC.
  const slotLocalMinutes = h * 60 + m;
  return new Date(localMidnightMs + slotLocalMinutes * 60_000);
}

function countOverlaps(
  slotStart: Date,
  slotEnd: Date,
  appointments: Array<{ scheduledAt: Date; durationMinutes: number }>,
): number {
  return appointments.filter(({ scheduledAt, durationMinutes }) => {
    const apptEnd = new Date(scheduledAt.getTime() + durationMinutes * 60_000);
    return scheduledAt < slotEnd && apptEnd > slotStart;
  }).length;
}

export function generateSlots(input: SlotInput): Slot[] {
  const {
    openTime,
    closeTime,
    serviceDurationMinutes,
    activeChairs,
    date,
    existingAppointments,
    now,
    timezoneOffsetMinutes = 330, // IST +5:30 = 330 minutes
  } = input;

  const open = parseHHmm(openTime, date, timezoneOffsetMinutes);
  const close = parseHHmm(closeTime, date, timezoneOffsetMinutes);
  const stepMs = serviceDurationMinutes * 60_000;

  if (open >= close || stepMs <= 0 || activeChairs <= 0) return [];

  const slots: Slot[] = [];
  let cursor = new Date(open);

  while (cursor.getTime() + stepMs <= close.getTime()) {
    const slotStart = new Date(cursor);
    const slotEnd = new Date(cursor.getTime() + stepMs);

    let available = true;
    let reason: string | undefined;

    if (slotStart <= now) {
      available = false;
      reason = 'past';
    } else {
      const occupied = countOverlaps(slotStart, slotEnd, existingAppointments);
      if (occupied >= activeChairs) {
        available = false;
        reason = 'full';
      }
    }

    slots.push({
      startsAt: slotStart.toISOString(),
      endsAt: slotEnd.toISOString(),
      available,
      reason,
    });

    cursor = new Date(cursor.getTime() + stepMs);
  }

  return slots;
}
