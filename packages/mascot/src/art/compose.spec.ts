import {
  composePuff,
  puffShapes,
  PUFF_EXPRESSION_NAMES,
  PUFF_POSE_NAMES,
  PUFF_PROPS,
} from './compose';
import { PUFF_PALETTE, PUFF_VARIANTS } from './palette';
import { renderPuffSvg } from './svg';
import type { PuffNode } from './types';

const parts = (n: PuffNode, out: string[] = []): string[] => {
  if (n.type === 'g') {
    out.push(n.part);
    n.children.forEach((c) => parts(c, out));
  }
  return out;
};

describe('Puff artwork', () => {
  it('is deterministic', () => {
    expect(renderPuffSvg(composePuff({ expression: 'joyful', pose: 'waving' }))).toBe(
      renderPuffSvg(composePuff({ expression: 'joyful', pose: 'waving' })),
    );
  });

  it('renders every expression, pose, prop and variant to valid SVG', () => {
    const combos = [
      ...PUFF_EXPRESSION_NAMES.map((expression) => ({ expression })),
      ...PUFF_POSE_NAMES.map((pose) => ({ pose })),
      ...PUFF_PROPS.map((prop) => ({ prop })),
      ...PUFF_VARIANTS.map((variant) => ({ variant })),
    ];
    for (const c of combos) {
      const svg = renderPuffSvg(composePuff(c));
      expect(svg.startsWith('<svg')).toBe(true);
      expect(svg).not.toMatch(/NaN|undefined/);
    }
  });

  it('expressions actually differ from each other', () => {
    const seen = new Set(
      PUFF_EXPRESSION_NAMES.map((expression) => renderPuffSvg(composePuff({ expression }))),
    );
    expect(seen.size).toBe(PUFF_EXPRESSION_NAMES.length);
    expect(PUFF_EXPRESSION_NAMES.length).toBeGreaterThanOrEqual(12);
  });

  it('only uses the brand palette in colour mode', () => {
    const allowed = new Set<string>([...Object.values(PUFF_PALETTE), 'none']);
    for (const prop of PUFF_PROPS) {
      const scene = composePuff({ prop, expression: 'excited' });
      for (const s of puffShapes(scene)) {
        expect(allowed).toContain(scene.colors[s.fill ?? 'none']);
        if (s.stroke) expect(allowed).toContain(scene.colors[s.stroke]);
      }
    }
  });

  it('exposes the animatable parts renderers rely on', () => {
    const p = parts(composePuff({ pose: 'waving' }).root);
    for (const part of [
      'root',
      'figure',
      'body',
      'face',
      'eyes',
      'gaze',
      'mouth',
      'arm-left',
      'arm-right',
    ]) {
      expect(p).toContain(part);
    }
  });

  it('turnaround: side view hides the far eye and back view has no face', () => {
    const front = puffShapes(composePuff({ turn: 0 })).filter(
      (s) => s.type === 'ellipse' && s.fill === 'navy',
    );
    const side = puffShapes(composePuff({ turn: 1 })).filter(
      (s) => s.type === 'ellipse' && s.fill === 'navy',
    );
    expect(side.length).toBe(front.length - 1);
    expect(parts(composePuff({ turn: 'back' }).root)).not.toContain('face');
  });

  it('adds a title only when labelled', () => {
    expect(renderPuffSvg(composePuff(), { title: 'Puff <3' })).toContain(
      '<title>Puff &lt;3</title>',
    );
    expect(renderPuffSvg(composePuff())).toContain('aria-hidden="true"');
  });
});
