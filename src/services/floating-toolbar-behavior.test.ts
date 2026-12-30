import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFloatingToolbarVisibility,
  DEFAULT_FLOATING_TOOLBAR_SHOW_AFTER_Y,
} from './floating-toolbar-behavior';

describe('computeFloatingToolbarVisibility', () => {
  const viewportHeight = 844;
  const scrollHeight = 2600;

  it('always hides the toolbar near the top of the page (scrollY < minRevealY, default 260px), including scrollY = 0 and short pages', () => {
    assert.equal(DEFAULT_FLOATING_TOOLBAR_SHOW_AFTER_Y, 260);

    // Initial load at top (scrollY = 0) -> MUST be hidden even if wasVisible = true
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 0,
        prevScrollY: 0,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
      }),
      false
    );

    // Scrolling slightly down still above minRevealY -> stays hidden
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 120,
        prevScrollY: 40,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
      }),
      false
    );

    // Just below threshold (259 < 260) -> still hidden
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 259,
        prevScrollY: 200,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      false
    );

    // Negative iOS overscroll near top -> hidden
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: -12,
        prevScrollY: 0,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
      }),
      false
    );

    // Short / non-scrollable page at top -> MUST stay hidden (never triggers bottom override)
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 0,
        prevScrollY: 0,
        viewportHeight: 844,
        scrollHeight: 844,
        wasVisible: true,
      }),
      false
    );

    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 30,
        prevScrollY: 0,
        viewportHeight: 844,
        scrollHeight: 880,
        wasVisible: false,
      }),
      false
    );
  });

  it('smoothly reveals the toolbar right when crossing from < minRevealY into >= minRevealY', () => {
    // Crossing exact threshold (200 -> 260)
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 260,
        prevScrollY: 200,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      true
    );

    // Crossing past threshold (240 -> 295)
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 295,
        prevScrollY: 240,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      true
    );
  });

  it('hides the toolbar when scrolling back up above minRevealY', () => {
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 240,
        prevScrollY: 320,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
      }),
      false
    );
  });

  it('hides the toolbar when scrolling down within the reading area (scrollY >= minRevealY, deltaY > 8)', () => {
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 380,
        prevScrollY: 320,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
      }),
      false
    );

    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 269,
        prevScrollY: 260,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
      }),
      false
    );
  });

  it('preserves previous visibility on small scroll jitter (|deltaY| <= 8) inside the reading area', () => {
    // Small downward jitter while visible -> stays visible
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 408,
        prevScrollY: 400,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
      }),
      true
    );

    // Small downward jitter while hidden -> stays hidden
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 405,
        prevScrollY: 400,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      false
    );

    // Small upward jitter (deltaY = -8) while hidden -> stays hidden
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 392,
        prevScrollY: 400,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      false
    );

    // Small upward jitter while visible -> stays visible
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 396,
        prevScrollY: 400,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
      }),
      true
    );
  });

  it('shows the toolbar again when scrolling up with deltaY < -8 inside the reading area', () => {
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 420,
        prevScrollY: 435,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      true
    );

    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 391,
        prevScrollY: 400,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      true
    );
  });

  it('automatically shows the toolbar when reaching the bottom of a long scrollable page', () => {
    // 1740 + 844 = 2584 >= 2600 - 24 (2576), even while scrolling down
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 1740,
        prevScrollY: 1680,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      true
    );

    // Exact bottom
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 1756,
        prevScrollY: 1700,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      true
    );
  });

  it('supports custom minRevealY and minDeltaY thresholds measured from the reading canvas', () => {
    // Custom dynamic minRevealY = 360 -> hidden at 350
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 350,
        prevScrollY: 300,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
        minRevealY: 360,
      }),
      false
    );

    // Crossing custom dynamic minRevealY = 360 -> reveals smoothly
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 365,
        prevScrollY: 330,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
        minRevealY: 360,
      }),
      true
    );

    // Custom minDeltaY = 20 inside reading area -> preserves wasVisible for deltaY = 15
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 415,
        prevScrollY: 400,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
        minRevealY: 300,
        minDeltaY: 20,
      }),
      true
    );
  });
});
