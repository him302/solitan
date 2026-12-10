import { ApiError } from '@soliton/api-client';
import type { PuffMachineEvent } from '@soliton/mascot';

export interface QueryHealth {
  error: unknown;
  /** react-query's dataUpdatedAt / errorUpdatedAt (0 when never). */
  dataUpdatedAt: number;
  errorUpdatedAt: number;
}

/**
 * Turns a query's latest outcome into Puff's connection event:
 * - the latest result is a network failure (ApiError status 0) → CONNECTION_LOST
 * - the latest result is any other failure                     → REQUEST_FAILED
 * - the latest result is a success                             → CONNECTION_RESTORED
 * - nothing has happened yet                                   → null
 */
export function puffConnectionEvent({
  error,
  dataUpdatedAt,
  errorUpdatedAt,
}: QueryHealth): PuffMachineEvent | null {
  if (!dataUpdatedAt && !errorUpdatedAt) return null;
  if (error && errorUpdatedAt >= dataUpdatedAt) {
    return error instanceof ApiError && error.status === 0
      ? { type: 'CONNECTION_LOST' }
      : { type: 'REQUEST_FAILED' };
  }
  return { type: 'CONNECTION_RESTORED' };
}
