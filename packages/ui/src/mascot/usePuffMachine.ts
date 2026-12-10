import { useCallback, useEffect, useState } from 'react';
import {
  createPuffMachine,
  puffFrame,
  puffSettlesIn,
  puffTransition,
  type PuffFrame,
  type PuffMachine,
  type PuffMachineEvent,
} from '@soliton/mascot';

export interface PuffMachineHandle {
  /** What Puff shows right now. */
  frame: PuffFrame;
  /** Feed a confirmed application event (server response or realtime push). */
  send: (event: PuffMachineEvent) => void;
  machine: PuffMachine;
}

/**
 * Drives Puff's state machine for one screen. Reactions (joined, moved up, new customer)
 * expire on their own: a single timer re-renders when the current one ends, then Puff
 * settles back to the screen's situation.
 */
export function usePuffMachine(initial?: PuffFrame): PuffMachineHandle {
  const [machine, setMachine] = useState<PuffMachine>(() => createPuffMachine(initial));
  const [, setTick] = useState(0);

  const send = useCallback((event: PuffMachineEvent) => {
    setMachine((m) => puffTransition(m, event, Date.now()));
  }, []);

  const now = Date.now();
  const settlesIn = puffSettlesIn(machine, now);
  const until = machine.reaction?.until ?? null;

  useEffect(() => {
    if (settlesIn === null) return undefined;
    const id = setTimeout(() => setTick((n) => n + 1), settlesIn + 16);
    return () => clearTimeout(id);
    // Re-arm only when a new reaction starts.
  }, [until, machine.connection]);

  return { frame: puffFrame(machine, now), send, machine };
}
