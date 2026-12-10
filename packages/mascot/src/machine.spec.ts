import {
  INITIAL_PUFF_MACHINE,
  PUFF_MOVED_UP_COOLDOWN_MS,
  PUFF_REACTION_MS,
  puffFrame,
  puffSettlesIn,
  puffTransition,
  type PuffMachine,
  type PuffMachineEvent,
} from './machine';
import { PUFF_EVENTS, PUFF_MESSAGES } from './messages';
import { PUFF_STATES } from './states';

/** Runs events in order (each at its given time) and returns the final machine. */
function run(steps: Array<[PuffMachineEvent, number]>, start: PuffMachine = INITIAL_PUFF_MACHINE) {
  return steps.reduce((m, [event, at]) => puffTransition(m, event, at), start);
}

const waiting = (ahead: number | null) =>
  ({ type: 'QUEUE_UPDATE', entry: { status: 'waiting', queuePositionAhead: ahead } }) as const;

describe('Puff state machine', () => {
  it('starts idle and silent', () => {
    expect(puffFrame(INITIAL_PUFF_MACHINE, 0)).toEqual({ state: 'idle', event: null });
  });

  it('greets on app open', () => {
    expect(puffFrame(run([[{ type: 'APP_OPENED' }, 0]]), 0)).toEqual({
      state: 'welcome',
      event: 'customer.welcome',
    });
  });

  it('searches, then settles to idle with results or confused without', () => {
    const searching = run([[{ type: 'SEARCH_STARTED' }, 0]]);
    expect(puffFrame(searching, 0).state).toBe('searching');
    expect(
      puffFrame(puffTransition(searching, { type: 'SEARCH_RESULTS', count: 3 }, 1), 1).state,
    ).toBe('idle');
    expect(
      puffFrame(puffTransition(searching, { type: 'SEARCH_RESULTS', count: 0 }, 1), 1),
    ).toEqual({
      state: 'confused',
      event: 'customer.no_results',
    });
  });

  it('celebrates joining the queue, then settles to waiting', () => {
    const m = run([[{ type: 'QUEUE_JOINED' }, 1000]]);
    expect(puffFrame(m, 1000)).toEqual({ state: 'celebrating', event: 'customer.queue_joined' });
    expect(puffSettlesIn(m, 1000)).toBe(PUFF_REACTION_MS.long);
    expect(puffFrame(m, 1000 + PUFF_REACTION_MS.long)).toEqual({
      state: 'waiting',
      event: 'customer.waiting',
    });
    expect(puffSettlesIn(m, 1000 + PUFF_REACTION_MS.long)).toBeNull();
  });

  describe('queue updates (server data only)', () => {
    it('reacts to a real decrease in position, not to the first snapshot', () => {
      const first = run([[waiting(5), 0]]);
      expect(puffFrame(first, 0)).toEqual({ state: 'waiting', event: 'customer.waiting' });
      const moved = puffTransition(first, waiting(4), 100);
      expect(puffFrame(moved, 100)).toEqual({ state: 'happy', event: 'customer.position_updated' });
      expect(puffFrame(moved, 100 + PUFF_REACTION_MS.short).state).toBe('waiting');
    });

    it('does not react when the position stays the same or gets worse', () => {
      expect(
        puffFrame(
          run([
            [waiting(3), 0],
            [waiting(3), 50],
          ]),
          50,
        ).state,
      ).toBe('waiting');
      expect(
        puffFrame(
          run([
            [waiting(3), 0],
            [waiting(4), 50],
          ]),
          50,
        ).state,
      ).toBe('waiting');
    });

    it('rate-limits "moving up" with a cooldown', () => {
      const m = run([
        [waiting(5), 0],
        [waiting(4), 1000],
        [waiting(3), 1000 + PUFF_REACTION_MS.short + 1],
      ]);
      // Second decrease came inside the cooldown: no new reaction.
      expect(puffFrame(m, 1000 + PUFF_REACTION_MS.short + 1).state).toBe('waiting');
      const later = puffTransition(m, waiting(2), 1000 + PUFF_MOVED_UP_COOLDOWN_MS);
      expect(puffFrame(later, 1000 + PUFF_MOVED_UP_COOLDOWN_MS).state).toBe('happy');
    });

    it('points when the customer is next', () => {
      expect(
        puffFrame(
          run([
            [waiting(2), 0],
            [waiting(0), 10],
          ]),
          10,
        ),
      ).toEqual({
        state: 'pointing',
        event: 'customer.turn_approaching',
      });
    });

    it('cheers once when called, then stays alert', () => {
      const called = {
        type: 'QUEUE_UPDATE',
        entry: { status: 'serving', queuePositionAhead: null },
      } as const;
      const m = run([
        [waiting(0), 0],
        [called, 10],
      ]);
      expect(puffFrame(m, 10)).toEqual({ state: 'excited', event: 'customer.token_called' });
      expect(puffFrame(m, 10 + PUFF_REACTION_MS.long)).toEqual({
        state: 'alert',
        event: 'customer.token_called',
      });
      // A repeated push of the same status does not replay the cheer.
      const again = puffTransition(m, called, 10 + PUFF_REACTION_MS.long);
      expect(puffFrame(again, 10 + PUFF_REACTION_MS.long).state).toBe('alert');
    });

    it('helps once the customer has arrived and service is running', () => {
      const m = run([
        [
          {
            type: 'QUEUE_UPDATE',
            entry: { status: 'serving', queuePositionAhead: null, arrivedAt: '2026-01-01' },
          },
          0,
        ],
      ]);
      expect(puffFrame(m, PUFF_REACTION_MS.long)).toEqual({
        state: 'helping',
        event: 'customer.service_started',
      });
    });

    it('celebrates completion and is sad (silently) on cancel or no-show', () => {
      const done = {
        type: 'QUEUE_UPDATE',
        entry: { status: 'completed', queuePositionAhead: null },
      } as const;
      expect(puffFrame(run([[done, 0]]), 0).state).toBe('celebrating');
      for (const status of ['cancelled', 'no_show']) {
        const m = run([[{ type: 'QUEUE_UPDATE', entry: { status, queuePositionAhead: null } }, 0]]);
        expect(puffFrame(m, 0)).toEqual({ state: 'sad', event: null });
      }
    });
  });

  describe('appointments', () => {
    it('waits quietly when an existing appointment is opened', () => {
      expect(puffFrame(run([[{ type: 'APPOINTMENT_UPDATE', status: 'scheduled' }, 0]]), 0)).toEqual(
        {
          state: 'waiting',
          event: null,
        },
      );
    });

    it('celebrates a fresh booking once, then waits', () => {
      const m = run([
        [{ type: 'APPOINTMENT_UPDATE', status: 'confirmed' }, 0],
        [{ type: 'APPOINTMENT_BOOKED' }, 0],
      ]);
      expect(puffFrame(m, 0)).toEqual({
        state: 'celebrating',
        event: 'customer.appointment_confirmed',
      });
      expect(puffFrame(m, PUFF_REACTION_MS.long).state).toBe('waiting');
      const onWay = puffTransition(
        m,
        { type: 'APPOINTMENT_UPDATE', status: 'customer_on_way' },
        PUFF_REACTION_MS.long,
      );
      expect(puffFrame(onWay, PUFF_REACTION_MS.long).state).toBe('waiting');
    });

    it('follows service start, completion and cancellation', () => {
      expect(
        puffFrame(run([[{ type: 'APPOINTMENT_UPDATE', status: 'in_service' }, 0]]), 0).state,
      ).toBe('helping');
      expect(
        puffFrame(run([[{ type: 'APPOINTMENT_UPDATE', status: 'completed' }, 0]]), 0).state,
      ).toBe('celebrating');
      expect(puffFrame(run([[{ type: 'APPOINTMENT_UPDATE', status: 'cancelled' }, 0]]), 0)).toEqual(
        {
          state: 'sad',
          event: 'customer.appointment_cancelled',
        },
      );
    });
  });

  describe('connection layer', () => {
    it('offline supersedes everything, including a fresh reaction', () => {
      const m = run([
        [{ type: 'QUEUE_JOINED' }, 0],
        [{ type: 'CONNECTION_LOST' }, 10],
        [waiting(1), 20],
      ]);
      expect(puffFrame(m, 20)).toEqual({ state: 'offline', event: 'customer.offline' });
    });

    it('keeps tracking server data while offline and shows it once back', () => {
      const m = run([
        [{ type: 'CONNECTION_LOST' }, 0],
        [waiting(0), 10],
        [{ type: 'CONNECTION_RESTORED' }, 20],
      ]);
      expect(puffFrame(m, 20)).toEqual({ state: 'happy', event: 'customer.back_online' });
      expect(puffFrame(m, 20 + PUFF_REACTION_MS.short)).toEqual({
        state: 'pointing',
        event: 'customer.turn_approaching',
      });
    });

    it('a request failure does not hide "offline", and clears without a cheer', () => {
      const offline = run([
        [{ type: 'CONNECTION_LOST' }, 0],
        [{ type: 'REQUEST_FAILED' }, 1],
      ]);
      expect(puffFrame(offline, 1).state).toBe('offline');
      const failed = run([[{ type: 'REQUEST_FAILED' }, 0]]);
      expect(puffFrame(failed, 0)).toEqual({ state: 'error', event: 'customer.error' });
      expect(puffFrame(puffTransition(failed, { type: 'CONNECTION_RESTORED' }, 1), 1).state).toBe(
        'idle',
      );
    });
  });

  describe('owner and staff', () => {
    it('gets excited about a new customer, then returns to the situation', () => {
      const m = run([
        [{ type: 'OWNER_QUEUE_EMPTY' }, 0],
        [{ type: 'OWNER_NEW_ENTRY' }, 10],
      ]);
      expect(puffFrame(m, 10)).toEqual({ state: 'excited', event: 'owner.new_queue_entry' });
      expect(puffFrame(m, 10 + PUFF_REACTION_MS.long).state).toBe('sleeping');
    });

    it('a lower-priority reaction never interrupts a higher one', () => {
      const m = run([
        [{ type: 'STAFF_TASK_ASSIGNED' }, 0],
        [{ type: 'OWNER_NEW_ENTRY' }, 10],
      ]);
      expect(puffFrame(m, 10)).toEqual({ state: 'pointing', event: 'staff.task_assigned' });
    });

    it('greets with a custom owner line, sleeps when closed, idles when busy', () => {
      expect(
        puffFrame(run([[{ type: 'OWNER_OPENED', event: 'owner.salon_closed' }, 0]]), 0).event,
      ).toBe('owner.salon_closed');
      expect(puffFrame(run([[{ type: 'OWNER_SALON_CLOSED' }, 0]]), 0).state).toBe('sleeping');
      expect(puffFrame(run([[{ type: 'OWNER_QUEUE_BUSY' }, 0]]), 0).state).toBe('idle');
      expect(puffFrame(run([[{ type: 'ADMIN_IDLE' }, 0]]), 0).state).toBe('idle');
    });
  });

  it('RESET returns to the initial machine', () => {
    expect(
      run([
        [{ type: 'CONNECTION_LOST' }, 0],
        [{ type: 'RESET' }, 1],
      ]),
    ).toBe(INITIAL_PUFF_MACHINE);
  });

  it('only ever produces valid states and known events', () => {
    const events: PuffMachineEvent[] = [
      { type: 'APP_OPENED' },
      { type: 'SEARCH_STARTED' },
      { type: 'SEARCH_RESULTS', count: 0 },
      { type: 'QUEUE_JOINED' },
      waiting(3),
      waiting(1),
      { type: 'QUEUE_UPDATE', entry: { status: 'serving', queuePositionAhead: null } },
      { type: 'APPOINTMENT_UPDATE', status: 'mystery' },
      { type: 'OWNER_NEW_ENTRY' },
      { type: 'REQUEST_FAILED' },
      { type: 'CONNECTION_LOST' },
      { type: 'CONNECTION_RESTORED' },
    ];
    let m = INITIAL_PUFF_MACHINE;
    events.forEach((e, i) => {
      m = puffTransition(m, e, i * 100);
      const frame = puffFrame(m, i * 100);
      expect(PUFF_STATES).toContain(frame.state);
      if (frame.event) expect(PUFF_EVENTS).toContain(frame.event);
    });
  });

  it('never pairs a line with a state other than the one it was written for, except reactions', () => {
    // Situational lines must match their declared state so the face fits the words.
    const m = run([[waiting(0), 0]]);
    const frame = puffFrame(m, 0);
    expect(PUFF_MESSAGES[frame.event!].state).toBe(frame.state);
  });
});
