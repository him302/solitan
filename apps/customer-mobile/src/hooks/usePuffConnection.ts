import { useEffect } from 'react';
import type { PuffMachineEvent } from '@soliton/mascot';
import { puffConnectionEvent, type QueryHealth } from '../utils/puffConnection';

/** Feeds a query's network outcome to Puff (offline / error / back online). */
export function usePuffConnection(
  send: (event: PuffMachineEvent) => void,
  health: QueryHealth,
): void {
  const event = puffConnectionEvent(health);
  const key = event
    ? `${event.type}:${Math.max(health.dataUpdatedAt, health.errorUpdatedAt)}`
    : null;
  useEffect(() => {
    if (event) send(event);
    // Re-run only when the query reports a new outcome.
  }, [key]);
}
