export type PrayerMobileViewMode = 'LIST' | 'READER';

export const MOBILE_BREAKPOINT_PX = 768;
export const DESKTOP_BREAKPOINT_PX = 1024;
export const MOBILE_HEADER_HEIGHT_PX = 56;
export const DESKTOP_HEADER_HEIGHT_PX = 64;

/**
 * Determines the initial Mobile view mode for the Prayers Treasury.
 * Deep-linked prayers open directly into READER mode; default entry opens LIST mode
 * so users immediately browse prayers cleanly without a multi-thousand-pixel scroll.
 */
export function resolveInitialPrayerMobileView(
  initialPrayerRef?: string | null
): PrayerMobileViewMode {
  return initialPrayerRef && initialPrayerRef.trim().length > 0 ? 'READER' : 'LIST';
}

export interface PrayerSelectionTransition {
  selectedId: string;
  mobileView: PrayerMobileViewMode;
  shouldScrollToTop: boolean;
}

/**
 * Pure state transition when a user taps a prayer from the list or quick-switcher.
 * On Mobile (< 768px), transitions into READER mode and signals scroll-to-top so
 * the prayer text begins immediately at the top of the viewport.
 * On iPad/Desktop (>= 768px), keeps Split View intact without forcing page scroll.
 */
export function computePrayerSelectionTransition(params: {
  nextPrayerId: string;
  viewportWidth: number;
  currentMobileView: PrayerMobileViewMode;
}): PrayerSelectionTransition {
  const isMobile = params.viewportWidth < MOBILE_BREAKPOINT_PX;
  if (isMobile) {
    return {
      selectedId: params.nextPrayerId,
      mobileView: 'READER',
      shouldScrollToTop: true,
    };
  }
  return {
    selectedId: params.nextPrayerId,
    mobileView: params.currentMobileView,
    shouldScrollToTop: false,
  };
}

/**
 * Computes the exact vertical scroll target (window.scrollY) that places the
 * Liturgy reading canvas directly underneath the sticky Top Header and sticky
 * Hour Selector bar with comfortable visual breathing room.
 */
export function computeReadingCanvasScrollTop(params: {
  elementTopInViewport: number;
  currentScrollY: number;
  headerHeightPx: number;
  stickyBarHeightPx: number;
  breathingGapPx?: number;
}): number {
  const gap = params.breathingGapPx ?? 12;
  const elementAbsoluteTop = params.elementTopInViewport + params.currentScrollY;
  const totalTopOffset = Math.max(0, params.headerHeightPx) + Math.max(0, params.stickyBarHeightPx) + gap;
  return Math.max(0, Math.round(elementAbsoluteTop - totalTopOffset));
}

/**
 * Determines whether switching a Liturgical Hour should auto-scroll to the
 * beginning of the reading canvas. Always scrolls on Mobile or whenever the
 * user has scrolled past the canvas heading so switching hours never strands
 * them halfway down a long text.
 */
export function shouldScrollToCanvasOnHourChange(params: {
  currentScrollY: number;
  targetScrollTop: number;
  viewportWidth: number;
  tolerancePx?: number;
}): boolean {
  const tolerance = params.tolerancePx ?? 16;
  const isMobile = params.viewportWidth < MOBILE_BREAKPOINT_PX;
  if (isMobile) {
    return Math.abs(params.currentScrollY - params.targetScrollTop) > tolerance;
  }
  return params.currentScrollY > params.targetScrollTop + tolerance;
}
