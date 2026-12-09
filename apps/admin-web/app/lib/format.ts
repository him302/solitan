/** Display helpers. Dates render in the platform's operating timezone (IST). */

export const SALON_TIMEZONE = 'Asia/Kolkata';

const numberFmt = new Intl.NumberFormat('en-IN');

export function formatNumber(value: number): string {
  return numberFmt.format(value);
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: SALON_TIMEZONE,
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: SALON_TIMEZONE,
  });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: SALON_TIMEZONE,
  });
}

/** "3 min ago", "2 days ago" — falls back to a date after a week. */
export function formatRelative(iso: string, now: number = Date.now()): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const min = Math.round(diff / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatDate(iso);
}

/** Integer minor units → "₹1,234.00". */
export function formatMoney(cents: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(cents / 100);
  } catch {
    return `${currency} ${(cents / 100).toFixed(2)}`;
  }
}

export function formatPercent(fraction: number | null): string {
  if (fraction === null) return '—';
  return `${Math.round(fraction * 100)}%`;
}

/** snake_case / lower status → "In review". */
export function humanize(value: string): string {
  const s = value.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function initials(name: string | null | undefined, fallback = 'A'): string {
  if (!name) return fallback;
  const parts = name
    .trim()
    .split(/[\s@._-]+/)
    .filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || fallback;
}

/** YYYY-MM-DD for a Date, as seen in IST. */
export function istDateKey(date: Date): string {
  return date.toLocaleDateString('en-CA', { timeZone: SALON_TIMEZONE });
}

/** Short day label (e.g. "Mon 8") for an IST date key. */
export function dayLabel(key: string): string {
  const d = new Date(`${key}T12:00:00+05:30`);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    timeZone: SALON_TIMEZONE,
  });
}

export function errorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    const status = 'status' in err ? (err as { status: number }).status : undefined;
    if (status === 0) return 'Could not reach the Soliton API. Check that it is running.';
    if (status === 401) return 'Your session has ended. Please sign in again.';
    if (status === 403) return 'This account is not allowed to do that.';
    if (status === 429) return 'Too many requests in a short time. Wait a moment and try again.';
    // Server faults can carry raw internals (SQL, stack text) — never show those.
    if (status !== undefined && status >= 500) return `${fallback} The server reported an error.`;
    return err.message || fallback;
  }
  return fallback;
}
