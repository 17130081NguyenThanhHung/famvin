import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInstantForLocalDateTime,
  getLocalClockSnapshot,
  resolveLiturgicalHourFromTime,
} from './timezone-clock';
import {
  calculateEasterSundayUTC,
  calculateFirstAdventSundayUTC,
  computeSeasonalContext,
  toISODateUTC,
} from './easter-calendar';
import { resolveLiturgicalDay } from './precedence-engine';
import type {
  BranchOverrideRecord,
  CelebrationRecord,
  RankRuleRecord,
} from '../types/liturgy';

const TEST_RANKS: Record<string, RankRuleRecord> = {
  TRIDUUM: { code: 'TRIDUUM', precedenceWeight: 1, hasFirstVespers: false, hasSecondReading: true, hasGloria: true, hasCredo: false, labels: { vi: 'Tam Nhật Vượt Qua', en: 'Triduum' } },
  SOLEMNITY_LORD: { code: 'SOLEMNITY_LORD', precedenceWeight: 2, hasFirstVespers: true, hasSecondReading: true, hasGloria: true, hasCredo: true, labels: { vi: 'Lễ Trọng của Chúa', en: 'Solemnity of the Lord' } },
  SUNDAY_ADVENT_LENT_EASTER: { code: 'SUNDAY_ADVENT_LENT_EASTER', precedenceWeight: 3, hasFirstVespers: true, hasSecondReading: true, hasGloria: false, hasCredo: true, labels: { vi: 'Chúa Nhật', en: 'Sunday' } },
  SOLEMNITY_GENERAL: { code: 'SOLEMNITY_GENERAL', precedenceWeight: 4, hasFirstVespers: true, hasSecondReading: true, hasGloria: true, hasCredo: true, labels: { vi: 'Lễ Trọng', en: 'Solemnity' } },
  SOLEMNITY_PROPER: { code: 'SOLEMNITY_PROPER', precedenceWeight: 5, hasFirstVespers: true, hasSecondReading: true, hasGloria: true, hasCredo: true, labels: { vi: 'Đại Lễ Hội Dòng', en: 'Proper Solemnity' } },
  SUNDAY_ORDINARY: { code: 'SUNDAY_ORDINARY', precedenceWeight: 7, hasFirstVespers: true, hasSecondReading: true, hasGloria: true, hasCredo: true, labels: { vi: 'Chúa Nhật Thường Niên', en: 'Sunday' } },
  FEAST: { code: 'FEAST', precedenceWeight: 8, hasFirstVespers: false, hasSecondReading: false, hasGloria: true, hasCredo: false, labels: { vi: 'Lễ Kính', en: 'Feast' } },
  MEMORIAL_OBLIGATORY: { code: 'MEMORIAL_OBLIGATORY', precedenceWeight: 10, hasFirstVespers: false, hasSecondReading: false, hasGloria: false, hasCredo: false, labels: { vi: 'Lễ Nhớ Bắt Buộc', en: 'Obligatory Memorial' } },
  MEMORIAL_OPTIONAL: { code: 'MEMORIAL_OPTIONAL', precedenceWeight: 11, hasFirstVespers: false, hasSecondReading: false, hasGloria: false, hasCredo: false, labels: { vi: 'Lễ Nhớ Tự Do', en: 'Optional Memorial' } },
  WEEKDAY: { code: 'WEEKDAY', precedenceWeight: 12, hasFirstVespers: false, hasSecondReading: false, hasGloria: false, hasCredo: false, labels: { vi: 'Ngày Thường', en: 'Weekday' } },
};

const TEST_CELEBRATIONS: CelebrationRecord[] = [
  {
    id: 'cel-vincent',
    slug: 'st-vincent-de-paul',
    calendarScope: 'GENERAL_ROMAN',
    celebrationType: 'FIXED_DATE',
    fixedMonth: 9,
    fixedDay: 27,
    baseRankCode: 'MEMORIAL_OBLIGATORY',
    liturgicalColor: 'WHITE',
    linkedSaintIds: ['saint-vincent-de-paul'],
    translations: { vi: { title: 'Thánh Vinh Sơn Phaolô' }, en: { title: 'St. Vincent de Paul' } },
  },
  {
    id: 'cel-louise',
    slug: 'st-louise-de-marillac',
    calendarScope: 'VINCENTIAN_FAMILY',
    celebrationType: 'FIXED_DATE',
    fixedMonth: 5,
    fixedDay: 9,
    baseRankCode: 'MEMORIAL_OBLIGATORY',
    liturgicalColor: 'WHITE',
    linkedSaintIds: ['saint-louise-de-marillac'],
    translations: { vi: { title: 'Thánh nữ Louise de Marillac' }, en: { title: 'St. Louise de Marillac' } },
  },
  {
    id: 'cel-ozanam',
    slug: 'bl-frederic-ozanam',
    calendarScope: 'VINCENTIAN_FAMILY',
    celebrationType: 'FIXED_DATE',
    fixedMonth: 9,
    fixedDay: 9,
    baseRankCode: 'MEMORIAL_OPTIONAL',
    liturgicalColor: 'WHITE',
    linkedSaintIds: ['blessed-frederic-ozanam'],
    translations: { vi: { title: 'Chân phước Frédéric Ozanam' }, en: { title: 'Bl. Frédéric Ozanam' } },
  },
  {
    id: 'cel-peter-claver',
    slug: 'st-peter-claver',
    calendarScope: 'GENERAL_ROMAN',
    celebrationType: 'FIXED_DATE',
    fixedMonth: 9,
    fixedDay: 9,
    baseRankCode: 'MEMORIAL_OPTIONAL',
    liturgicalColor: 'WHITE',
    linkedSaintIds: [],
    translations: { vi: { title: 'Thánh Phêrô Claver' }, en: { title: 'St. Peter Claver' } },
  },
];

const TEST_OVERRIDES: BranchOverrideRecord[] = [
  { id: 'ov1', branchCode: 'CM', celebrationId: 'cel-vincent', overrideRankCode: 'SOLEMNITY_PROPER', isObligatory: true, isSuppressed: false, customPrecedenceBoost: 0 },
  { id: 'ov2', branchCode: 'DC', celebrationId: 'cel-vincent', overrideRankCode: 'SOLEMNITY_PROPER', isObligatory: true, isSuppressed: false, customPrecedenceBoost: 0 },
  { id: 'ov3', branchCode: 'DC', celebrationId: 'cel-louise', overrideRankCode: 'SOLEMNITY_PROPER', isObligatory: true, isSuppressed: false, customPrecedenceBoost: 0 },
];

test('Gregorian Easter and Advent dates match liturgical calendar', () => {
  assert.equal(toISODateUTC(calculateEasterSundayUTC(2026)), '2026-04-05');
  assert.equal(toISODateUTC(calculateFirstAdventSundayUTC(2026)), '2026-11-29');
});

test('Lent disables Alleluia and computes Violet/Rose colors accurately', () => {
  const ashWed = computeSeasonalContext('2026-02-18');
  assert.equal(ashWed.season, 'LENT');
  assert.equal(ashWed.alleluiaEnabled, false);
  assert.equal(ashWed.seasonColor, 'VIOLET');

  const laetare = computeSeasonalContext('2026-03-15');
  assert.equal(laetare.season, 'LENT');
  assert.equal(laetare.seasonWeek, 4);
  assert.equal(laetare.seasonColor, 'ROSE');
});

test('Hour resolver maps all 5 liturgical hours accurately', () => {
  assert.equal(resolveLiturgicalHourFromTime(4.5, false), 'OFFICE_OF_READINGS');
  assert.equal(resolveLiturgicalHourFromTime(6.0, false), 'MORNING_PRAYER');
  assert.equal(resolveLiturgicalHourFromTime(9.5, false), 'MIDDAY_TERCE');
  assert.equal(resolveLiturgicalHourFromTime(12.5, false), 'MIDDAY_SEXT');
  assert.equal(resolveLiturgicalHourFromTime(15.25, false), 'MIDDAY_NONE');
  assert.equal(resolveLiturgicalHourFromTime(17.0, false), 'EVENING_PRAYER_2');
  assert.equal(resolveLiturgicalHourFromTime(16.25, true), 'EVENING_PRAYER_1');
  assert.equal(resolveLiturgicalHourFromTime(21.0, false), 'NIGHT_PRAYER');
});

test('Timezone rollover handles midnight differences across Asia/Ho_Chi_Minh and Europe/Paris', () => {
  // 2026-09-26 19:30 UTC is 2026-09-27 02:30 in Ho Chi Minh, still 2026-09-26 21:30 in Paris
  const instant = new Date('2026-09-26T19:30:00Z');
  const vn = getLocalClockSnapshot(instant, 'Asia/Ho_Chi_Minh');
  const paris = getLocalClockSnapshot(instant, 'Europe/Paris');
  assert.equal(vn.localDateISO, '2026-09-27');
  assert.equal(paris.localDateISO, '2026-09-26');
});

test('Branch overlay upgrades St. Vincent (Sept 27) to Solemnity for CM and activates First Vespers on Sept 26 17:00', () => {
  const sept27Morning = buildInstantForLocalDateTime('2026-09-27', '07:00', 'Asia/Ho_Chi_Minh');
  const cmDay = resolveLiturgicalDay({
    instant: sept27Morning,
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: 'CM',
    celebrations: TEST_CELEBRATIONS,
    branchOverrides: TEST_OVERRIDES,
    ranks: TEST_RANKS,
    languageCode: 'vi',
  });
  assert.equal(cmDay.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');
  assert.equal(cmDay.hasSecondReading, true);

  // On Sept 26 at 17:00, CM gets First Vespers of St. Vincent de Paul
  const sept26Evening = buildInstantForLocalDateTime('2026-09-26', '17:00', 'Asia/Ho_Chi_Minh');
  const cmEve = resolveLiturgicalDay({
    instant: sept26Evening,
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: 'CM',
    celebrations: TEST_CELEBRATIONS,
    branchOverrides: TEST_OVERRIDES,
    ranks: TEST_RANKS,
    languageCode: 'vi',
  });
  assert.equal(cmEve.isFirstVespersActive, true);
  assert.equal(cmEve.activeHour, 'EVENING_PRAYER_1');
  assert.equal(cmEve.primaryCelebration.slug, 'st-vincent-de-paul');
});

test('In-day Option Tabs provide 3 options when a Vincentian memorial coincides with a General Roman memorial', () => {
  const sept9Morning = buildInstantForLocalDateTime('2026-09-09', '07:30', 'Asia/Ho_Chi_Minh');
  const resolved = resolveLiturgicalDay({
    instant: sept9Morning,
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: 'CM',
    celebrations: TEST_CELEBRATIONS,
    branchOverrides: TEST_OVERRIDES,
    ranks: TEST_RANKS,
    languageCode: 'vi',
  });
  assert.equal(resolved.availableOptions.length, 3);
  assert.equal(resolved.availableOptions[0].optionType, 'PROPER_CONGREGATION');
  assert.equal(resolved.availableOptions[1].optionType, 'SEASONAL_WEEKDAY');
  assert.equal(resolved.availableOptions[2].optionType, 'GENERAL_MEMORIAL');
});
