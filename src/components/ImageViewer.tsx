import { useCallback, useRef, useState, type TouchEvent } from 'react';
import {
  IconChevronLeft,
  IconChevronRight,
  IconShare,
  IconStar,
  IconStarFilled,
  IconX,
} from '@tabler/icons-react';
import { orvianIos } from '../lib/iosPlugin';

interface ImageViewerProps {
  src: string;
  title: string;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onClose: () => void;
  onDownload?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
}

export function ImageViewer({
  src,
  title,
  isFavorite = false,
  onToggleFavorite,
  onClose,
  onDownload,
  onPrev,
  onNext,
  hasPrev = false,
  hasNext = false,
}: ImageViewerProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [chromeVisible, setChromeVisible] = useState(true);
  const lastTapRef = useRef(0);
  const pinchStartDist = useRef<number | null>(null);
  const pinchStartScale = useRef(1);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const resetZoom = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  const handleTouchStart = (e: TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDist.current = Math.hypot(dx, dy);
      pinchStartScale.current = scale;
      touchStart.current = null;
    } else if (e.touches.length === 1) {
      pinchStartDist.current = null;
      touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (e.touches.length === 2 && pinchStartDist.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const next = Math.min(4, Math.max(1, (dist / pinchStartDist.current) * pinchStartScale.current));
      setScale(next);
      if (next <= 1.02) setOffset({ x: 0, y: 0 });
    } else if (e.touches.length === 1 && touchStart.current && scale > 1.05) {
      const dx = e.touches[0].clientX - touchStart.current.x;
      const dy = e.touches[0].clientY - touchStart.current.y;
      touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      setOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
    }
  };

  const handleTouchEnd = (e: TouchEvent) => {
    if (e.touches.length === 0 && touchStart.current && scale <= 1.05) {
      const changed = e.changedTouches[0];
      if (changed) {
        const dx = changed.clientX - touchStart.current.x;
        const dy = changed.clientY - touchStart.current.y;
        if (Math.abs(dy) > 90 && Math.abs(dy) > Math.abs(dx) && dy > 0) {
          onClose();
          touchStart.current = null;
          return;
        }
        if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy)) {
          if (dx < 0 && hasNext && onNext) {
            void orvianIos.haptic('light');
            resetZoom();
            onNext();
          } else if (dx > 0 && hasPrev && onPrev) {
            void orvianIos.haptic('light');
            resetZoom();
            onPrev();
          }
          touchStart.current = null;
          return;
        }
      }
    }
    pinchStartDist.current = null;
    touchStart.current = null;
  };

  const handleTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      lastTapRef.current = 0;
      if (scale > 1.05) {
        resetZoom();
      } else {
        setScale(2.4);
      }
    } else {
      lastTapRef.current = now;
      setChromeVisible((v) => !v);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black flex flex-col select-none"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {chromeVisible && (
        <div
          className="absolute top-0 inset-x-0 z-20 px-3 pb-3 bg-gradient-to-b from-black/75 to-transparent flex items-center justify-between gap-2"
          style={{ paddingTop: 'calc(10px + env(safe-area-inset-top, 0px))' }}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-11 h-11 rounded-full bg-white/12 text-white flex items-center justify-center active:scale-95"
          >
            <IconX size={21} stroke={2} />
          </button>
          <span className="text-[14.5px] font-medium text-white truncate flex-1 text-center">
            {title}
          </span>
          <div className="flex items-center gap-1.5">
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => {
                  void orvianIos.haptic('light');
                  onToggleFavorite();
                }}
                aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                className="w-11 h-11 rounded-full bg-white/12 text-white flex items-center justify-center active:scale-95"
              >
                {isFavorite ? (
                  <IconStarFilled size={20} className="text-amber-400" />
                ) : (
                  <IconStar size={20} stroke={1.85} />
                )}
              </button>
            )}
            {onDownload && (
              <button
                type="button"
                onClick={() => {
                  void orvianIos.haptic('light');
                  onDownload();
                }}
                aria-label="Partager ou enregistrer"
                className="w-11 h-11 rounded-full bg-white/12 text-white flex items-center justify-center active:scale-95"
              >
                <IconShare size={20} stroke={1.85} />
              </button>
            )}
          </div>
        </div>
      )}

      <div
        className="flex-1 flex items-center justify-center overflow-hidden"
        style={{ touchAction: 'none' }}
        onClick={handleTap}
      >
        <img
          src={src}
          alt={title}
          draggable={false}
          className="max-w-full max-h-full object-contain gpu-layer transition-transform duration-100"
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
          }}
        />
      </div>

      {chromeVisible && (hasPrev || hasNext) && (
        <div
          className="absolute bottom-0 inset-x-0 z-20 px-4 pt-3 bg-gradient-to-t from-black/75 to-transparent flex items-center justify-between"
          style={{ paddingBottom: 'calc(14px + env(safe-area-inset-bottom, 0px))' }}
        >
          <button
            type="button"
            disabled={!hasPrev}
            onClick={() => {
              resetZoom();
              onPrev?.();
            }}
            aria-label="Image précédente"
            className="w-11 h-11 rounded-full bg-white/12 text-white disabled:opacity-30 flex items-center justify-center active:scale-95"
          >
            <IconChevronLeft size={22} />
          </button>
          <button
            type="button"
            disabled={!hasNext}
            onClick={() => {
              resetZoom();
              onNext?.();
            }}
            aria-label="Image suivante"
            className="w-11 h-11 rounded-full bg-white/12 text-white disabled:opacity-30 flex items-center justify-center active:scale-95"
          >
            <IconChevronRight size={22} />
          </button>
        </div>
      )}
    </div>
  );
}
