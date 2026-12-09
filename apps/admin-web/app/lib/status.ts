import type { Tone } from '../components/ui/primitives';

/** Status → badge tone. Badges always print the status text too (never colour alone). */

export function salonTone(status: string): Tone {
  if (status === 'active') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'suspended') return 'danger';
  return 'neutral';
}

export function queueTone(status: string): Tone {
  return status === 'open' ? 'success' : status === 'paused' ? 'warning' : 'neutral';
}

export function reviewTone(status: string): Tone {
  if (status === 'published') return 'success';
  if (status === 'under_review') return 'warning';
  if (status === 'removed') return 'danger';
  return 'neutral';
}

export function complaintTone(status: string): Tone {
  if (status === 'open') return 'danger';
  if (status === 'in_review') return 'warning';
  if (status === 'resolved') return 'success';
  return 'neutral';
}

export function paymentTone(status: string): Tone {
  if (status === 'paid') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'failed') return 'danger';
  if (status === 'refunded') return 'info';
  return 'neutral';
}
