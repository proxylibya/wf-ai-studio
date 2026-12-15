import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function readText(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

function extractRoutesFromPages(pagesMd) {
  const routes = new Set();
  const matches = pagesMd.matchAll(/`(\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?)`/g);
  for (const m of matches) {
    const val = m[1];
    if (val && !val.startsWith('/search?')) {
      routes.add(val);
    }
  }
  const has404 = /\|\s*8\s*\|\s*خطأ\s*\|\s*404\s*\|/.test(pagesMd);
  return { routes: [...routes].sort(), has404 };
}

function extractRoutesFromGlossary(glossaryMd) {
  const section = glossaryMd.split('## المسارات (Routes)')[1] ?? '';
  const routes = new Set();
  const matches = section.matchAll(/`(\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?)`/g);
  for (const m of matches) {
    if (m[1]) routes.add(m[1]);
  }
  const has404 = section.includes('404');
  return { routes: [...routes].sort(), has404 };
}

function extractEntitiesFromSpec(entitiesMd) {
  const matches = [...entitiesMd.matchAll(/^##\s+([A-Za-z0-9]+)\s*\(([a-z]+)\)/gm)];
  return matches.map((m) => ({ name: m[1], owner: m[2] }));
}

function extractEntitiesFromGlossary(glossaryMd) {
  const block = (glossaryMd.split('## الكيانات')[1] ?? '').split('## الحالات')[0] ?? '';
  const rows = [];
  for (const line of block.split('\n')) {
    const m = /^\|\s*`([A-Za-z0-9]+)`\s*\|\s*([a-z]+)\s*\|/.exec(line.trim());
    if (m && m[1] && m[2]) {
      rows.push({ name: m[1], owner: m[2] });
    }
  }
  return rows;
}

function extractFlows(flowsMd) {
  const matches = [...flowsMd.matchAll(/^##\s+(F\d{2})\s+—/gm)];
  return matches.map((m) => m[1]);
}

function extractModules(modulesMd) {
  const coreSection =
    (modulesMd.split('## الوحدات الثماني')[1] ?? '').split('## خريطة الملكية')[0] ?? '';
  const core = [];
  for (const line of coreSection.split('\n')) {
    const m = /^\|\s*`([a-z]+)`\s*\|/.exec(line.trim());
    if (m && m[1]) core.push(m[1]);
  }
  const hasExtract = coreSection.includes('`extract`');
  const hasSearch = coreSection.includes('`search`');
  return { core, hasExtract, hasSearch };
}

export function validateSpecsConsistency(rootDir = process.cwd()) {
  const specsDir = path.join(rootDir, 'data-wafar-clone', 'specs');
  const errors = [];

  const requiredFiles = [
    '00-README.md',
    '01-rules.md',
    '02-glossary.md',
    '03-entities.md',
    '04-modules.md',
    '05-pages.md',
    '06-flows.md',
    '07-acceptance.md',
    '08-decisions.md',
    '12-feature-map.md',
  ];

  for (const file of requiredFiles) {
    if (!fs.existsSync(path.join(specsDir, file))) {
      errors.push(`Missing spec file: ${file}`);
    }
  }
  if (errors.length > 0) return { ok: false, errors };

  const glossaryMd = readText(path.join(specsDir, '02-glossary.md'));
  const entitiesMd = readText(path.join(specsDir, '03-entities.md'));
  const modulesMd = readText(path.join(specsDir, '04-modules.md'));
  const pagesMd = readText(path.join(specsDir, '05-pages.md'));
  const flowsMd = readText(path.join(specsDir, '06-flows.md'));
  const rulesMd = readText(path.join(specsDir, '01-rules.md'));

  // 1. Routes == Pages (23 named routes + 404 = 24 pages)
  const pageRoutes = extractRoutesFromPages(pagesMd);
  const glossaryRoutes = extractRoutesFromGlossary(glossaryMd);
  if (JSON.stringify(pageRoutes.routes) !== JSON.stringify(glossaryRoutes.routes)) {
    errors.push(
      `Route mismatch between 05-pages.md (${pageRoutes.routes.length}) and 02-glossary.md (${glossaryRoutes.routes.length})`,
    );
  }
  if (!pageRoutes.has404 || !glossaryRoutes.has404 || pageRoutes.routes.length !== 23) {
    errors.push(
      `Expected 23 named routes + 404 (24 pages), found ${pageRoutes.routes.length} routes, 404=${pageRoutes.has404}`,
    );
  }

  // 2. Entities (13 entities & exact owners)
  const specEntities = extractEntitiesFromSpec(entitiesMd).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const glossaryEntities = extractEntitiesFromGlossary(glossaryMd).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  if (specEntities.length !== 13) {
    errors.push(`Expected 13 entities in 03-entities.md, found ${specEntities.length}`);
  }
  if (JSON.stringify(specEntities) !== JSON.stringify(glossaryEntities)) {
    errors.push('Entity list or owner mismatch between 03-entities.md and 02-glossary.md');
  }

  // 3. Modules (8 core + 2 supporting)
  const mods = extractModules(modulesMd);
  const expectedCore = [
    'auth',
    'users',
    'catalogs',
    'parts',
    'suppliers',
    'bookmarks',
    'support',
    'admin',
  ];
  if (
    JSON.stringify(mods.core) !== JSON.stringify(expectedCore) ||
    !mods.hasExtract ||
    !mods.hasSearch
  ) {
    errors.push(`Module map mismatch in 04-modules.md: ${JSON.stringify(mods)}`);
  }

  // 4. Service owners in 02-glossary.md
  const validOwners = new Set([...expectedCore, 'extract', 'search', 'shared']);
  const svcBlock =
    (glossaryMd.split('## الخدمات المسماة')[1] ?? '').split('## مكوّنات الواجهة')[0] ?? '';
  for (const line of svcBlock.split('\n')) {
    const m = /^\|\s*`[^|]+`\s*\|\s*([a-z]+)(?:\s*\([^)]+\))?\s*\|/.exec(line.trim());
    if (m && m[1] && !validOwners.has(m[1])) {
      errors.push(`Invalid service owner "${m[1]}" in 02-glossary.md`);
    }
  }

  // 5. Flows (12 active flows, F08/F09 absent, R3 no arrows in F05)
  const flows = extractFlows(flowsMd);
  const expectedFlows = [
    'F01',
    'F02',
    'F03',
    'F04',
    'F05',
    'F06',
    'F07',
    'F10',
    'F11',
    'F12',
    'F13',
    'F14',
  ];
  if (JSON.stringify(flows) !== JSON.stringify(expectedFlows)) {
    errors.push(`Flows mismatch in 06-flows.md: found ${flows.join(',')}`);
  }
  const f05Block = (flowsMd.split('## F05')[1] ?? '').split('## F06')[0] ?? '';
  if (f05Block.includes('←') || !f05Block.includes('1.') || !f05Block.includes('9.')) {
    errors.push('R3 violation: F05 must use numbered steps 1-9 without arrows');
  }

  // 6. Constants consistency (02-glossary LIMITS + 01-rules + 06-flows pagination)
  const requiredLimitTokens = [
    'MAX_FILE_BYTES=104857600',
    'MONTHLY_UPLOADS=50',
    'ACTIVE_CATALOGS=300',
    'CART_MAX=99',
    'RETENTION_DAYS=90',
    'LOCK_MINUTES=15',
    'LOCK_MAX_ATTEMPTS=5',
  ];
  for (const token of requiredLimitTokens) {
    if (!glossaryMd.includes(token)) {
      errors.push(`Missing LIMITS token "${token}" in 02-glossary.md`);
    }
  }
  if (!rulesMd.includes('LIMITS') || !rulesMd.includes('100MB') || !flowsMd.includes('20/50/100')) {
    errors.push('01-rules.md missing LIMITS/100MB or 06-flows.md missing 20/50/100 pagination');
  }

  // 7. Glossary coverage for shared S00 primitives
  const requiredGlossaryTokens = [
    'ApiErrorCode',
    'ApiResponse',
    'env',
    'createApiError',
    'logger',
    'PROGRESS.md',
  ];
  for (const tok of requiredGlossaryTokens) {
    if (!glossaryMd.includes(tok)) {
      errors.push(`Missing registered token "${tok}" in 02-glossary.md`);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    summary: {
      routes: pageRoutes.routes.length + (pageRoutes.has404 ? 1 : 0),
      entities: specEntities.length,
      coreModules: mods.core.length,
      activeFlows: flows.length,
    },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const result = validateSpecsConsistency(process.cwd());
  if (!result.ok) {
    console.error('R5 Spec Consistency Check FAILED:');
    for (const err of result.errors) console.error(`  - ${err}`);
    process.exit(1);
  }
  console.log('R5 Spec Consistency Check PASSED:', JSON.stringify(result.summary));
}
