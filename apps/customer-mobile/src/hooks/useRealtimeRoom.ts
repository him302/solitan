import { useEffect, useRef } from 'react';
import type { RealtimeEvent } from '@soliton/api-contract';
import { getClient } from './useEntryRealtime';

/**
 * Listens to one realtime room (salon or entry/appointment) and calls `onEvent` for each
 * server push. Silent when realtime is unavailable: screens still poll over HTTP.
 * Pass `null` to stay unsubscribed (e.g. until the salon id is known).
 */
export function useRealtimeRoom(
  room: string | null,
  onEvent: (event: RealtimeEvent) => void,
): void {
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!room) return undefined;
    let cleanup: (() => void) | null = null;
    let cancelled = false;
    void (async () => {
      try {
        const client = await getClient();
        if (cancelled) return;
        cleanup = client.subscribe(room, (event) => onEventRef.current(event));
      } catch {
        // Realtime unavailable — HTTP polling keeps the screen correct.
      }
    })();
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [room]);
}
