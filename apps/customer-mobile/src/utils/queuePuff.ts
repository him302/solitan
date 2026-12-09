import type { PuffEvent, PuffState } from '@soliton/mascot';

export interface QueuePuffInput {
  status: string;
  queuePositionAhead: number | null;
  arrivedAt?: string | null;
}

export interface QueuePuff {
  /** What Puff looks like right now. */
  state: PuffState;
  /** The line Puff may say (subject to the message policy), or null. */
  event: PuffEvent | null;
}

/**
 * Maps the server's queue entry (never a client guess) to Puff. `previousAhead` is the
 * last server-reported position, so "moving up" only fires on a real decrease.
 */
export function queuePuff(entry: QueuePuffInput, previousAhead: number | null): QueuePuff {
  switch (entry.status) {
    case 'serving':
      return entry.arrivedAt
        ? { state: 'helping', event: null }
        : { state: 'alert', event: 'customer.token_called' };
    case 'completed':
      return { state: 'celebrating', event: 'customer.service_completed' };
    case 'waiting': {
      const ahead = entry.queuePositionAhead;
      if (ahead === 0) return { state: 'pointing', event: 'customer.turn_approaching' };
      if (ahead !== null && previousAhead !== null && ahead < previousAhead) {
        return { state: 'happy', event: 'customer.position_updated' };
      }
      return { state: 'waiting', event: 'customer.waiting' };
    }
    case 'cancelled':
    case 'no_show':
      return { state: 'sad', event: null };
    default:
      return { state: 'idle', event: null };
  }
}
