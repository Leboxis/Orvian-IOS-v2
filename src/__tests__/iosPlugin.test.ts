import { beforeEach, describe, expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { orvianIos } from '../lib/iosPlugin';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));

describe('orvianIos native plugin bridge', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
  });

  it('invokes play_native_video with url and title', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(undefined);
    await orvianIos.playNativeVideo('http://127.0.0.1:9999/media/7?nonce=abc', 'Clip.mp4');
    expect(invoke).toHaveBeenCalledWith('plugin:orvian-ios|play_native_video', {
      payload: { url: 'http://127.0.0.1:9999/media/7?nonce=abc', title: 'Clip.mp4' },
    });
  });

  it('invokes haptic with requested style', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(undefined);
    await orvianIos.haptic('medium');
    expect(invoke).toHaveBeenCalledWith('plugin:orvian-ios|haptic', {
      payload: { style: 'medium' },
    });
  });

  it('invokes pick_photos and returns exported paths', async () => {
    vi.mocked(invoke).mockResolvedValueOnce({ paths: ['/tmp/a.jpg', '/tmp/b.mov'] });
    const paths = await orvianIos.pickPhotos(true);
    expect(invoke).toHaveBeenCalledWith('plugin:orvian-ios|pick_photos', {
      payload: { multiple: true },
    });
    expect(paths).toEqual(['/tmp/a.jpg', '/tmp/b.mov']);
  });

  it('invokes share_files with paths array', async () => {
    vi.mocked(invoke).mockResolvedValueOnce(undefined);
    await orvianIos.shareFiles(['/tmp/doc.pdf']);
    expect(invoke).toHaveBeenCalledWith('plugin:orvian-ios|share_files', {
      payload: { paths: ['/tmp/doc.pdf'] },
    });
  });
});
