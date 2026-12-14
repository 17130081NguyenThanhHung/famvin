import test from 'node:test';
import assert from 'node:assert/strict';
import { formatMassReadingSectionLabel } from './mass-reading-labels';

test('formatMassReadingSectionLabel shows (Lễ Riêng Gia Đình Vinh Sơn) ONLY when isVincentian === true', () => {
  // 1. General Roman Saint (e.g. St. John of the Cross on Dec 14): NEVER shows Vincentian suffix, even if legacy cached string had it
  assert.equal(
    formatMassReadingSectionLabel({
      rawLabel: 'Ca Nhập Lễ (Lễ Riêng Gia Đình Vinh Sơn)',
      partType: 'ENTRANCE_ANTIPHON',
      isVincentian: false,
      lang: 'vi',
    }),
    'Ca Nhập Lễ'
  );
  assert.equal(
    formatMassReadingSectionLabel({
      rawLabel: 'Ca Nhập Lễ',
      partType: 'ENTRANCE_ANTIPHON',
      isVincentian: false,
      lang: 'vi',
    }),
    'Ca Nhập Lễ'
  );
  assert.equal(
    formatMassReadingSectionLabel({
      rawLabel: 'Entrance Antiphon (Vincentian Proper)',
      partType: 'ENTRANCE_ANTIPHON',
      isVincentian: false,
      lang: 'en',
    }),
    'Entrance Antiphon'
  );
  assert.equal(
    formatMassReadingSectionLabel({
      rawLabel: 'Bài Đọc I (Lễ Các Thánh Vinh Sơn)',
      partType: 'FIRST_READING',
      isVincentian: false,
      lang: 'vi',
    }),
    'Bài Đọc I'
  );

  // 2. Genuine Vincentian Family Saint/Blessed (isVincentian === true): shows the Vincentian Proper label cleanly
  assert.equal(
    formatMassReadingSectionLabel({
      rawLabel: 'Ca Nhập Lễ',
      partType: 'ENTRANCE_ANTIPHON',
      isVincentian: true,
      lang: 'vi',
    }),
    'Ca Nhập Lễ (Lễ Riêng Gia Đình Vinh Sơn)'
  );
  assert.equal(
    formatMassReadingSectionLabel({
      rawLabel: 'Entrance Antiphon',
      partType: 'ENTRANCE_ANTIPHON',
      isVincentian: true,
      lang: 'en',
    }),
    'Entrance Antiphon (Vincentian Family Proper)'
  );
  // Dedicated Vincentian feast title is preserved without duplicating suffixes
  assert.equal(
    formatMassReadingSectionLabel({
      rawLabel: 'Ca Nhập Lễ (Đại Lễ Đức Mẹ Ban Ơn)',
      partType: 'ENTRANCE_ANTIPHON',
      isVincentian: true,
      lang: 'vi',
    }),
    'Ca Nhập Lễ (Đại Lễ Đức Mẹ Ban Ơn)'
  );
});
