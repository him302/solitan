import type { PuffNode, PuffScene, PuffShape } from './types';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function paintAttrs(shape: PuffShape, colors: PuffScene['colors']): string {
  const a: string[] = [];
  a.push(`fill="${colors[shape.fill ?? 'none']}"`);
  if (shape.stroke && shape.stroke !== 'none') {
    a.push(`stroke="${colors[shape.stroke]}"`);
    a.push(`stroke-width="${shape.strokeWidth ?? 1}"`);
    a.push('stroke-linecap="round" stroke-linejoin="round"');
  }
  if (shape.opacity !== undefined && shape.opacity !== 1) a.push(`opacity="${shape.opacity}"`);
  if (shape.rotate)
    a.push(`transform="rotate(${shape.rotate.angle} ${shape.rotate.cx} ${shape.rotate.cy})"`);
  return a.join(' ');
}

function node(n: PuffNode, colors: PuffScene['colors']): string {
  if (n.type === 'g') {
    return `<g data-part="${n.part}">${n.children.map((c) => node(c, colors)).join('')}</g>`;
  }
  const p = paintAttrs(n, colors);
  switch (n.type) {
    case 'path':
      return `<path d="${n.d}" ${p}/>`;
    case 'ellipse':
      return `<ellipse cx="${n.cx}" cy="${n.cy}" rx="${n.rx}" ry="${n.ry}" ${p}/>`;
    case 'circle':
      return `<circle cx="${n.cx}" cy="${n.cy}" r="${n.r}" ${p}/>`;
    case 'rect':
      return `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}"${n.rx ? ` rx="${n.rx}"` : ''} ${p}/>`;
  }
}

export interface PuffSvgOptions {
  /** Rendered pixel size (square). Defaults to the viewBox size. */
  size?: number;
  /** Accessible title. Omit for decorative output. */
  title?: string;
  /** Extra SVG placed behind Puff (e.g. an illustration backdrop), in viewBox units. */
  backdrop?: string;
  /** Override the viewBox (e.g. to crop for an icon). */
  viewBox?: string;
}

/** Serialises a scene to a standalone SVG document string (used for exported assets). */
export function renderPuffSvg(scene: PuffScene, options: PuffSvgOptions = {}): string {
  const size = options.size ?? scene.width;
  const title = options.title ? `<title>${esc(options.title)}</title>` : '';
  const role = options.title ? ' role="img"' : ' aria-hidden="true"';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${options.viewBox ?? scene.viewBox}" width="${size}" height="${size}"${role}>` +
    title +
    (options.backdrop ?? '') +
    node(scene.root, scene.colors) +
    '</svg>'
  );
}
