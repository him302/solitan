import type { PuffState } from './states';
import { PUFF_MESSAGES_HI } from './messages.hi';

/**
 * What Puff says, per audience and application event. Copy lives here so every
 * platform says exactly the same thing.
 *
 * Truthfulness rules (enforced by callers, documented per event in `trigger`):
 * - Events fire only from real application data. Puff never invents queue updates.
 * - Confirmation / completion events fire only after the backend has confirmed them.
 * - There is no payment-success event: Puff never announces a payment outcome.
 */
export type PuffAudience = 'customer' | 'owner' | 'staff' | 'admin';

export interface PuffMessageSpec {
  audience: PuffAudience;
  state: PuffState;
  text: string;
  /** Essential messages always show and cannot be dismissed for the session. */
  essential: boolean;
  /** The real signal that must have happened before this event may be emitted. */
  trigger: string;
}

export const PUFF_MESSAGES = {
  // Customer
  'customer.welcome': {
    audience: 'customer',
    state: 'welcome',
    text: "Hey! I'm Puff. Let's find your perfect salon!",
    essential: false,
    trigger: 'Home screen opened',
  },
  'customer.searching': {
    audience: 'customer',
    state: 'searching',
    text: 'Finding great salons near you...',
    essential: false,
    trigger: 'Discovery request in flight',
  },
  'customer.no_results': {
    audience: 'customer',
    state: 'confused',
    text: 'Hmm... no salons found nearby. Try changing your location.',
    essential: false,
    trigger: 'Discovery request succeeded with zero results',
  },
  'customer.salon_selected': {
    audience: 'customer',
    state: 'excited',
    text: "Great choice! Let's check their services.",
    essential: false,
    trigger: 'Salon detail loaded',
  },
  'customer.queue_joined': {
    audience: 'customer',
    state: 'celebrating',
    text: "You're in the queue! I'll keep you updated.",
    essential: false,
    trigger: 'Join-queue request succeeded',
  },
  'customer.waiting': {
    audience: 'customer',
    state: 'waiting',
    text: 'Relax! Your turn is getting closer.',
    essential: false,
    trigger: 'Server queue entry status is waiting',
  },
  'customer.position_updated': {
    audience: 'customer',
    state: 'happy',
    text: "You're moving up!",
    essential: false,
    trigger: 'Server-reported position decreased',
  },
  'customer.turn_approaching': {
    audience: 'customer',
    state: 'pointing',
    text: 'Almost your turn! Get ready.',
    essential: false,
    trigger: 'Server-reported position is 1 (next)',
  },
  'customer.token_called': {
    audience: 'customer',
    state: 'alert',
    text: "It's your turn! Head to the salon.",
    essential: true,
    trigger: 'Server queue entry status is called',
  },
  'customer.appointment_confirmed': {
    audience: 'customer',
    state: 'celebrating',
    text: 'Your appointment is confirmed!',
    essential: false,
    trigger: 'Server appointment status is confirmed',
  },
  'customer.service_completed': {
    audience: 'customer',
    state: 'celebrating',
    text: 'Looking fresh! Hope you loved your experience.',
    essential: false,
    trigger: 'Server status is completed',
  },
  'customer.service_started': {
    audience: 'customer',
    state: 'helping',
    text: 'Your service has started. Sit back and enjoy!',
    essential: false,
    trigger: 'Server status is serving/in_service after check-in',
  },
  'customer.appointment_cancelled': {
    audience: 'customer',
    state: 'sad',
    text: "That one's cancelled. We'll find you another time!",
    essential: false,
    trigger: 'Server status is cancelled',
  },
  'customer.back_online': {
    audience: 'customer',
    state: 'happy',
    text: "You're back online. Everything is up to date.",
    essential: false,
    trigger: 'A request succeeded after the device was offline',
  },
  'customer.error': {
    audience: 'customer',
    state: 'error',
    text: "Oops! Something went wrong. Let's try again.",
    essential: true,
    trigger: 'A request failed',
  },
  'customer.offline': {
    audience: 'customer',
    state: 'offline',
    text: "You're offline. I'll reconnect when your internet returns.",
    essential: true,
    trigger: 'API unreachable (network error)',
  },
  // Owner
  'owner.dashboard_welcome': {
    audience: 'owner',
    state: 'welcome',
    text: "Good morning! Let's make today productive.",
    essential: false,
    trigger: 'Owner dashboard opened',
  },
  'owner.new_queue_entry': {
    audience: 'owner',
    state: 'pointing',
    text: 'A new customer just joined!',
    essential: false,
    trigger: 'Server queue gained an entry',
  },
  'owner.queue_empty': {
    audience: 'owner',
    state: 'happy',
    text: "Your queue is clear. You're all caught up!",
    essential: false,
    trigger: 'Server queue has no active entries',
  },
  'owner.customer_waiting': {
    audience: 'owner',
    state: 'alert',
    text: 'Someone is waiting. Check your queue.',
    essential: false,
    trigger: 'Server queue has waiting entries',
  },
  'owner.service_completed': {
    audience: 'owner',
    state: 'celebrating',
    text: 'Another happy customer!',
    essential: false,
    trigger: 'Complete-service request succeeded',
  },
  'staff.task_assigned': {
    audience: 'staff',
    state: 'pointing',
    text: 'A customer has been assigned to you.',
    essential: false,
    trigger: 'Server pushed a queue entry assigned to this staff member',
  },
  'owner.salon_closed': {
    audience: 'owner',
    state: 'sleeping',
    text: 'Your salon is closed for now. See you tomorrow!',
    essential: false,
    trigger: 'Salon hours say closed now',
  },
  'owner.business_insights': {
    audience: 'owner',
    state: 'pointing',
    text: "Here's how your salon is performing.",
    essential: false,
    trigger: 'Analytics loaded',
  },
  // Admin (kept short and professional)
  'admin.directory_empty': {
    audience: 'admin',
    state: 'searching',
    text: 'No salons match this view.',
    essential: false,
    trigger: 'Salon list loaded with zero rows',
  },
  'admin.no_pending': {
    audience: 'admin',
    state: 'happy',
    text: 'No salons are waiting for verification.',
    essential: false,
    trigger: 'Pending salon list loaded with zero rows',
  },
  'admin.salon_verified': {
    audience: 'admin',
    state: 'helping',
    text: 'Salon approved and now live.',
    essential: false,
    trigger: 'Status PATCH to active succeeded',
  },
  'admin.complaints_empty': {
    audience: 'admin',
    state: 'happy',
    text: 'No complaints here. All clear.',
    essential: false,
    trigger: 'Complaint list loaded with zero rows',
  },
  'admin.loading': {
    audience: 'admin',
    state: 'waiting',
    text: 'Loading the console...',
    essential: false,
    trigger: 'Session or data loading',
  },
  'admin.action_success': {
    audience: 'admin',
    state: 'happy',
    text: 'Done.',
    essential: false,
    trigger: 'A moderation request succeeded',
  },
  'admin.error': {
    audience: 'admin',
    state: 'error',
    text: 'Something went wrong. Try again.',
    essential: true,
    trigger: 'A request failed',
  },
} as const satisfies Record<string, PuffMessageSpec>;

export type PuffEvent = keyof typeof PUFF_MESSAGES;
export const PUFF_EVENTS = Object.keys(PUFF_MESSAGES) as PuffEvent[];

export function puffMessage(event: PuffEvent): PuffMessageSpec {
  return PUFF_MESSAGES[event];
}

/** Languages Puff speaks. Anything else falls back to English. */
export type PuffLocale = 'en' | 'hi';

export function toPuffLocale(locale: string | null | undefined): PuffLocale {
  return locale?.toLowerCase().startsWith('hi') ? 'hi' : 'en';
}

/** Puff's line for an event in the given language. */
export function puffText(event: PuffEvent, locale: string | null | undefined = 'en'): string {
  return toPuffLocale(locale) === 'hi' ? PUFF_MESSAGES_HI[event] : PUFF_MESSAGES[event].text;
}

/** Time-aware owner greeting ("Good morning/afternoon/evening! ..."). */
export function ownerGreeting(hour: number, locale: string | null | undefined = 'en'): string {
  if (toPuffLocale(locale) === 'hi') {
    const part = hour < 12 ? 'सुप्रभात' : hour < 17 ? 'नमस्ते' : 'शुभ संध्या';
    return `${part}! आज का दिन बढ़िया बनाते हैं।`;
  }
  const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  return `Good ${part}! Let's make today productive.`;
}
