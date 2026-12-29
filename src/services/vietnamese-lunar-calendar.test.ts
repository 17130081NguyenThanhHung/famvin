import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertIsoToVietnameseLunar,
  convertSolarToVietnameseLunar,
  getVietnameseCanChiYear,
} from './vietnamese-lunar-calendar';

test('converts 2026-12-29 accurately to 21 tháng 11 · Năm Bính Ngọ', () => {
  const result = convertSolarToVietnameseLunar(29, 12, 2026);
  assert.equal(result.lunarDay, 21);
  assert.equal(result.lunarMonth, 11);
  assert.equal(result.lunarYear, 2026);
  assert.equal(result.isLeapMonth, false);
  assert.equal(result.canChiYear, 'Bính Ngọ');
  assert.equal(result.formattedDateLine, '21 tháng 11');
  assert.equal(result.formattedYearLine, 'Năm Bính Ngọ');
});

test('converts 2026-02-17 (Tết Nguyên Đán 2026) to 1 tháng 1 · Năm Bính Ngọ', () => {
  const result = convertSolarToVietnameseLunar(17, 2, 2026);
  assert.equal(result.lunarDay, 1);
  assert.equal(result.lunarMonth, 1);
  assert.equal(result.lunarYear, 2026);
  assert.equal(result.isLeapMonth, false);
  assert.equal(result.canChiYear, 'Bính Ngọ');
  assert.equal(result.formattedDateLine, '1 tháng 1');
  assert.equal(result.formattedYearLine, 'Năm Bính Ngọ');
});

test('converts 2027-02-06 (Tết Nguyên Đán 2027) to 1 tháng 1 · Năm Đinh Mùi', () => {
  const result = convertSolarToVietnameseLunar(6, 2, 2027);
  assert.equal(result.lunarDay, 1);
  assert.equal(result.lunarMonth, 1);
  assert.equal(result.lunarYear, 2027);
  assert.equal(result.isLeapMonth, false);
  assert.equal(result.canChiYear, 'Đinh Mùi');
  assert.equal(result.formattedDateLine, '1 tháng 1');
  assert.equal(result.formattedYearLine, 'Năm Đinh Mùi');
});

test('handles leap months accurately with isLeapMonth=true and (nhuận) suffix', () => {
  // 2025 has leap lunar month 6 starting 2025-07-25 (Năm Ất Tỵ)
  const leap2025 = convertSolarToVietnameseLunar(25, 7, 2025);
  assert.equal(leap2025.lunarDay, 1);
  assert.equal(leap2025.lunarMonth, 6);
  assert.equal(leap2025.lunarYear, 2025);
  assert.equal(leap2025.isLeapMonth, true);
  assert.equal(leap2025.canChiYear, 'Ất Tỵ');
  assert.equal(leap2025.formattedDateLine, '1 tháng 6 (nhuận)');
  assert.equal(leap2025.formattedYearLine, 'Năm Ất Tỵ');

  // Regular month 6 of 2025 (2025-06-25) is NOT a leap month
  const regular2025 = convertSolarToVietnameseLunar(25, 6, 2025);
  assert.equal(regular2025.lunarDay, 1);
  assert.equal(regular2025.lunarMonth, 6);
  assert.equal(regular2025.isLeapMonth, false);
  assert.equal(regular2025.formattedDateLine, '1 tháng 6');

  // 2023 has leap lunar month 2 starting 2023-03-22 (Năm Quý Mão)
  const leap2023 = convertSolarToVietnameseLunar(22, 3, 2023);
  assert.equal(leap2023.lunarDay, 1);
  assert.equal(leap2023.lunarMonth, 2);
  assert.equal(leap2023.lunarYear, 2023);
  assert.equal(leap2023.isLeapMonth, true);
  assert.equal(leap2023.formattedDateLine, '1 tháng 2 (nhuận)');
  assert.equal(leap2023.formattedYearLine, 'Năm Quý Mão');

  // 2028 has leap lunar month 5 starting 2028-06-23 (Năm Mậu Thân)
  const leap2028 = convertSolarToVietnameseLunar(23, 6, 2028);
  assert.equal(leap2028.lunarDay, 1);
  assert.equal(leap2028.lunarMonth, 5);
  assert.equal(leap2028.lunarYear, 2028);
  assert.equal(leap2028.isLeapMonth, true);
  assert.equal(leap2028.formattedDateLine, '1 tháng 5 (nhuận)');
  assert.equal(leap2028.formattedYearLine, 'Năm Mậu Thân');
});

test('convertIsoToVietnameseLunar parses ISO strings and safely returns null on invalid input', () => {
  const valid = convertIsoToVietnameseLunar('2026-12-29');
  assert.ok(valid);
  assert.equal(valid.formattedDateLine, '21 tháng 11');
  assert.equal(valid.formattedYearLine, 'Năm Bính Ngọ');

  assert.equal(convertIsoToVietnameseLunar('invalid-date'), null);
  assert.equal(convertIsoToVietnameseLunar(''), null);
});

test('getVietnameseCanChiYear produces accurate Sexagenary cycle labels', () => {
  assert.equal(getVietnameseCanChiYear(2024), 'Giáp Thìn');
  assert.equal(getVietnameseCanChiYear(2025), 'Ất Tỵ');
  assert.equal(getVietnameseCanChiYear(2026), 'Bính Ngọ');
  assert.equal(getVietnameseCanChiYear(2027), 'Đinh Mùi');
  assert.equal(getVietnameseCanChiYear(2028), 'Mậu Thân');
});
