import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { useLongPress } from '../hooks/useLongPress';

function LongPressBox({ onTrigger }: { onTrigger: () => void }) {
  const bind = useLongPress(() => onTrigger(), { delayMs: 400, moveThresholdPx: 10 });
  return <button data-testid="box" {...bind}>Item</button>;
}

describe('useLongPress', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('triggers after 400ms stationary hold', () => {
    const onTrigger = vi.fn();
    const { getByTestId } = render(<LongPressBox onTrigger={onTrigger} />);
    const el = getByTestId('box');

    fireEvent.pointerDown(el, { clientX: 50, clientY: 50, pointerId: 1 });
    vi.advanceTimersByTime(399);
    expect(onTrigger).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onTrigger).toHaveBeenCalledTimes(1);
  });

  it('cancels when pointer moves more than 10px (scroll gesture)', () => {
    const onTrigger = vi.fn();
    const { getByTestId } = render(<LongPressBox onTrigger={onTrigger} />);
    const el = getByTestId('box');

    fireEvent.pointerDown(el, { clientX: 50, clientY: 50, pointerId: 1 });
    vi.advanceTimersByTime(150);
    fireEvent.pointerMove(el, { clientX: 50, clientY: 68, pointerId: 1 });
    vi.advanceTimersByTime(400);

    expect(onTrigger).not.toHaveBeenCalled();
  });
});
