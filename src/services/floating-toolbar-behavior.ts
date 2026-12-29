export interface FloatingToolbarVisibilityInput {
  scrollY: number;
  prevScrollY: number;
  viewportHeight: number;
  scrollHeight: number;
  wasVisible: boolean;
  hideAfterY?: number;
  minDeltaY?: number;
  bottomThreshold?: number;
}

export const DEFAULT_FLOATING_TOOLBAR_HIDE_AFTER_Y = 60;
export const DEFAULT_FLOATING_TOOLBAR_MIN_DELTA_Y = 8;
export const DEFAULT_FLOATING_TOOLBAR_BOTTOM_THRESHOLD = 24;

/**
 * Pure scroll-visibility helper for the mobile floating reading toolbar.
 * - Always visible near the top of the page (`scrollY <= hideAfterY`).
 * - Always visible when reaching the bottom of a scrollable page (`scrollHeight > viewportHeight + 40`).
 * - Hides when scrolling down past `minDeltaY` below `hideAfterY`.
 * - Reappears when scrolling up past `minDeltaY`.
 * - Preserves `wasVisible` for small jitter (`|deltaY| <= minDeltaY`).
 */
export function computeFloatingToolbarVisibility({
  scrollY,
  prevScrollY,
  viewportHeight,
  scrollHeight,
  wasVisible,
  hideAfterY = DEFAULT_FLOATING_TOOLBAR_HIDE_AFTER_Y,
  minDeltaY = DEFAULT_FLOATING_TOOLBAR_MIN_DELTA_Y,
  bottomThreshold = DEFAULT_FLOATING_TOOLBAR_BOTTOM_THRESHOLD,
}: FloatingToolbarVisibilityInput): boolean {
  const safeScrollY = Math.max(0, Number.isFinite(scrollY) ? scrollY : 0);
  const safePrevScrollY = Math.max(0, Number.isFinite(prevScrollY) ? prevScrollY : 0);
  const safeViewportHeight = Math.max(0, Number.isFinite(viewportHeight) ? viewportHeight : 0);
  const safeScrollHeight = Math.max(0, Number.isFinite(scrollHeight) ? scrollHeight : 0);

  if (safeScrollY <= hideAfterY) {
    return true;
  }

  if (
    safeScrollHeight > safeViewportHeight + 40 &&
    safeScrollY + safeViewportHeight >= safeScrollHeight - bottomThreshold
  ) {
    return true;
  }

  const deltaY = safeScrollY - safePrevScrollY;

  if (deltaY > minDeltaY && safeScrollY > hideAfterY) {
    return false;
  }

  if (deltaY < -minDeltaY) {
    return true;
  }

  return wasVisible;
}
