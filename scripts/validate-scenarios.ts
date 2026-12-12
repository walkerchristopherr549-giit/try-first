import fs from 'node:fs';
import path from 'node:path';
import { SCENARIO_LIST } from '../src/engine/scenarios';
import { validateScenarios } from '../src/engine/validator';
import { collectExtensionEntries, createZipArchive } from '../src/utils/zip';

const issues = validateScenarios(SCENARIO_LIST);
if (issues.length > 0) {
  console.error('Scenario validation failed:');
  for (const issue of issues) {
    console.error(` - [${issue.scenarioId}] ${issue.message}`);
  }
  process.exit(1);
}

const packDir = path.resolve(process.cwd(), 'public/packs/v1.0.0');
fs.mkdirSync(packDir, { recursive: true });

const scenariosJson = JSON.stringify(
  {
    version: '1.0.0',
    generatedAt: '2026-12-05T00:00:00.000Z',
    scenarios: SCENARIO_LIST,
  },
  null,
  2
);
fs.writeFileSync(path.join(packDir, 'scenarios.json'), scenariosJson);

const manifestJson = JSON.stringify(
  {
    version: '1.0.0',
    name: 'TryFirst V1 Complete Six-Case Practice Pack',
    caseIds: SCENARIO_LIST.map((s) => s.id),
    assets: [
      '/',
      '/index.html',
      '/packs/v1.0.0/manifest.json',
      '/packs/v1.0.0/scenarios.json',
      '/icon.svg',
      '/pwa-192x192.png',
      '/pwa-512x512.png',
      '/apple-touch-icon.png',
      '/tryfirst-link-guard-extension.zip',
    ],
  },
  null,
  2
);
fs.writeFileSync(path.join(packDir, 'manifest.json'), manifestJson);

const extDir = path.resolve(process.cwd(), 'extension');
if (fs.existsSync(extDir)) {
  const zipEntries = collectExtensionEntries(extDir, 'tryfirst-link-guard');
  const zipBuffer = createZipArchive(zipEntries);
  fs.writeFileSync(
    path.resolve(process.cwd(), 'public/tryfirst-link-guard-extension.zip'),
    zipBuffer
  );
}

console.log(`Validated ${SCENARIO_LIST.length} scenarios and generated offline pack v1.0.0.`);
