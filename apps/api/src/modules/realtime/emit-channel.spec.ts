import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Guard: every realtime push must use REALTIME_EVENT_NAME. Appointments, reviews,
 * complaints and payments once emitted on 'event', which no client listens to, so those
 * updates silently never arrived.
 */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
  });
}

describe('realtime emit channel', () => {
  it('emits room broadcasts only on REALTIME_EVENT_NAME', () => {
    const offenders: string[] = [];
    let sites = 0;
    for (const file of sourceFiles(join(__dirname, '..'))) {
      const src = readFileSync(file, 'utf8');
      // `.to(room).emit(<first argument>` — the first argument must be the shared constant.
      for (const match of src.matchAll(/\.to\((?:[^()]|\([^()]*\))*\)\s*\.emit\(\s*([^,\s)]+)/g)) {
        sites += 1;
        if (match[1] !== 'REALTIME_EVENT_NAME') offenders.push(`${file}: ${match[1]}`);
      }
    }
    expect(sites).toBeGreaterThanOrEqual(7);
    expect(offenders).toEqual([]);
  });
});
