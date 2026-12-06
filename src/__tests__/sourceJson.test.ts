import { describe, expect, it } from 'vitest';
// @ts-expect-error ESM script module
import { updateSourceJson } from '../../scripts/update-source-json.mjs';

describe('updateSourceJson (SideStore / LiveContainer source)', () => {
  it('prepends new version and preserves SideStore v2 schema', () => {
    const base = {
      name: 'Orvian iOS',
      identifier: 'com.orvian.kdrive.ios.source',
      apps: [
        {
          name: 'Orvian',
          bundleIdentifier: 'com.orvian.kdrive.ios',
          developerName: 'Leboxis',
          localizedDescription: 'Client personnel Infomaniak kDrive 120Hz pour iPhone.',
          iconURL: 'https://raw.githubusercontent.com/Leboxis/Orvian-iOS/main/src-tauri/icons/icon.png',
          tintColor: '#0066FF',
          versions: [
            {
              version: '0.1.1',
              date: '2026-12-06T18:00:00Z',
              localizedDescription: 'Initial build',
              downloadURL: 'https://github.com/Leboxis/Orvian-iOS/releases/download/v0.1.1/Orvian-iOS-0.1.1.ipa',
              size: 12000000,
              minOSVersion: '16.0',
            },
          ],
        },
      ],
    };

    const next = updateSourceJson(base, {
      version: '0.1.2',
      date: '2026-12-06T20:00:00Z',
      description: 'feat: native AVPlayer + haptics',
      downloadURL: 'https://github.com/Leboxis/Orvian-iOS/releases/download/v0.1.2/Orvian-iOS-0.1.2.ipa',
      size: 13500000,
    });

    expect(next.apps[0].bundleIdentifier).toBe('com.orvian.kdrive.ios');
    expect(next.apps[0].versions).toHaveLength(2);
    expect(next.apps[0].versions[0].version).toBe('0.1.2');
    expect(next.apps[0].versions[0].minOSVersion).toBe('16.0');
    expect(next.apps[0].versions[0].size).toBe(13500000);
  });

  it('deduplicates matching version and serializes arbitrary commit messages safely', () => {
    const next = updateSourceJson(null, {
      version: '0.1.5',
      date: '2026-12-06T21:00:00Z',
      description: 'fix: quote "test"\nsecond line',
      downloadURL: 'https://github.com/Leboxis/Orvian-iOS/releases/download/v0.1.5/Orvian-iOS-0.1.5.ipa',
      size: 9000000,
    });
    const again = updateSourceJson(next, {
      version: '0.1.5',
      date: '2026-12-06T21:05:00Z',
      description: 'rebuild',
      downloadURL: 'https://github.com/Leboxis/Orvian-iOS/releases/download/v0.1.5/Orvian-iOS-0.1.5.ipa',
      size: 9100000,
    });

    const parsed = JSON.parse(JSON.stringify(again));
    expect(parsed.apps[0].versions).toHaveLength(1);
    expect(parsed.apps[0].versions[0].size).toBe(9100000);
    expect(parsed.apps[0].versions[0].localizedDescription).toBe('rebuild');
  });
});
