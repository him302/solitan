import { ownerPuffEvent } from './ownerPuff';

const ev = (type: string, payload: unknown = null) => ({
  type,
  entityId: 'salon-1',
  version: 1,
  timestamp: '2026-01-01T00:00:00Z',
  payload,
});

describe('ownerPuffEvent', () => {
  it('greets a new customer', () => {
    expect(ownerPuffEvent(ev('queue.entry.joined', { entryId: 'e1' }), 'u1')).toEqual({
      type: 'OWNER_NEW_ENTRY',
    });
  });

  it('tells the requested staff member the customer is theirs', () => {
    expect(ownerPuffEvent(ev('queue.entry.joined', { preferredStaffUserId: 'u1' }), 'u1')).toEqual({
      type: 'STAFF_TASK_ASSIGNED',
    });
    expect(ownerPuffEvent(ev('queue.entry.joined', { preferredStaffUserId: 'u2' }), 'u1')).toEqual({
      type: 'OWNER_NEW_ENTRY',
    });
  });

  it('ignores other queue events', () => {
    expect(ownerPuffEvent(ev('queue.entry.completed'), 'u1')).toBeNull();
    expect(ownerPuffEvent(ev('queue.paused'), 'u1')).toBeNull();
  });
});
