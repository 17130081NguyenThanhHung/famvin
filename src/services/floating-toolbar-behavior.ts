export interface FloatingToolbarVisibilityInput {
  scrollY: number;
  prevScrollY: number;
  viewportHeight: number;
  scrollHeight: number;
  wasVisible: boolean;
  minRevealY?: number;
  /** @deprecated Alias for minRevealY */
  hideAfterY?: number;
  minDeltaY?: number;
  bottomThreshold?: number;
}

export const DEFAULT_FLOATING_TOOLBAR_SHOW_AFTER_Y = 260;
export const DEFAULT_FLOATING_TOOLBAR_HIDE_AFTER_Y = DEFAULT_FLOATING_TOOLBAR_SHOW_AFTER_Y;
export const DEFAULT_FLOATING_TOOLBAR_MIN_DELTA_Y = 8;
export const DEFAULT_FLOATING_TOOLBAR_BOTTOM_THRESHOLD = 24;

/**
 * Pure scroll-visibility helper for the mobile floating reading toolbar.
 * - Always HIDDEN near the top of the page (`scrollY < minRevealY`, including `scrollY === 0`
 *   and short pages) so it NEVER covers the Hero Card or In-Day Liturgical Option Tabs.
 * - Smoothly reveals when scrolling down across `minRevealY` into the reading content
 *   (`safePrevScrollY < minRevealY && safeScrollY >= minRevealY`).
 * - Always reveals when reaching the bottom of a long scrollable page
 *   (`scrollHeight > viewportHeight + 40` and `scrollY >= minRevealY`).
 * - Hides on sustained downward scroll (`deltaY > minDeltaY`) and reveals on upward scroll
 *   (`deltaY < -minDeltaY`) while inside the reading area.
 * - Preserves `wasVisible` for small jitter (`|deltaY| <= minDeltaY`).
 */
export function computeFloatingToolbarVisibility({
  scrollY,
  prevScrollY,
  viewportHeight,
  scrollHeight,
  wasVisible,
  minRevealY,
  hideAfterY,
  minDeltaY = DEFAULT_FLOATING_TOOLBAR_MIN_DELTA_Y,
  bottomThreshold = DEFAULT_FLOATING_TOOLBAR_BOTTOM_THRESHOLD,
}: FloatingToolbarVisibilityInput): boolean {
  const safeScrollY = Math.max(0, Number.isFinite(scrollY) ? scrollY : 0);
  const safePrevScrollY = Math.max(0, Number.isFinite(prevScrollY) ? prevScrollY : 0);
  const safeViewportHeight = Math.max(0, Number.isFinite(viewportHeight) ? viewportHeight : 0);
  const safeScrollHeight = Math.max(0, Number.isFinite(scrollHeight) ? scrollHeight : 0);
  const rawRevealY =
    minRevealY !== undefined
      ? minRevealY
      : hideAfterY !== undefined
        ? hideAfterY
        : DEFAULT_FLOATING_TOOLBAR_SHOW_AFTER_Y;
  const safeMinRevealY = Math.max(
    0,
    Number.isFinite(rawRevealY) ? rawRevealY : DEFAULT_FLOATING_TOOLBAR_SHOW_AFTER_Y
  );

  // Always hidden at top of page (before entering reading body), including scrollY = 0 & short pages
  if (safeScrollY < safeMinRevealY) {
    return false;
  }

  // Smoothly reveal right as the user crosses into the reading body
  if (safePrevScrollY < safeMinRevealY) {
    return true;
  }

  // Reveal at bottom of a scrollable long page
  if (
    safeScrollHeight > safeViewportHeight + 40 &&
    safeScrollY + safeViewportHeight >= safeScrollHeight - bottomThreshold
  ) {
    return true;
  }

  const deltaY = safeScrollY - safePrevScrollY;

  if (deltaY > minDeltaY) {
    return false;
  }

  if (deltaY < -minDeltaY) {
    return true;
  }

  return wasVisible;
}
