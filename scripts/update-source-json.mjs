#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_REPO = 'Leboxis/Orvian-IOS-v2';
const BUNDLE_ID = 'com.orvian.kdrive.ios';
const SOURCE_ID = 'com.orvian.kdrive.ios.source';
const MAX_VERSIONS = 20;

export function updateSourceJson(existing, release) {
  const repo = release.repo || DEFAULT_REPO;
  const iconURL = `https://raw.githubusercontent.com/${repo}/main/src-tauri/icons/icon.png`;

  const base =
    existing && typeof existing === 'object'
      ? structuredClone(existing)
      : {
          name: 'Orvian iOS',
          identifier: SOURCE_ID,
          subtitle: 'Client personnel Infomaniak kDrive 120Hz pour iPhone',
          sourceURL: `https://raw.githubusercontent.com/${repo}/main/source.json`,
          apps: [],
        };

  if (!Array.isArray(base.apps)) base.apps = [];

  let app = base.apps.find((a) => a.bundleIdentifier === BUNDLE_ID);
  if (!app) {
    app = {
      name: 'Orvian',
      bundleIdentifier: BUNDLE_ID,
      developerName: 'Leboxis',
      subtitle: 'Client kDrive 120Hz & lecteur natif',
      localizedDescription:
        'Client personnel Infomaniak kDrive en Rust + React (Tauri v2 iOS) avec fluidité 120Hz ProMotion, lecteur vidéo natif AVPlayer et ergonomie tactile iPhone.',
      iconURL,
      tintColor: '#0066FF',
      category: 'utilities',
      versions: [],
    };
    base.apps.unshift(app);
  } else {
    app.iconURL = iconURL;
    app.tintColor = app.tintColor || '#0066FF';
  }

  const entry = {
    version: String(release.version),
    buildVersion: String(release.buildVersion || release.version),
    date: String(release.date || new Date().toISOString()),
    localizedDescription: String(release.description || `Build ${release.version}`).trim(),
    downloadURL: String(release.downloadURL),
    size: Number(release.size) || 0,
    minOSVersion: String(release.minOSVersion || '16.0'),
  };

  const prevVersions = Array.isArray(app.versions) ? app.versions : [];
  const filtered = prevVersions.filter((v) => v.version !== entry.version);
  app.versions = [entry, ...filtered].slice(0, MAX_VERSIONS);
  app.version = entry.version;
  app.versionDate = entry.date;
  app.versionDescription = entry.localizedDescription;
  app.downloadURL = entry.downloadURL;
  app.size = entry.size;

  return base;
}

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCli) {
  const args = process.argv.slice(2);
  const getArg = (flag, fallback = '') => {
    const idx = args.indexOf(flag);
    return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
  };

  const sourcePath = path.resolve(getArg('--file', 'source.json'));
  const version = getArg('--version');
  const buildVersion = getArg('--build', version);
  const ipaPath = getArg('--ipa');
  const repo = getArg('--repo', DEFAULT_REPO);
  const description = getArg('--description', `Mise à jour Orvian iOS v${version}`);

  if (!version || !ipaPath) {
    console.error('Usage: update-source-json.mjs --version <ver> --ipa <path> [--repo owner/repo]');
    process.exit(1);
  }

  const size = fs.statSync(ipaPath).size;
  const ipaName = path.basename(ipaPath);
  const downloadURL = `https://github.com/${repo}/releases/download/v${version}/${ipaName}`;

  let existing = null;
  if (fs.existsSync(sourcePath)) {
    existing = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  }

  const updated = updateSourceJson(existing, {
    version,
    buildVersion,
    date: new Date().toISOString(),
    description,
    downloadURL,
    size,
    repo,
    minOSVersion: '16.0',
  });

  fs.writeFileSync(sourcePath, `${JSON.stringify(updated, null, 2)}\n`, 'utf8');
  console.log(`Updated ${sourcePath} with version ${version} (${size} bytes)`);
}
