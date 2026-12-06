import { useCallback, useEffect, useRef, type PointerEvent } from 'react';

export interface LongPressOptions {
  delayMs?: number;
  moveThresholdPx?: number;
}

export function useLongPress(
  onLongPress: (e: PointerEvent) => void,
  { delayMs = 400, moveThresholdPx = 10 }: LongPressOptions = {},
) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);

  const clear = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startRef.current = null;
  }, []);

  useEffect(() => clear, [clear]);

  const onPointerDown = useCallback(
    (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      startRef.current = { x: e.clientX, y: e.clientY };
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        onLongPress(e);
      }, delayMs);
    },
    [delayMs, onLongPress],
  );

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      if (!startRef.current || timerRef.current === null) return;
      const dx = Math.abs(e.clientX - startRef.current.x);
      const dy = Math.abs(e.clientY - startRef.current.y);
      if (dx > moveThresholdPx || dy > moveThresholdPx) {
        clear();
      }
    },
    [clear, moveThresholdPx],
  );

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: clear,
    onPointerCancel: clear,
  };
}
