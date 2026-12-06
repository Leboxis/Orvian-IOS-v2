import { type ReactNode, useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'motion/react';
import { IconX } from '@tabler/icons-react';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  maxHeightClass?: string;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxHeightClass = 'max-h-[85dvh]',
}: BottomSheetProps) {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 90 || info.velocity.y > 500) {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={title ?? 'Panneau'}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.08 : 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />
          <motion.div
            initial={reduced ? { opacity: 0 } : { y: '100%' }}
            animate={reduced ? { opacity: 1 } : { y: 0 }}
            exit={reduced ? { opacity: 0 } : { y: '100%' }}
            transition={
              reduced
                ? { duration: 0.1 }
                : { type: 'spring', stiffness: 420, damping: 36, mass: 0.9 }
            }
            drag={reduced ? false : 'y'}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.5 }}
            onDragEnd={handleDragEnd}
            className={`relative w-full max-w-lg rounded-t-[24px] bg-surface border-t border-x border-border-default shadow-[var(--shadow-popover)] flex flex-col ${maxHeightClass} gpu-layer`}
            style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
          >
            <div className="flex justify-center pt-2.5 pb-1 shrink-0" style={{ touchAction: 'pan-x' }}>
              <span className="w-10 h-1 rounded-full bg-border-strong/70" />
            </div>
            {(title || subtitle) && (
              <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-1 border-b border-border-subtle shrink-0">
                <div className="min-w-0">
                  {title && (
                    <h2 className="text-[16px] font-semibold text-ink truncate">{title}</h2>
                  )}
                  {subtitle && (
                    <p className="text-[12.5px] text-ink-secondary truncate mt-0.5">{subtitle}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fermer"
                  className="w-9 h-9 rounded-full bg-tray text-ink-secondary active:scale-95 flex items-center justify-center shrink-0"
                >
                  <IconX size={18} stroke={1.8} />
                </button>
              </div>
            )}
            <div className="scroll-native px-4 pt-3 flex-1 min-h-0">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
