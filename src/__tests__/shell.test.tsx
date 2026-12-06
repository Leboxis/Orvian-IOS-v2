import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MobileTabBar } from '../components/MobileTabBar';
import { orvianIos } from '../lib/iosPlugin';

vi.mock('../lib/iosPlugin', () => ({
  orvianIos: {
    haptic: vi.fn().mockResolvedValue(undefined),
    playNativeVideo: vi.fn().mockResolvedValue(undefined),
    pickPhotos: vi.fn().mockResolvedValue([]),
    shareFiles: vi.fn().mockResolvedValue(undefined),
  },
}));

describe('MobileTabBar', () => {
  beforeEach(() => {
    vi.mocked(orvianIos.haptic).mockClear();
  });

  it('renders 5 iPhone tabs and triggers selection haptic on switch', () => {
    const onSelect = vi.fn();
    render(<MobileTabBar activeTab="drive" trashCount={3} onSelectTab={onSelect} />);

    expect(screen.getAllByRole('tab')).toHaveLength(5);
    expect(screen.getByText('3')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Favoris/i }));
    expect(onSelect).toHaveBeenCalledWith('favorites');
    expect(orvianIos.haptic).toHaveBeenCalledWith('selection');
  });
});
