export const MOBILE_VIEWPORT_BREAKPOINT = 1024;
export const MOBILE_VIEWPORT_MEDIA_QUERY = `(max-width: ${MOBILE_VIEWPORT_BREAKPOINT}px)`;

export function isMobileViewport(): boolean {
  if (typeof window === "undefined") return false;
  if (typeof window.matchMedia === "function") {
    return window.matchMedia(MOBILE_VIEWPORT_MEDIA_QUERY).matches;
  }
  return window.innerWidth <= MOBILE_VIEWPORT_BREAKPOINT;
}
