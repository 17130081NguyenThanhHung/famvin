import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PRAYER_FONT_SIZE_PX,
  DEFAULT_PRAYER_LINE_HEIGHT,
  MAX_PRAYER_FONT_SIZE_PX,
  MIN_PRAYER_FONT_SIZE_PX,
  clampPrayerFontSizePx,
  clampPrayerLineHeight,
  computeProportionalPrayerSizes,
  formatPrayerFontSizePx,
  getDefaultTypographyPatch,
} from './typography-preferences';

describe('typography-preferences (10px–28px proportional prayer scaling)', () => {
  it('supports minimum 10px and maximum 28px bounds with 0.5px precision', () => {
    assert.equal(MIN_PRAYER_FONT_SIZE_PX, 10);
    assert.equal(MAX_PRAYER_FONT_SIZE_PX, 28);
    assert.equal(clampPrayerFontSizePx(10), 10);
    assert.equal(clampPrayerFontSizePx(10.5), 10.5);
    assert.equal(clampPrayerFontSizePx(11), 11);
    assert.equal(clampPrayerFontSizePx(12), 12);
    assert.equal(clampPrayerFontSizePx(8), 10);
    assert.equal(clampPrayerFontSizePx(35), 28);
    assert.equal(clampPrayerFontSizePx(Number.NaN), DEFAULT_PRAYER_FONT_SIZE_PX);
  });

  it('scales rubrics, tags, notes, and subheadings proportionally down to 10px', () => {
    const at10 = computeProportionalPrayerSizes(10);
    assert.equal(at10.bodyPx, 10);
    assert.equal(at10.rubricPx, 8.8);
    assert.equal(at10.tagPx, 7.8);
    assert.equal(at10.notePx, 8.2);
    assert.equal(at10.subheadingPx, 11.2);
    assert.equal(at10.titlePx, 13.5);

    const at28 = computeProportionalPrayerSizes(28);
    assert.equal(at28.bodyPx, 28);
    assert.ok(at28.rubricPx > at10.rubricPx);
    assert.ok(at28.subheadingPx > at28.bodyPx);
    assert.ok(at28.rubricPx < at28.bodyPx);
  });

  it('formats font sizes cleanly and clamps line height', () => {
    assert.equal(formatPrayerFontSizePx(10), '10px');
    assert.equal(formatPrayerFontSizePx(10.5), '10.5px');
    assert.equal(clampPrayerLineHeight(1.2), 1.4);
    assert.equal(clampPrayerLineHeight(2.5), 2.2);
    assert.equal(clampPrayerLineHeight(1.78), 1.78);
  });

  it('provides clean default reset patch', () => {
    const defaults = getDefaultTypographyPatch();
    assert.equal(defaults.fontSizePx, DEFAULT_PRAYER_FONT_SIZE_PX);
    assert.equal(defaults.lineHeight, DEFAULT_PRAYER_LINE_HEIGHT);
    assert.equal(defaults.showRubrics, true);
  });
});
