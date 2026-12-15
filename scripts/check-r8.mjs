import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function checkCommand(cmd, args) {
  try {
    const out = execFileSync(cmd, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    return { ok: true, output: out.split('\n')[0] ?? 'available' };
  } catch {
    return { ok: false, output: 'not installed in current host' };
  }
}

const checks = [
  { name: 'Node.js', result: checkCommand('node', ['-v']), requiredInPreview: true },
  { name: 'npm', result: checkCommand('npm', ['-v']), requiredInPreview: true },
  {
    name: 'Playwright CLI',
    result: checkCommand('playwright-cli', ['--version']),
    requiredInPreview: true,
  },
  {
    name: 'pnpm (local package manager)',
    result: checkCommand('pnpm', ['-v']),
    requiredInPreview: false,
  },
  {
    name: 'PostgreSQL client (psql)',
    result: checkCommand('psql', ['--version']),
    requiredInPreview: false,
  },
  {
    name: 'Tesseract OCR',
    result: checkCommand('tesseract', ['--version']),
    requiredInPreview: false,
  },
  {
    name: 'MinIO client / server',
    result: checkCommand('mc', ['--version']),
    requiredInPreview: false,
  },
];

const goldenFiles = [
  'tests/fixtures/golden/catalog-sample.xlsx',
  'tests/fixtures/golden/catalog-sample.pdf',
  'tests/fixtures/golden/catalog-sample.docx',
  'tests/fixtures/golden/catalog-scanned.pdf',
];

const missingGolden = goldenFiles.filter((f) => !fs.existsSync(path.join(process.cwd(), f)));

console.log('=== Wafar R8 Readiness Report ===');
let previewFailed = false;
for (const item of checks) {
  const status = item.result.ok ? 'PASS' : item.requiredInPreview ? 'FAIL' : 'LOCAL_REQUIRED';
  console.log(`[${status}] ${item.name}: ${item.result.output}`);
  if (!item.result.ok && item.requiredInPreview) previewFailed = true;
}

if (missingGolden.length > 0) {
  console.log(`[FAIL] Golden fixtures missing: ${missingGolden.join(', ')}`);
  previewFailed = true;
} else {
  console.log(`[PASS] Golden fixtures present (${goldenFiles.length}/4)`);
}

if (previewFailed) {
  process.exit(1);
}
