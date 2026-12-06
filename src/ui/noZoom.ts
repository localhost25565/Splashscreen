// Stop the browser from zooming the game on phones.
// iOS ignores `user-scalable=no`, so we also need `touch-action` in CSS plus these guards.
export function preventZoom() {
  const stop = (e: Event) => e.preventDefault();
  // Safari pinch gestures
  for (const t of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(t, stop, { passive: false });
  // pinch on browsers without gesture events
  document.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length > 1 || (e as TouchEvent & { scale?: number }).scale !== undefined && (e as TouchEvent & { scale: number }).scale !== 1) e.preventDefault();
    },
    { passive: false },
  );
  // double-tap: swallow the second quick tap unless it lands on a control
  // (buttons already have `touch-action: manipulation`, and need every click to count)
  let lastTap = 0;
  document.addEventListener(
    "touchend",
    (e) => {
      const now = e.timeStamp;
      const target = e.target as Element | null;
      const control = target?.closest?.("button, input, select, textarea, a, label");
      if (!control && now - lastTap < 350) e.preventDefault();
      lastTap = now;
    },
    { passive: false },
  );
  document.addEventListener("dblclick", stop, { passive: false });
}
