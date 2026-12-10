import { PUFF_EVENTS, PUFF_MESSAGES, ownerGreeting } from './messages';
import {
  INITIAL_PUFF_POLICY_STATE as S0,
  decidePuffMessage,
  recordPuffDismissed,
  recordPuffShown,
} from './policy';
import { PUFF_STATES } from './states';

describe('Puff messages', () => {
  it('every event has copy and a canonical state', () => {
    for (const e of PUFF_EVENTS) {
      expect(PUFF_MESSAGES[e].text.length).toBeGreaterThan(0);
      expect(PUFF_STATES).toContain(PUFF_MESSAGES[e].state);
    }
  });

  it('never announces payment outcomes', () => {
    expect(PUFF_EVENTS.some((e) => /payment/i.test(e))).toBe(false);
  });

  it('greets by time of day', () => {
    expect(ownerGreeting(8)).toMatch(/^Good morning/);
    expect(ownerGreeting(14)).toMatch(/^Good afternoon/);
    expect(ownerGreeting(20)).toMatch(/^Good evening/);
  });
});

describe('Puff message policy', () => {
  it('shows a fresh event, then holds the same event during its cooldown', () => {
    expect(decidePuffMessage(S0, 'customer.welcome', 0).show).toBe(true);
    const s1 = recordPuffShown(S0, 'customer.welcome', 0);
    expect(decidePuffMessage(s1, 'customer.welcome', 60_000)).toEqual({
      show: false,
      reason: 'cooldown',
    });
    expect(decidePuffMessage(s1, 'customer.welcome', 6 * 60_000).show).toBe(true);
  });

  it('spaces different non-essential events', () => {
    const s1 = recordPuffShown(S0, 'customer.waiting', 0);
    expect(decidePuffMessage(s1, 'customer.position_updated', 5_000)).toEqual({
      show: false,
      reason: 'too-soon',
    });
    expect(decidePuffMessage(s1, 'customer.position_updated', 25_000).show).toBe(true);
  });

  it('keeps dismissed non-essential events dismissed', () => {
    const s1 = recordPuffDismissed(S0, 'customer.waiting');
    expect(decidePuffMessage(s1, 'customer.waiting', 10 * 60_000)).toEqual({
      show: false,
      reason: 'dismissed',
    });
  });

  it('always shows essential events, even after a dismissal or right after another message', () => {
    let s = recordPuffShown(S0, 'customer.waiting', 0);
    s = recordPuffDismissed(s, 'customer.token_called');
    expect(s.dismissed).not.toContain('customer.token_called');
    expect(decidePuffMessage(s, 'customer.token_called', 1).show).toBe(true);
  });
});

describe('Puff localisation', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PUFF_EVENTS, puffText, ownerGreeting, toPuffLocale } = require('./messages');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PUFF_MESSAGES_HI } = require('./messages.hi');

  it('has a Hindi line for every event', () => {
    for (const event of PUFF_EVENTS) {
      expect(typeof PUFF_MESSAGES_HI[event]).toBe('string');
      expect(PUFF_MESSAGES_HI[event].length).toBeGreaterThan(0);
      expect(puffText(event, 'hi')).toBe(PUFF_MESSAGES_HI[event]);
    }
    expect(Object.keys(PUFF_MESSAGES_HI).sort()).toEqual([...PUFF_EVENTS].sort());
  });

  it('falls back to English for unknown locales', () => {
    expect(toPuffLocale('hi-IN')).toBe('hi');
    expect(toPuffLocale('fr')).toBe('en');
    expect(toPuffLocale(undefined)).toBe('en');
    expect(puffText('customer.waiting', 'ta')).toBe('Relax! Your turn is getting closer.');
  });

  it('greets owners in Hindi by time of day', () => {
    expect(ownerGreeting(9, 'hi')).toContain('सुप्रभात');
    expect(ownerGreeting(20, 'en')).toBe("Good evening! Let's make today productive.");
  });
});
