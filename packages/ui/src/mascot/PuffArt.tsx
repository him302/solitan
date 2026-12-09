import type { ComponentType, ReactNode } from 'react';
import { View } from 'react-native';
import { PUFF_PALETTE, type PuffNode, type PuffScene, type PuffShape } from '@soliton/mascot';

/**
 * Draws a Puff scene with react-native-svg. The library is loaded optionally: if it is
 * missing from the native build, Puff degrades to a simple View-drawn badge instead of
 * crashing the screen.
 */

type SvgComponent = ComponentType<Record<string, unknown> & { children?: ReactNode }>;
interface SvgModule {
  Svg: SvgComponent;
  G: SvgComponent;
  Path: SvgComponent;
  Ellipse: SvgComponent;
  Circle: SvgComponent;
  Rect: SvgComponent;
}

let svgModule: SvgModule | null | undefined;
function loadSvg(): SvgModule | null {
  if (svgModule !== undefined) return svgModule;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const m = require('react-native-svg') as Partial<SvgModule> & { default?: SvgComponent };
    const Svg = m.Svg ?? m.default;
    svgModule =
      Svg && m.G && m.Path && m.Ellipse && m.Circle && m.Rect ? ({ ...m, Svg } as SvgModule) : null;
  } catch {
    svgModule = null;
  }
  return svgModule;
}

/** True when the vector renderer is available (exposed for tests/diagnostics). */
export function isPuffVectorAvailable(): boolean {
  return loadSvg() !== null;
}

function paintProps(s: PuffShape, colors: PuffScene['colors']) {
  const p: Record<string, unknown> = { fill: colors[s.fill ?? 'none'] };
  if (s.stroke && s.stroke !== 'none') {
    p.stroke = colors[s.stroke];
    p.strokeWidth = s.strokeWidth ?? 1;
    p.strokeLinecap = 'round';
    p.strokeLinejoin = 'round';
  }
  if (s.opacity !== undefined) p.opacity = s.opacity;
  if (s.rotate) {
    p.rotation = s.rotate.angle;
    p.originX = s.rotate.cx;
    p.originY = s.rotate.cy;
  }
  return p;
}

function renderNode(
  n: PuffNode,
  colors: PuffScene['colors'],
  M: SvgModule,
  key: string,
): ReactNode {
  if (n.type === 'g') {
    return <M.G key={key}>{n.children.map((c, i) => renderNode(c, colors, M, `${key}.${i}`))}</M.G>;
  }
  const p = paintProps(n, colors);
  switch (n.type) {
    case 'path':
      return <M.Path key={key} d={n.d} {...p} />;
    case 'ellipse':
      return <M.Ellipse key={key} cx={n.cx} cy={n.cy} rx={n.rx} ry={n.ry} {...p} />;
    case 'circle':
      return <M.Circle key={key} cx={n.cx} cy={n.cy} r={n.r} {...p} />;
    case 'rect':
      return (
        <M.Rect key={key} x={n.x} y={n.y} width={n.width} height={n.height} rx={n.rx} {...p} />
      );
  }
}

/** Minimal still badge used only when react-native-svg is unavailable. */
function FallbackPuff({ size }: { size: number }) {
  const eye = size * 0.12;
  return (
    <View
      style={{
        width: size * 0.78,
        height: size * 0.72,
        borderRadius: size,
        backgroundColor: PUFF_PALETTE.primary,
        borderWidth: Math.max(1.5, size * 0.02),
        borderColor: PUFF_PALETTE.navy,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: size * 0.5,
          height: size * 0.38,
          borderRadius: size,
          backgroundColor: PUFF_PALETTE.light,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: size * 0.08,
        }}
      >
        <View
          style={{
            width: eye * 0.85,
            height: eye,
            borderRadius: eye,
            backgroundColor: PUFF_PALETTE.navy,
          }}
        />
        <View
          style={{
            width: eye * 0.85,
            height: eye,
            borderRadius: eye,
            backgroundColor: PUFF_PALETTE.navy,
          }}
        />
      </View>
    </View>
  );
}

export function PuffArt({ scene, size }: { scene: PuffScene; size: number }) {
  const M = loadSvg();
  if (!M) {
    return (
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <FallbackPuff size={size} />
      </View>
    );
  }
  return (
    <M.Svg width={size} height={size} viewBox={scene.viewBox}>
      {renderNode(scene.root, scene.colors, M, 'p')}
    </M.Svg>
  );
}
