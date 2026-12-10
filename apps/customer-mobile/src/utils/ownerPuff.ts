import type { RealtimeEvent } from '@soliton/api-contract';
import type { PuffMachineEvent } from '@soliton/mascot';

/**
 * A salon-room push → Puff event for the owner/staff screens.
 * - A new customer who asked for *this* staff member → STAFF_TASK_ASSIGNED.
 * - Any other new customer (including walk-ins)      → OWNER_NEW_ENTRY.
 * Everything else is handled by the queue snapshot itself.
 */
export function ownerPuffEvent(
  event: RealtimeEvent,
  myUserId: string | null | undefined,
): PuffMachineEvent | null {
  if (event.type !== 'queue.entry.joined') return null;
  const payload = (event.payload ?? {}) as { preferredStaffUserId?: string | null };
  if (myUserId && payload.preferredStaffUserId && payload.preferredStaffUserId === myUserId) {
    return { type: 'STAFF_TASK_ASSIGNED' };
  }
  return { type: 'OWNER_NEW_ENTRY' };
}
