#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

function findInfoPlists(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'build' || entry.name === '.build') continue;
      results.push(...findInfoPlists(full));
    } else if (entry.name === 'Info.plist') {
      results.push(full);
    }
  }
  return results;
}

const args = process.argv.slice(2);
const versionIdx = args.indexOf('--version');
const version = versionIdx >= 0 ? args[versionIdx + 1] : null;
const buildIdx = args.indexOf('--build');
const buildNumber = buildIdx >= 0 ? args[buildIdx + 1] : version;

const appleDir = path.resolve('src-tauri/gen/apple');
const plists = findInfoPlists(appleDir).filter((p) => !p.includes('Tests'));
if (plists.length === 0) {
  console.error(`No Info.plist found under ${appleDir}`);
  process.exit(1);
}

for (const plist of plists) {
  const pb = (cmd) => {
    try {
      execFileSync('/usr/libexec/PlistBuddy', ['-c', cmd, plist], { stdio: 'pipe' });
    } catch {
      return false;
    }
    return true;
  };
  const setOrAdd = (key, type, value) => {
    if (!pb(`Set :${key} ${value}`)) {
      pb(`Add :${key} ${type} ${value}`);
    }
  };

  // Unlock 120Hz ProMotion in WKWebView
  setOrAdd('CADisableMinimumFrameDurationOnPhone', 'bool', 'true');

  // Allow MediaProxy local loopback http://127.0.0.1:* for AVPlayer
  pb('Add :NSAppTransportSecurity dict');
  setOrAdd('NSAppTransportSecurity:NSAllowsLocalNetworking', 'bool', 'true');

  // Background audio playback for AVPlayer
  pb('Delete :UIBackgroundModes');
  pb('Add :UIBackgroundModes array');
  pb('Add :UIBackgroundModes:0 string audio');

  if (version) {
    setOrAdd('CFBundleShortVersionString', 'string', version);
  }
  if (buildNumber) {
    setOrAdd('CFBundleVersion', 'string', buildNumber);
  }

  console.log(`Patched ${plist}`);
}

// Disable Xcode code signing in generated project.pbxproj for unsigned SideStore/LiveContainer IPA builds
const pbxMatches = [];
for (const entry of fs.readdirSync(appleDir, { withFileTypes: true })) {
  if (entry.isDirectory() && entry.name.endsWith('.xcodeproj')) {
    const pbx = path.join(appleDir, entry.name, 'project.pbxproj');
    if (fs.existsSync(pbx)) pbxMatches.push(pbx);
  }
}
for (const pbx of pbxMatches) {
  let content = fs.readFileSync(pbx, 'utf8');
  if (!content.includes('CODE_SIGNING_ALLOWED = NO;')) {
    content = content.replace(
      /buildSettings = \{/g,
      'buildSettings = {\n\t\t\t\tCODE_SIGNING_ALLOWED = NO;\n\t\t\t\tCODE_SIGNING_REQUIRED = NO;\n\t\t\t\tCODE_SIGN_IDENTITY = "";',
    );
    fs.writeFileSync(pbx, content, 'utf8');
    console.log(`Disabled code signing in ${pbx}`);
  }
}
