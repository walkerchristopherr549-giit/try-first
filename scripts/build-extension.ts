import fs from 'node:fs';
import path from 'node:path';
import { collectExtensionEntries, createZipArchive } from '../src/utils/zip';

const root = process.cwd();
const sourceDir = path.join(root, 'extension');
const buildDir = path.join(root, 'build');
const chromeDir = path.join(buildDir, 'extension-chrome');
const firefoxDir = path.join(buildDir, 'extension-firefox');

function copyExtension(target: string) {
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });
  fs.cpSync(sourceDir, target, { recursive: true });
}

function writeManifest(dir: string, manifest: Record<string, unknown>) {
  fs.writeFileSync(path.join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}

function buildZip(dir: string, filename: string) {
  const entries = collectExtensionEntries(dir, path.basename(dir));
  const archive = createZipArchive(entries);
  const zipPath = path.join(buildDir, filename);
  fs.writeFileSync(zipPath, archive);
  return { zipPath, entries: entries.length, bytes: archive.length };
}

fs.mkdirSync(buildDir, { recursive: true });
copyExtension(chromeDir);
copyExtension(firefoxDir);

const chromeManifest = JSON.parse(
  fs.readFileSync(path.join(sourceDir, 'manifest.json'), 'utf8')
) as Record<string, unknown>;

// Firefox MV3 uses a background event page rather than a Chrome service
// worker. guard-core, config and rules are declared before background.js so
// the same source file runs without importScripts.
const firefoxManifest: Record<string, unknown> = {
  ...chromeManifest,
  background: {
    scripts: ['config.js', 'guard-core.js', 'rules.js', 'background.js'],
  },
};
writeManifest(firefoxDir, firefoxManifest);

const chromeZip = buildZip(chromeDir, 'tryfirst-link-guard-chrome.zip');
const firefoxZip = buildZip(firefoxDir, 'tryfirst-link-guard-firefox.zip');

console.log(`Chrome build:  ${path.relative(root, chromeDir)}`);
console.log(`Firefox build: ${path.relative(root, firefoxDir)}`);
console.log(`Chrome ZIP:    ${path.relative(root, chromeZip.zipPath)} (${chromeZip.bytes} bytes)`);
console.log(`Firefox ZIP:   ${path.relative(root, firefoxZip.zipPath)} (${firefoxZip.bytes} bytes)`);
console.log('');
console.log('Desktop Chrome/Edge: load build/extension-chrome as an unpacked extension.');
console.log(
  'Firefox desktop testing: open about:debugging > This Firefox > Load Temporary Add-on and choose build/extension-firefox/manifest.json.'
);
console.log(
  'Firefox Android: packaging is produced, but installation and physical-device behavior remain untested in this environment.'
);
