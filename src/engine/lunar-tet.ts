/**
 * Authoritative Vietnamese Lunar New Year (Tết Nguyên Đán, UTC+7) lookup table
 * for calculating Mùng 1, Mùng 2, and Mùng 3 Tết in the Proper Calendar of Vietnam (HĐGMVN).
 */

export interface VietnameseTetYearInfo {
  tetDay1ISO: string; // YYYY-MM-DD (Mùng 1 Tết)
  canChiVi: string;
  zodiacEn: string;
}

/**
 * Exact Vietnamese (UTC+7) Mùng 1 Tết Nguyên Đán dates from 2015 through 2050.
 * Note: 2030 uses Feb 2 (UTC+7 Vietnamese lunar calendar, whereas China UTC+8 is Feb 3).
 */
export const VIETNAMESE_TET_TABLE: Record<number, VietnameseTetYearInfo> = {
  2015: { tetDay1ISO: '2015-02-19', canChiVi: 'Ất Mùi', zodiacEn: 'Year of the Goat' },
  2016: { tetDay1ISO: '2016-02-08', canChiVi: 'Bính Thân', zodiacEn: 'Year of the Monkey' },
  2017: { tetDay1ISO: '2017-01-28', canChiVi: 'Đinh Dậu', zodiacEn: 'Year of the Rooster' },
  2018: { tetDay1ISO: '2018-02-16', canChiVi: 'Mậu Tuất', zodiacEn: 'Year of the Dog' },
  2019: { tetDay1ISO: '2019-02-05', canChiVi: 'Kỷ Hợi', zodiacEn: 'Year of the Pig' },
  2020: { tetDay1ISO: '2020-01-25', canChiVi: 'Canh Tý', zodiacEn: 'Year of the Rat' },
  2021: { tetDay1ISO: '2021-02-12', canChiVi: 'Tân Sửu', zodiacEn: 'Year of the Buffalo' },
  2022: { tetDay1ISO: '2022-02-01', canChiVi: 'Nhâm Dần', zodiacEn: 'Year of the Tiger' },
  2023: { tetDay1ISO: '2023-01-22', canChiVi: 'Quý Mão', zodiacEn: 'Year of the Cat' },
  2024: { tetDay1ISO: '2024-02-10', canChiVi: 'Giáp Thìn', zodiacEn: 'Year of the Dragon' },
  2025: { tetDay1ISO: '2025-01-29', canChiVi: 'Ất Tỵ', zodiacEn: 'Year of the Snake' },
  2026: { tetDay1ISO: '2026-02-17', canChiVi: 'Bính Ngọ', zodiacEn: 'Year of the Horse' },
  2027: { tetDay1ISO: '2027-02-06', canChiVi: 'Đinh Mùi', zodiacEn: 'Year of the Goat' },
  2028: { tetDay1ISO: '2028-01-26', canChiVi: 'Mậu Thân', zodiacEn: 'Year of the Monkey' },
  2029: { tetDay1ISO: '2029-02-13', canChiVi: 'Kỷ Dậu', zodiacEn: 'Year of the Rooster' },
  2030: { tetDay1ISO: '2030-02-02', canChiVi: 'Canh Tuất', zodiacEn: 'Year of the Dog' },
  2031: { tetDay1ISO: '2031-01-23', canChiVi: 'Tân Hợi', zodiacEn: 'Year of the Pig' },
  2032: { tetDay1ISO: '2032-02-11', canChiVi: 'Nhâm Tý', zodiacEn: 'Year of the Rat' },
  2033: { tetDay1ISO: '2033-01-31', canChiVi: 'Quý Sửu', zodiacEn: 'Year of the Buffalo' },
  2034: { tetDay1ISO: '2034-02-19', canChiVi: 'Giáp Dần', zodiacEn: 'Year of the Tiger' },
  2035: { tetDay1ISO: '2035-02-08', canChiVi: 'Ất Mão', zodiacEn: 'Year of the Cat' },
  2036: { tetDay1ISO: '2036-01-28', canChiVi: 'Bính Thìn', zodiacEn: 'Year of the Dragon' },
  2037: { tetDay1ISO: '2037-02-15', canChiVi: 'Đinh Tỵ', zodiacEn: 'Year of the Snake' },
  2038: { tetDay1ISO: '2038-02-04', canChiVi: 'Mậu Ngọ', zodiacEn: 'Year of the Horse' },
  2039: { tetDay1ISO: '2039-01-24', canChiVi: 'Kỷ Mùi', zodiacEn: 'Year of the Goat' },
  2040: { tetDay1ISO: '2040-02-12', canChiVi: 'Canh Thân', zodiacEn: 'Year of the Monkey' },
  2041: { tetDay1ISO: '2041-02-01', canChiVi: 'Tân Dậu', zodiacEn: 'Year of the Rooster' },
  2042: { tetDay1ISO: '2042-01-22', canChiVi: 'Nhâm Tuất', zodiacEn: 'Year of the Dog' },
  2043: { tetDay1ISO: '2043-02-10', canChiVi: 'Quý Hợi', zodiacEn: 'Year of the Pig' },
  2044: { tetDay1ISO: '2044-01-30', canChiVi: 'Giáp Tý', zodiacEn: 'Year of the Rat' },
  2045: { tetDay1ISO: '2045-02-17', canChiVi: 'Ất Sửu', zodiacEn: 'Year of the Buffalo' },
  2046: { tetDay1ISO: '2046-02-06', canChiVi: 'Bính Dần', zodiacEn: 'Year of the Tiger' },
  2047: { tetDay1ISO: '2047-01-26', canChiVi: 'Đinh Mão', zodiacEn: 'Year of the Cat' },
  2048: { tetDay1ISO: '2048-02-14', canChiVi: 'Mậu Thìn', zodiacEn: 'Year of the Dragon' },
  2049: { tetDay1ISO: '2049-02-02', canChiVi: 'Kỷ Tỵ', zodiacEn: 'Year of the Snake' },
  2050: { tetDay1ISO: '2050-01-23', canChiVi: 'Canh Ngọ', zodiacEn: 'Year of the Horse' },
};

function isoToUtcMs(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Returns 1, 2, or 3 if `localDateISO` falls on Mùng 1, Mùng 2, or Mùng 3 Tết Nguyên Đán,
 * along with Can Chi metadata; otherwise returns null.
 */
export function getVietnameseTetDay(
  localDateISO: string
): { dayNumber: 1 | 2 | 3; info: VietnameseTetYearInfo } | null {
  const year = Number(localDateISO.slice(0, 4));
  const entry = VIETNAMESE_TET_TABLE[year];
  if (!entry) return null;

  const diffDays = Math.round((isoToUtcMs(localDateISO) - isoToUtcMs(entry.tetDay1ISO)) / 86_400_000);
  if (diffDays === 0) return { dayNumber: 1, info: entry };
  if (diffDays === 1) return { dayNumber: 2, info: entry };
  if (diffDays === 2) return { dayNumber: 3, info: entry };
  return null;
}
