import '@testing-library/jest-dom/vitest';

if (typeof window !== 'undefined' && typeof window.PointerEvent === 'undefined') {
  // jsdom lacks PointerEvent; inherit from MouseEvent so clientX/clientY propagate in tests.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (window as any).PointerEvent = MouseEvent;
}
