import { invoke } from '@tauri-apps/api/core';

export type HapticStyle =
  | 'light'
  | 'medium'
  | 'heavy'
  | 'selection'
  | 'success'
  | 'warning'
  | 'error';

export const orvianIos = {
  async playNativeVideo(url: string, title?: string): Promise<void> {
    await invoke<void>('plugin:orvian-ios|play_native_video', {
      payload: { url, title },
    });
  },
  async haptic(style: HapticStyle): Promise<void> {
    try {
      await invoke<void>('plugin:orvian-ios|haptic', {
        payload: { style },
      });
    } catch {
      // No-op outside iOS runtime
    }
  },
  async pickPhotos(multiple = true): Promise<string[]> {
    const res = await invoke<{ paths: string[] }>('plugin:orvian-ios|pick_photos', {
      payload: { multiple },
    });
    return res?.paths ?? [];
  },
  async shareFiles(paths: string[]): Promise<void> {
    if (paths.length === 0) return;
    await invoke<void>('plugin:orvian-ios|share_files', {
      payload: { paths },
    });
  },
};
