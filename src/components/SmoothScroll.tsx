import { useEffect, type ReactNode, type RefObject } from 'react';

interface SmoothScrollProps {
  children: ReactNode;
  className?: string;
  scrollRef?: RefObject<HTMLDivElement | null>;
  scrollKey?: string;
  onScroll?: () => void;
}

/**
 * Native 120Hz iOS momentum scroll container (replaces Lenis on iOS).
 */
export function SmoothScroll({
  children,
  className = '',
  scrollRef,
  scrollKey,
  onScroll,
}: SmoothScrollProps) {
  useEffect(() => {
    if (scrollKey !== undefined && scrollRef?.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [scrollKey, scrollRef]);

  return (
    <div
      ref={scrollRef}
      onScroll={onScroll}
      className={`scroll-native flex-1 min-h-0 ${className}`}
    >
      {children}
    </div>
  );
}
