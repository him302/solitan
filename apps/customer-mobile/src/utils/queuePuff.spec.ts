import { queuePuff } from './queuePuff';

describe('queuePuff (server data → Puff)', () => {
  it('waiting: calm by default', () => {
    expect(queuePuff({ status: 'waiting', queuePositionAhead: 4 }, null)).toEqual({
      state: 'waiting',
      event: 'customer.waiting',
    });
  });
  it('only says "moving up" on a real server-reported decrease', () => {
    expect(queuePuff({ status: 'waiting', queuePositionAhead: 3 }, 4).event).toBe(
      'customer.position_updated',
    );
    expect(queuePuff({ status: 'waiting', queuePositionAhead: 4 }, 4).event).toBe(
      'customer.waiting',
    );
    expect(queuePuff({ status: 'waiting', queuePositionAhead: 5 }, 4).event).toBe(
      'customer.waiting',
    );
    expect(queuePuff({ status: 'waiting', queuePositionAhead: null }, 4).event).toBe(
      'customer.waiting',
    );
  });
  it('next in line points the way', () => {
    expect(queuePuff({ status: 'waiting', queuePositionAhead: 0 }, 1)).toEqual({
      state: 'pointing',
      event: 'customer.turn_approaching',
    });
  });
  it('serving and not arrived calls the customer (essential)', () => {
    expect(
      queuePuff({ status: 'serving', queuePositionAhead: 0, arrivedAt: null }, null).event,
    ).toBe('customer.token_called');
    expect(
      queuePuff(
        { status: 'serving', queuePositionAhead: 0, arrivedAt: '2026-12-09T10:00:00Z' },
        null,
      ),
    ).toEqual({ state: 'helping', event: null });
  });
  it('celebrates only a server-completed service', () => {
    expect(queuePuff({ status: 'completed', queuePositionAhead: null }, null).state).toBe(
      'celebrating',
    );
    expect(queuePuff({ status: 'pending', queuePositionAhead: null }, null)).toEqual({
      state: 'idle',
      event: null,
    });
    expect(queuePuff({ status: 'cancelled', queuePositionAhead: null }, null).event).toBeNull();
  });
});
