import {
  LEGACY_STATE_ALIASES,
  MASCOT_STATES,
  PUFF_STATES,
  PUFF_STATE_SPECS,
  resolveMascotView,
  toMascotState,
  toPuffState,
  mascotLabel,
} from './states';
import { PUFF_EXPRESSIONS, PUFF_POSES, PUFF_PROPS } from './art/compose';

describe('Puff state model', () => {
  it('defines the canonical component states', () => {
    expect(PUFF_STATES).toEqual(
      expect.arrayContaining([
        'welcome',
        'idle',
        'happy',
        'excited',
        'thinking',
        'searching',
        'waiting',
        'alert',
        'sad',
        'confused',
        'sleeping',
        'celebrating',
        'error',
      ]),
    );
    expect(new Set(PUFF_STATES).size).toBe(PUFF_STATES.length);
  });

  it('keeps every legacy state valid and maps it to a canonical state', () => {
    for (const [legacy, canonical] of Object.entries(LEGACY_STATE_ALIASES)) {
      expect(MASCOT_STATES).toContain(legacy);
      expect(PUFF_STATES).toContain(canonical);
      expect(toPuffState(legacy)).toBe(canonical);
    }
  });

  it('state matrix: every state resolves to drawable artwork and a label', () => {
    for (const state of MASCOT_STATES) {
      const view = resolveMascotView(state);
      expect(view.state).toBe(state);
      expect(view.label.length).toBeGreaterThan(0);
      expect(mascotLabel(state).length).toBeGreaterThan(0);
      expect(PUFF_POSES[view.pose]).toBeDefined();
      expect(PUFF_EXPRESSIONS[view.expression]).toBeDefined();
      expect(PUFF_PROPS).toContain(view.prop);
    }
  });

  it('only blinks in states whose eyes are open', () => {
    for (const state of PUFF_STATES) {
      const spec = PUFF_STATE_SPECS[state];
      if (spec.blinks) {
        expect(['open', 'wide', 'confused', 'wink']).toContain(
          PUFF_EXPRESSIONS[spec.expression].eyes,
        );
      }
    }
  });

  it('animates by default, and is static under reduced motion or quiet mode', () => {
    expect(resolveMascotView('waiting').animated).toBe(true);
    expect(resolveMascotView('idle').blinks).toBe(true);
    expect(resolveMascotView('waiting', { reducedMotion: true }).animated).toBe(false);
    expect(resolveMascotView('idle', { reducedMotion: true }).blinks).toBe(false);
    expect(resolveMascotView('waiting', { quietMode: true }).animated).toBe(false);
  });

  it('honours a custom accessibility label and hideProp', () => {
    expect(resolveMascotView('idle', { label: 'Custom' }).label).toBe('Custom');
    expect(resolveMascotView('waiting', { hideProp: true }).prop).toBe('none');
  });

  it('falls back to idle for an invalid state', () => {
    expect(toMascotState('not_a_state')).toBe('idle');
    expect(resolveMascotView('not_a_state').state).toBe('idle');
    expect(resolveMascotView(undefined).puffState).toBe('idle');
    expect(toMascotState('waiting')).toBe('waiting');
  });
});
