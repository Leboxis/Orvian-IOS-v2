import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QuickLookModal } from '../components/QuickLookModal';
import { orvianIos } from '../lib/iosPlugin';
import { api, type FileItem } from '../lib/tauri';
import { useDriveStore } from '../stores/driveStore';

vi.mock('../lib/iosPlugin', () => ({
  orvianIos: {
    haptic: vi.fn().mockResolvedValue(undefined),
    playNativeVideo: vi.fn().mockResolvedValue(undefined),
    pickPhotos: vi.fn().mockResolvedValue([]),
    shareFiles: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('../lib/tauri', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/tauri')>();
  return {
    ...actual,
    api: {
      ...actual.api,
      getQuicklookInfo: vi.fn(),
    },
  };
});

const videoItem: FileItem = {
  id: 77,
  name: 'Vacances.mp4',
  type: 'file',
  size: 12_000_000,
  has_thumbnail: true,
  mime_type: 'video/mp4',
  extension_type: 'video',
  is_favorite: false,
  categories: [],
};

const imageItem: FileItem = {
  id: 88,
  name: 'Photo.jpg',
  type: 'file',
  size: 2_000_000,
  has_thumbnail: true,
  mime_type: 'image/jpeg',
  extension_type: 'image',
  is_favorite: true,
  categories: [],
};

describe('QuickLookModal (iOS touch & native AVPlayer)', () => {
  beforeEach(() => {
    vi.mocked(orvianIos.playNativeVideo).mockClear();
    vi.mocked(api.getQuicklookInfo).mockReset();
    useDriveStore.setState({ quickLookId: null, quickLookAdHoc: null });
  });

  it('launches native AVPlayerViewController when opening a video item', async () => {
    vi.mocked(api.getQuicklookInfo).mockResolvedValueOnce({
      preview_url: 'http://127.0.0.1:4321/media/77?mode=preview&nonce=x',
      media_url: 'http://127.0.0.1:4321/media/77?mode=download&nonce=x',
      transcode_url: 'http://127.0.0.1:4321/media/77?mode=download&nonce=x',
    });
    useDriveStore.setState({ quickLookId: 77 });

    render(<QuickLookModal items={[videoItem]} onDownload={vi.fn()} />);

    await waitFor(() => {
      expect(orvianIos.playNativeVideo).toHaveBeenCalledWith(
        'http://127.0.0.1:4321/media/77?mode=download&nonce=x',
        'Vacances.mp4',
      );
    });
  });

  it('renders touch ImageViewer for image items', async () => {
    vi.mocked(api.getQuicklookInfo).mockResolvedValueOnce({
      preview_url: 'http://127.0.0.1:4321/media/88?mode=preview&nonce=x',
      media_url: 'http://127.0.0.1:4321/media/88?mode=download&nonce=x',
      transcode_url: 'http://127.0.0.1:4321/media/88?mode=download&nonce=x',
    });
    useDriveStore.setState({ quickLookId: 88 });

    render(<QuickLookModal items={[imageItem]} onDownload={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByAltText('Photo.jpg')).toBeInTheDocument();
    });
    expect(orvianIos.playNativeVideo).not.toHaveBeenCalled();
  });
});
