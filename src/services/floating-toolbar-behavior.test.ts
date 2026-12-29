import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeFloatingToolbarVisibility } from './floating-toolbar-behavior';

describe('computeFloatingToolbarVisibility', () => {
  const viewportHeight = 844;
  const scrollHeight = 2600;

  it('always shows the toolbar when scrollY <= 60 (hideAfterY)', () => {
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 0,
        prevScrollY: 0,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      true
    );

    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 45,
        prevScrollY: 10,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      true
    );

    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 60,
        prevScrollY: 20,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      true
    );

    // Negative iOS overscroll near top stays visible
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: -12,
        prevScrollY: 0,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      true
    );
  });

  it('hides the toolbar when scrolling down past scrollY > 60 with deltaY > 8', () => {
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 120,
        prevScrollY: 90,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
      }),
      false
    );

    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 69,
        prevScrollY: 60,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
      }),
      false
    );
  });

  it('preserves previous visibility on small scroll jitter (|deltaY| <= 8)', () => {
    // Small downward jitter while visible -> stays visible
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 208,
        prevScrollY: 200,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
      }),
      true
    );

    // Small downward jitter while hidden -> stays hidden
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 205,
        prevScrollY: 200,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      false
    );

    // Small upward jitter (deltaY = -8) while hidden -> stays hidden
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 192,
        prevScrollY: 200,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      false
    );

    // Small upward jitter while visible -> stays visible
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 196,
        prevScrollY: 200,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
      }),
      true
    );
  });

  it('shows the toolbar again when scrolling up with deltaY < -8', () => {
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
        scrollY: 191,
        prevScrollY: 200,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
      }),
      true
    );
  });

  it('automatically shows the toolbar when reaching the bottom of a scrollable page', () => {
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

    // Non-scrollable short page (scrollHeight <= viewportHeight + 40) does not falsely trigger bottom override
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 80,
        prevScrollY: 60,
        viewportHeight: 844,
        scrollHeight: 880,
        wasVisible: true,
      }),
      false
    );
  });

  it('supports custom thresholds when provided', () => {
    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 95,
        prevScrollY: 50,
        viewportHeight,
        scrollHeight,
        wasVisible: false,
        hideAfterY: 100,
      }),
      true
    );

    assert.equal(
      computeFloatingToolbarVisibility({
        scrollY: 215,
        prevScrollY: 200,
        viewportHeight,
        scrollHeight,
        wasVisible: true,
        minDeltaY: 20,
      }),
      true
    );
  });
});
