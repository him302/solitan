// Generates Puff's SVG asset set and the design sheet from the artwork-as-data in src/.
// Run `pnpm --filter @soliton/mascot assets` after `build`. Output is deterministic.
//
//   assets/puff/static/       puff-state-<state>.svg        one per canonical state
//   assets/puff/expressions/  puff-expression-<name>.svg     expression sheet frames
//   assets/puff/poses/        puff-pose-<name>.svg           pose sheet frames
//   assets/puff/views/        puff-view-<front|three-quarter|side|back>.svg
//   assets/puff/line/         puff-line-<name>.svg           navy line-art versions
//   assets/puff/illustrations puff-illustration-<name>.svg   scene illustrations
//   assets/puff/icons/        puff-icon-<app|avatar|mono>.svg
//   ../../docs/mascot/puff-design-sheet.html
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const M = require('../dist/index.js');
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'assets', 'puff');
const P = M.PUFF_PALETTE;

rmSync(out, { recursive: true, force: true });
const files = [];
function write(rel, svg) {
  const file = join(out, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, svg + '\n');
  files.push({ rel, svg });
}

const stateScene = (s, extra = {}) => {
  const v = M.PUFF_STATE_SPECS[s];
  return M.composePuff({ pose: v.pose, expression: v.expression, prop: v.prop, ...extra });
};

// States
for (const s of M.PUFF_STATES) {
  write(
    `static/puff-state-${s}.svg`,
    M.renderPuffSvg(stateScene(s), { size: 512, title: M.PUFF_STATE_SPECS[s].label }),
  );
  write(
    `line/puff-line-${s}.svg`,
    M.renderPuffSvg(stateScene(s, { variant: 'line' }), {
      size: 512,
      title: M.PUFF_STATE_SPECS[s].label,
    }),
  );
}
// Main character (transparent background)
write(
  'static/puff-main.svg',
  M.renderPuffSvg(M.composePuff({ expression: 'happy' }), {
    size: 1024,
    title: 'Puff, the Soliton mascot',
  }),
);

// Expressions (face crop so the faces read clearly on the sheet)
for (const e of M.PUFF_EXPRESSION_NAMES) {
  write(
    `expressions/puff-expression-${e}.svg`,
    M.renderPuffSvg(M.composePuff({ expression: e, shadow: false }), {
      size: 256,
      title: `Puff looking ${e}`,
      viewBox: '26 34 148 148',
    }),
  );
}
// Poses
const POSE_EXPR = {
  standing: 'neutral',
  low: 'sad',
  waving: 'joyful',
  celebrating: 'joyful',
  pointing: 'happy',
  thinking: 'thinking',
  scratching: 'confused',
  searching: 'curious',
  helping: 'happy',
};
const POSE_PROP = {
  searching: 'magnifier',
  helping: 'check',
  thinking: 'thought',
  scratching: 'question',
};
for (const p of M.PUFF_POSE_NAMES) {
  write(
    `poses/puff-pose-${p}.svg`,
    M.renderPuffSvg(
      M.composePuff({
        pose: p,
        expression: POSE_EXPR[p] ?? 'neutral',
        prop: POSE_PROP[p] ?? 'none',
      }),
      { size: 512, title: `Puff ${p} pose` },
    ),
  );
}
// Turnaround
const VIEWS = { front: 0, 'three-quarter': 0.5, side: 1, back: 'back' };
for (const [name, turn] of Object.entries(VIEWS)) {
  write(
    `views/puff-view-${name}.svg`,
    M.renderPuffSvg(M.composePuff({ turn }), { size: 512, title: `Puff, ${name} view` }),
  );
}

// Illustrations: Puff on a soft rounded backdrop with a few scene shapes.
const blob = (fill, extra = '') =>
  `<rect x="8" y="22" width="184" height="170" rx="56" fill="${fill}" opacity="0.55"/>${extra}`;
const ILLUSTRATIONS = {
  welcome: {
    state: 'welcome',
    backdrop: blob(
      P.light,
      `<circle cx="34" cy="44" r="6" fill="${P.white}"/><circle cx="174" cy="160" r="8" fill="${P.white}"/>`,
    ),
  },
  waiting: {
    state: 'waiting',
    backdrop: blob(
      P.light,
      `<rect x="20" y="150" width="40" height="8" rx="4" fill="${P.white}"/><rect x="20" y="164" width="28" height="8" rx="4" fill="${P.white}"/>`,
    ),
  },
  celebration: { state: 'celebrating', backdrop: blob(P.light) },
  error: {
    state: 'error',
    backdrop: blob(
      P.light,
      `<rect x="22" y="40" width="34" height="34" rx="10" fill="${P.white}"/><path d="M33 51 L45 63 M45 51 L33 63" stroke="${P.royal}" stroke-width="4" stroke-linecap="round"/>`,
    ),
  },
  offline: { state: 'offline', backdrop: blob(P.light) },
  'owner-dashboard': {
    scene: { pose: 'pointing', expression: 'happy', prop: 'chart' },
    backdrop: blob(
      P.light,
      `<rect x="22" y="150" width="12" height="22" rx="4" fill="${P.white}"/><rect x="38" y="140" width="12" height="32" rx="4" fill="${P.white}"/>`,
    ),
  },
  'admin-empty': {
    state: 'searching',
    backdrop: blob(
      P.light,
      `<rect x="20" y="40" width="44" height="10" rx="5" fill="${P.white}"/><rect x="20" y="56" width="30" height="10" rx="5" fill="${P.white}"/>`,
    ),
  },
};
for (const [name, def] of Object.entries(ILLUSTRATIONS)) {
  const scene = def.state ? stateScene(def.state) : M.composePuff(def.scene);
  write(
    `illustrations/puff-illustration-${name}.svg`,
    M.renderPuffSvg(scene, {
      size: 640,
      title: `Puff ${name} illustration`,
      backdrop: def.backdrop,
    }),
  );
}

// Icons
const iconBg = (fill) => `<rect x="8" y="16" width="184" height="184" rx="48" fill="${fill}"/>`;
write(
  'icons/puff-icon-app.svg',
  M.renderPuffSvg(M.composePuff({ expression: 'happy', shadow: false }), {
    size: 1024,
    title: 'Soliton',
    backdrop: iconBg(P.light),
    viewBox: '8 16 184 184',
  }),
);
write(
  'icons/puff-icon-mono.svg',
  M.renderPuffSvg(M.composePuff({ expression: 'happy', shadow: false, variant: 'mono' }), {
    size: 1024,
    title: 'Soliton',
    backdrop: iconBg(P.royal),
    viewBox: '8 16 184 184',
  }),
);
write(
  'icons/puff-icon-avatar.svg',
  M.renderPuffSvg(M.composePuff({ expression: 'neutral', shadow: false }), {
    size: 128,
    title: 'Puff',
    viewBox: '30 30 140 140',
  }),
);

// ---------------------------------------------------------------- design sheet
const inline = (rel) =>
  files
    .find((f) => f.rel === rel)
    .svg.replace(/ width="\d+" height="\d+"/, ' width="100%" height="100%"');
const cell = (rel, caption) =>
  `<figure><div class="art">${inline(rel)}</div><figcaption>${caption}</figcaption></figure>`;
const swatch = (name, hex, ink) =>
  `<div class="sw" style="background:${hex};color:${ink}"><b>${name}</b><span>${hex}</span></div>`;

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Puff — Soliton mascot design sheet</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{--l:${P.light};--p:${P.primary};--r:${P.royal};--n:${P.navy}}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--n);background:#F7F4FF}
header{background:var(--p);color:#fff;padding:48px 6vw;display:flex;gap:32px;align-items:center;flex-wrap:wrap;border-radius:0 0 40px 40px}
header h1{font-size:56px;line-height:1;margin:0;font-weight:800;letter-spacing:-.02em}header p{margin:8px 0 0;max-width:52ch;opacity:.92}
header .hero{width:220px;height:220px;background:var(--l);border-radius:48px}
main{padding:24px 6vw 64px;max-width:1280px;margin:auto}
h2{font-size:22px;margin:48px 0 12px}h2 small{font-weight:400;opacity:.7;font-size:14px;margin-left:8px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px}
.grid.big{grid-template-columns:repeat(auto-fill,minmax(220px,1fr))}
figure{margin:0;background:#fff;border-radius:24px;padding:12px;border:1px solid #E4DCFA}
.art{aspect-ratio:1}figcaption{text-align:center;font-size:13px;font-weight:600;margin-top:4px}
.grid-bg .art{background-image:linear-gradient(#ECE6FC 1px,transparent 1px),linear-gradient(90deg,#ECE6FC 1px,transparent 1px);background-size:16px 16px;border-radius:14px}
.palette{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:14px}.sw{border-radius:24px;height:150px;padding:16px;display:flex;flex-direction:column;justify-content:flex-end}.sw span{font-family:ui-monospace,monospace}
.rules{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}.rules div{background:#fff;border-radius:24px;padding:18px 20px;border:1px solid #E4DCFA}.rules h3{margin:0 0 6px;font-size:16px}
.small{display:flex;gap:18px;align-items:end;background:#fff;border-radius:24px;padding:18px;border:1px solid #E4DCFA}
</style></head><body>
<header><div class="hero">${inline('static/puff-main.svg')}</div><div><h1>PUFF</h1><p><b>The Soliton mascot.</b> A round, fluffy, curious companion with soft rounded ears, a lavender face patch, big glossy eyes and rosy cheeks. Friendly, calm and helpful — it tells people what is really happening, never more.</p></div></header>
<main>
<h2>Colour palette</h2>
<div class="palette">${swatch('Lavender', P.light, P.navy)}${swatch('Violet fur', P.primary, '#fff')}${swatch('Royal violet', P.royal, '#fff')}${swatch('Deep violet', P.navy, '#fff')}${swatch('Blush', P.blush, P.navy)}${swatch('Gold', P.gold, P.navy)}${swatch('Heart pink', P.pink, '#fff')}</div>
<h2>Turnaround <small>front · three-quarter · side · back</small></h2>
<div class="grid big grid-bg">${Object.keys(VIEWS)
  .map((v) => cell(`views/puff-view-${v}.svg`, v))
  .join('')}</div>
<h2>Poses</h2>
<div class="grid grid-bg">${M.PUFF_POSE_NAMES.map((p) => cell(`poses/puff-pose-${p}.svg`, p)).join('')}</div>
<h2>Expressions <small>${M.PUFF_EXPRESSION_NAMES.length} faces</small></h2>
<div class="grid">${M.PUFF_EXPRESSION_NAMES.map((e) => cell(`expressions/puff-expression-${e}.svg`, e)).join('')}</div>
<h2>States <small>what the app components render</small></h2>
<div class="grid">${M.PUFF_STATES.map((s) => cell(`static/puff-state-${s}.svg`, s)).join('')}</div>
<h2>Line art</h2>
<div class="grid">${['welcome', 'searching', 'celebrating', 'confused', 'sleeping', 'error'].map((s) => cell(`line/puff-line-${s}.svg`, s)).join('')}</div>
<h2>Illustrations</h2>
<div class="grid big">${Object.keys(ILLUSTRATIONS)
  .map((n) => cell(`illustrations/puff-illustration-${n}.svg`, n))
  .join('')}</div>
<h2>Icons &amp; small sizes</h2>
<div class="grid">${cell('icons/puff-icon-app.svg', 'app icon')}${cell('icons/puff-icon-mono.svg', 'mono icon')}${cell('icons/puff-icon-avatar.svg', 'avatar')}</div>
<div class="small" style="margin-top:14px">${[96, 64, 40, 24, 16].map((s) => `<div style="width:${s}px;height:${s}px">${inline('icons/puff-icon-avatar.svg')}</div>`).join('')}<span>Silhouette holds down to 16 px.</span></div>
<h2>Usage rules</h2>
<div class="rules">
<div><h3>Always</h3>Use the palette colours exactly; gold and pink only for sparkles, hearts and cheeks. Keep the deep-violet outline, the rounded ears, the white eyes with two highlights and the blush — they are what make Puff recognisable.</div>
<div><h3>Never</h3>Stretch, recolour, add other characters' features (cat ears, beaks, tails), outline in black, or put Puff on a busy photo.</div>
<div><h3>Truthful</h3>Puff only reacts to real events. No invented queue updates, no confirmation before the backend confirms, no payment announcements.</div>
<div><h3>Calm</h3>One Puff per screen. Non-essential messages are dismissible and rate-limited; essential ones (your turn, errors, offline) always show.</div>
<div><h3>Admin</h3>Small and quiet: empty states, loading and errors only. No large mascot on data screens.</div>
<div><h3>Motion</h3>Breathing, blinking, waving, bouncing — light transforms only, never blocking input. Reduced-motion users get the still frame.</div>
</div>
</main></body></html>`;
const docs = join(here, '..', '..', '..', 'docs', 'mascot');
mkdirSync(docs, { recursive: true });
writeFileSync(join(docs, 'puff-design-sheet.html'), html);
console.log(`wrote ${files.length} SVG assets + docs/mascot/puff-design-sheet.html`);
