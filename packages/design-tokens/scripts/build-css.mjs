// Emits dist/tokens.css (mobile/shared palette) and dist/admin.css (admin console
// palette) from the compiled token CSS generators.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as css from '../dist/css.js';
import * as admin from '../dist/admin.js';

const generateTokensCss = css.generateTokensCss ?? css.default?.generateTokensCss;
const generateAdminCss = admin.generateAdminCss ?? admin.default?.generateAdminCss;

const here = dirname(fileURLToPath(import.meta.url));
const distDir = join(here, '..', 'dist');
mkdirSync(distDir, { recursive: true });
writeFileSync(join(distDir, 'tokens.css'), generateTokensCss(), 'utf8');
writeFileSync(join(distDir, 'admin.css'), generateAdminCss(), 'utf8');
console.log('Wrote dist/tokens.css and dist/admin.css');
