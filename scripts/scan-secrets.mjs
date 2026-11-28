// Secret scan with Yelp detect-secrets (pip install detect-secrets).
//   node scripts/scan-secrets.mjs            -> scan tracked files against .secrets.baseline
//   node scripts/scan-secrets.mjs --history  -> scan every line added in the branch history
// Exits non-zero when a finding is not already recorded (and audited) in .secrets.baseline.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
const EXCLUDE = new Set(['package-lock.json', '.secrets.baseline']);

if (spawnSync('detect-secrets', ['--version'], { encoding: 'utf8' }).status !== 0) {
  console.error('detect-secrets is not installed. Run: pip install detect-secrets==1.5.0');
  process.exit(2);
}

if (process.argv.includes('--history')) {
  const dir = mkdtempSync(join(tmpdir(), 'signstudio-history-'));
  try {
    const commits = git('rev-list', 'HEAD').trim().split('\n').filter(Boolean);
    for (const commit of commits) {
      const added = git('show', '--format=', '--no-color', '-U0', commit, '--', '.', ':!package-lock.json', ':!.secrets.baseline')
        .split('\n').filter(line => line.startsWith('+') && !line.startsWith('+++')).join('\n');
      writeFileSync(join(dir, commit + '.txt'), added);
    }
    const out = execFileSync('detect-secrets', ['scan', '--all-files', dir], { encoding: 'utf8' });
    const results = JSON.parse(out).results;
    // Findings audited as false positives (is_secret: false) in .secrets.baseline are allowed.
    const findings = Object.entries(results).flatMap(([file, items]) => items.map(item => ({ file, item })));
    const baseline = JSON.parse(readFileSync('.secrets.baseline', 'utf8'));
    const known = new Set(Object.values(baseline.results).flat().filter(item => item.is_secret === false).map(item => item.hashed_secret));
    const unknown = findings.filter(({ item }) => !known.has(item.hashed_secret));
    console.log(`History scan: ${commits.length} commits, ${findings.length} finding(s), ${unknown.length} not in the known false-positive list.`);
    for (const { file, item } of unknown) console.log(`  commit ${file.split(/[\\/]/).pop().slice(0, 10)}: ${item.type}`);
    process.exit(unknown.length ? 1 : 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Tracked, staged and new (untracked, not ignored) files, so new files are scanned before their first commit.
const files = git('ls-files', '--cached', '--others', '--exclude-standard').split('\n').filter(file => file && !EXCLUDE.has(file));
const result = spawnSync('detect-secrets-hook', ['--baseline', '.secrets.baseline', ...files], { encoding: 'utf8' });
process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
if (result.status === 0) console.log(`Secret scan: ${files.length} files (tracked and new), no new findings beyond .secrets.baseline.`);
process.exit(result.status ?? 1);
