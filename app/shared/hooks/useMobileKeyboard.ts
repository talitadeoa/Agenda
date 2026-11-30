/**
 * useMobileKeyboard
 *
 * Utilities for handling the mobile virtual keyboard:
 *  - scrolls the focused editable element into the visible area
 *  - uses the Visual Viewport API as fallback for browsers that don't
 *    fully support `interactive-widget=resizes-content`
 */

import { useEffect } from "react";

function isEditableElement(el: HTMLElement | null): el is HTMLElement {
  return Boolean(
    el &&
      (el.isContentEditable ||
        el.tagName === "INPUT" ||
        el.tagName === "TEXTAREA"),
  );
}

function shouldScrollIntoViewport(el: HTMLElement, vv?: VisualViewport | null) {
  const rect = el.getBoundingClientRect();
  const topInset = (vv?.offsetTop ?? 0) + 14;
  const bottomInset = (vv?.offsetTop ?? 0) + (vv?.height ?? window.innerHeight) - 18;
  return rect.top < topInset || rect.bottom > bottomInset;
}

function scrollElementIntoViewIfNeeded(el: HTMLElement, behavior: ScrollBehavior = "auto") {
  if (!shouldScrollIntoViewport(el, window.visualViewport)) return;
  el.scrollIntoView({ behavior, block: "nearest", inline: "nearest" });
}

/**
 * Scrolls a contentEditable / input element into the visible area when
 * the virtual keyboard opens on mobile.  Call from `onFocus` handlers.
 *
 * Returns a timer id so the caller can cancel if needed.
 */
export function scrollInputIntoView(el: HTMLElement | null): ReturnType<typeof setTimeout> | undefined {
  if (!isEditableElement(el)) return undefined;
  // Wait for the keyboard opening animation to settle (~300 ms on iOS)
  return setTimeout(() => {
    try {
      // Keep keyboard interactions stable: avoid repeated smooth scrolling loops.
      scrollElementIntoViewIfNeeded(el, "auto");
    } catch {
      // Fallback if scrollIntoView fails.
      el.focus({ preventScroll: true });
    }
  }, 320);
}

/**
 * Hook that listens for Visual Viewport resize events (fired when the
 * virtual keyboard opens/closes) and scrolls the currently focused
 * editable element into view.
 *
 * Works as a safety-net together with the viewport meta tag
 * `interactive-widget=resizes-content`.
 */
export function useMobileKeyboard(enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const vv = window.visualViewport;
    if (!vv) return;

    // Capture the initial viewport height (without keyboard).
    const fullHeight = vv.height;
    let keyboardVisible = false;
    let lastScrolledElement: HTMLElement | null = null;
    let rafId: number | null = null;

    const handleResize = () => {
      const nowKeyboardVisible = vv.height < fullHeight * 0.8;

      if (!nowKeyboardVisible) {
        keyboardVisible = false;
        lastScrolledElement = null;
        return;
      }

      const active = document.activeElement as HTMLElement | null;
      if (!isEditableElement(active)) return;

      const focusChanged = active !== lastScrolledElement;
      const justOpened = !keyboardVisible;
      if (!focusChanged && !justOpened) return;

      keyboardVisible = true;
      lastScrolledElement = active;

      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        scrollElementIntoViewIfNeeded(active, "auto");
      });
    };

    vv.addEventListener("resize", handleResize);
    return () => {
      vv.removeEventListener("resize", handleResize);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [enabled]);
}
