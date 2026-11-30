/**
 * usePreventPageZoom
 *
 * Blocks pinch-to-zoom gestures. Modern browsers honor the viewport meta and
 * `touch-action` CSS, but iOS Safari still fires the non-standard `gesture*`
 * events for pinch, so those are cancelled here.
 */

import { useEffect } from "react";

export function usePreventPageZoom(enabled = true) {
  useEffect(() => {
    if (!enabled || typeof document === "undefined") return;

    const preventGesture = (event: Event) => event.preventDefault();

    document.addEventListener("gesturestart", preventGesture);
    document.addEventListener("gesturechange", preventGesture);
    document.addEventListener("gestureend", preventGesture);

    return () => {
      document.removeEventListener("gesturestart", preventGesture);
      document.removeEventListener("gesturechange", preventGesture);
      document.removeEventListener("gestureend", preventGesture);
    };
  }, [enabled]);
}
