// Runs every suite at 390px and 360px, one after another, and stops with a non-zero exit code if any fails.
// Usage: node tools/e2e/run-all.mjs [suite names...]     (suites: regress cards milkyway events net weather satellites bortle)
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const all = ['regress', 'cards', 'milkyway', 'events', 'net', 'weather', 'satellites', 'bortle'];
const names = process.argv.slice(2).length ? process.argv.slice(2) : all;
let failed = 0;
for (const width of [390, 360]) {
  for (const name of names) {
    const r = spawnSync(process.execPath, [fileURLToPath(new URL(`./${name}.mjs`, import.meta.url))], { env: { ...process.env, W: String(width) }, encoding: 'utf8' });
    const lines = r.stdout.split('\n');
    const bad = lines.filter((l) => /^(FAIL|ERROR|EXCEPTION)/.test(l));
    const passes = lines.filter((l) => l.startsWith('PASS')).length;
    const ok = r.status === 0 && !bad.length && passes > 0;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} @${width}px  ${passes} checks passed${bad.length ? `, ${bad.length} problems` : ''}`);
    for (const l of bad) console.log('     ' + l.slice(0, 300));
    if (!ok) { failed++; if (r.stderr) console.log(r.stderr.slice(0, 600)); }
  }
}
console.log(failed ? `${failed} suite run(s) failed` : 'all suites passed');
process.exitCode = failed ? 1 : 0;
