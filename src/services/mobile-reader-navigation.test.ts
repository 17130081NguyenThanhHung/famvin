import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePrayerSelectionTransition,
  computeReadingCanvasScrollTop,
  DESKTOP_HEADER_HEIGHT_PX,
  MOBILE_HEADER_HEIGHT_PX,
  resolveInitialPrayerMobileView,
  shouldScrollToCanvasOnHourChange,
} from './mobile-reader-navigation';

test('resolveInitialPrayerMobileView opens LIST by default and READER for deep links', () => {
  assert.equal(resolveInitialPrayerMobileView(null), 'LIST');
  assert.equal(resolveInitialPrayerMobileView(''), 'LIST');
  assert.equal(resolveInitialPrayerMobileView('   '), 'LIST');
  assert.equal(resolveInitialPrayerMobileView('kinh-dang-ngay'), 'READER');
});

test('computePrayerSelectionTransition switches to READER + scrollToTop on Mobile and preserves Split View on iPad/Desktop', () => {
  const mobileTap = computePrayerSelectionTransition({
    nextPrayerId: 'prayer-novena',
    viewportWidth: 390,
    currentMobileView: 'LIST',
  });
  assert.deepEqual(mobileTap, {
    selectedId: 'prayer-novena',
    mobileView: 'READER',
    shouldScrollToTop: true,
  });

  const ipadTap = computePrayerSelectionTransition({
    nextPrayerId: 'prayer-novena',
    viewportWidth: 820,
    currentMobileView: 'LIST',
  });
  assert.deepEqual(ipadTap, {
    selectedId: 'prayer-novena',
    mobileView: 'LIST',
    shouldScrollToTop: false,
  });

  const desktopTap = computePrayerSelectionTransition({
    nextPrayerId: 'prayer-novena',
    viewportWidth: 1440,
    currentMobileView: 'LIST',
  });
  assert.deepEqual(desktopTap, {
    selectedId: 'prayer-novena',
    mobileView: 'LIST',
    shouldScrollToTop: false,
  });
});

test('computeReadingCanvasScrollTop accounts for fixed header + sticky hour bar and clamps to >= 0', () => {
  // Element currently at y=520 inside viewport while already scrolled 300px down -> absolute top = 820
  // Mobile header (56) + sticky hour bar (64) + gap (12) = 132 -> target scrollY = 688
  const mobileTarget = computeReadingCanvasScrollTop({
    elementTopInViewport: 520,
    currentScrollY: 300,
    headerHeightPx: MOBILE_HEADER_HEIGHT_PX,
    stickyBarHeightPx: 64,
    breathingGapPx: 12,
  });
  assert.equal(mobileTarget, 688);

  // When element is very close to top of document, never return negative scrollY
  const clamped = computeReadingCanvasScrollTop({
    elementTopInViewport: 40,
    currentScrollY: 0,
    headerHeightPx: DESKTOP_HEADER_HEIGHT_PX,
    stickyBarHeightPx: 64,
  });
  assert.equal(clamped, 0);
});

test('shouldScrollToCanvasOnHourChange always aligns mobile reader and rescues scrolled desktop readers', () => {
  // Mobile user at top of page (scrollY=0) taps another hour -> scroll directly to canvas start (420)
  assert.equal(
    shouldScrollToCanvasOnHourChange({
      currentScrollY: 0,
      targetScrollTop: 420,
      viewportWidth: 390,
    }),
    true
  );

  // Mobile user already aligned at canvas start -> no unnecessary jump
  assert.equal(
    shouldScrollToCanvasOnHourChange({
      currentScrollY: 425,
      targetScrollTop: 420,
      viewportWidth: 390,
    }),
    false
  );

  // Desktop user scrolled deep down (scrollY=1500) switches hour -> scroll back to canvas start (500)
  assert.equal(
    shouldScrollToCanvasOnHourChange({
      currentScrollY: 1500,
      targetScrollTop: 500,
      viewportWidth: 1440,
    }),
    true
  );

  // Desktop user at top of page (scrollY=0) with hero + canvas visible -> no jarring scroll jump
  assert.equal(
    shouldScrollToCanvasOnHourChange({
      currentScrollY: 0,
      targetScrollTop: 450,
      viewportWidth: 1440,
    }),
    false
  );
});
