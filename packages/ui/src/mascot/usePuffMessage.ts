import { useCallback, useEffect, useState } from 'react';
import {
  decidePuffMessage,
  INITIAL_PUFF_POLICY_STATE,
  PUFF_MESSAGES,
  recordPuffDismissed,
  recordPuffShown,
  type PuffEvent,
  type PuffMessageSpec,
  type PuffPolicyState,
} from '@soliton/mascot';

// Session-wide memory so Puff does not repeat itself across screens.
let policy: PuffPolicyState = INITIAL_PUFF_POLICY_STATE;

/** Test hook: forget what Puff has said this session. */
export function resetPuffMessageSession(): void {
  policy = INITIAL_PUFF_POLICY_STATE;
}

export interface PuffMessageHandle {
  /** The message to show now, or null when the policy holds it back. */
  message: PuffMessageSpec | null;
  /** Dismiss handler (undefined for essential messages, which cannot be dismissed). */
  dismiss: (() => void) | undefined;
}

/**
 * Shows Puff's line for a real application event, subject to the shared message policy
 * (rate-limited, dismissible, essential events always shown). Pass `null` when no event
 * applies. Only pass events that the data on screen has actually confirmed.
 */
export function usePuffMessage(event: PuffEvent | null): PuffMessageHandle {
  const [shown, setShown] = useState<PuffEvent | null>(null);

  useEffect(() => {
    if (!event) {
      setShown(null);
      return;
    }
    const now = Date.now();
    if (shown === event) return;
    if (decidePuffMessage(policy, event, now).show) {
      policy = recordPuffShown(policy, event, now);
      setShown(event);
    } else {
      setShown(null);
    }
  }, [event]);

  const dismiss = useCallback(() => {
    if (!shown) return;
    policy = recordPuffDismissed(policy, shown);
    setShown(null);
  }, [shown]);

  const message = shown ? PUFF_MESSAGES[shown] : null;
  return { message, dismiss: message && !message.essential ? dismiss : undefined };
}
