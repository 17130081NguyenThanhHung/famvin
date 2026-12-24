import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInstantForLocalDateTime,
  getCurrentLiturgicalHour,
  getLocalClockSnapshot,
  isValidLocalDateISO,
  resolveLiturgicalHourFromTime,
} from './timezone-clock';
import {
  calculateBaptismOfLordUTC,
  calculateEasterSundayUTC,
  calculateEpiphanyVietnamUTC,
  calculateFirstAdventSundayUTC,
  calculateHolyFamilyUTC,
  computeSeasonalContext,
  parseISODateUTC,
  toISODateUTC,
} from './easter-calendar';
import { getVietnameseTetDay } from './lunar-tet';
import {
  buildFallbackLiturgicalDay,
  resolveLiturgicalDay,
  resolveLiturgicalDaySafe,
} from './precedence-engine';
import { INITIAL_CELEBRATIONS, INITIAL_OVERRIDES, INITIAL_RANKS } from '../data/liturgy-seed';
import { INITIAL_SAINTS } from '../data/saints-seed';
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
  WEEKDAY: { code: 'WEEKDAY', precedenceWeight: 13, hasFirstVespers: false, hasSecondReading: false, hasGloria: false, hasCredo: false, labels: { vi: 'Ngày Thường', en: 'Weekday' } },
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

function resolveProductionDay(dateISO: string, branchCode = 'CM', lang = 'vi', timeHHMM = '08:00') {
  const instant = buildInstantForLocalDateTime(dateISO, timeHHMM, 'Asia/Ho_Chi_Minh');
  return resolveLiturgicalDay({
    instant,
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode,
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode: lang,
  });
}

test('Gregorian Easter, Advent, Epiphany, Baptism of Lord, and Holy Family dates match liturgical calendar', () => {
  assert.equal(toISODateUTC(calculateEasterSundayUTC(2026)), '2026-04-05');
  assert.equal(toISODateUTC(calculateFirstAdventSundayUTC(2026)), '2026-11-29');
  assert.equal(toISODateUTC(calculateEpiphanyVietnamUTC(2026)), '2026-01-04');
  assert.equal(toISODateUTC(calculateBaptismOfLordUTC(2026)), '2026-01-11');
  // 2024: Jan 7 is Sunday -> Epiphany Jan 7, Baptism of the Lord moves to Monday Jan 8!
  assert.equal(toISODateUTC(calculateEpiphanyVietnamUTC(2024)), '2024-01-07');
  assert.equal(toISODateUTC(calculateBaptismOfLordUTC(2024)), '2024-01-08');
  assert.equal(toISODateUTC(calculateHolyFamilyUTC(2026)), '2026-12-27');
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

test('Hour resolver maps all 7 canonical liturgical hours with exact minute boundaries (Asia/Ho_Chi_Minh)', () => {
  // Kinh Sách: 00:00 -> 04:59
  assert.equal(resolveLiturgicalHourFromTime(0.0, false), 'OFFICE_OF_READINGS');
  assert.equal(resolveLiturgicalHourFromTime(4 + 59 / 60, false), 'OFFICE_OF_READINGS');
  // Kinh Sáng: 05:00 -> 08:29
  assert.equal(resolveLiturgicalHourFromTime(5.0, false), 'MORNING_PRAYER');
  assert.equal(resolveLiturgicalHourFromTime(8 + 29 / 60, false), 'MORNING_PRAYER');
  // Giờ Ba: 08:30 -> 10:59
  assert.equal(resolveLiturgicalHourFromTime(8.5, false), 'MIDDAY_TERCE');
  assert.equal(resolveLiturgicalHourFromTime(10 + 59 / 60, false), 'MIDDAY_TERCE');
  // Giờ Sáu: 11:00 -> 13:59
  assert.equal(resolveLiturgicalHourFromTime(11.0, false), 'MIDDAY_SEXT');
  assert.equal(resolveLiturgicalHourFromTime(13 + 59 / 60, false), 'MIDDAY_SEXT');
  // Giờ Chín: 14:00 -> 16:29
  assert.equal(resolveLiturgicalHourFromTime(14.0, false), 'MIDDAY_NONE');
  assert.equal(resolveLiturgicalHourFromTime(16 + 29 / 60, false), 'MIDDAY_NONE');
  assert.equal(resolveLiturgicalHourFromTime(16 + 29 / 60, true), 'MIDDAY_NONE');
  // Kinh Chiều: 16:30 -> 18:59
  assert.equal(resolveLiturgicalHourFromTime(16.5, false), 'EVENING_PRAYER_2');
  assert.equal(resolveLiturgicalHourFromTime(16.5, true), 'EVENING_PRAYER_1');
  assert.equal(resolveLiturgicalHourFromTime(18 + 59 / 60, false), 'EVENING_PRAYER_2');
  assert.equal(resolveLiturgicalHourFromTime(18 + 59 / 60, true), 'EVENING_PRAYER_1');
  // Kinh Tối: 19:00 -> 23:59 (including exact user scenario 19:43 VN time!)
  assert.equal(resolveLiturgicalHourFromTime(19.0, false), 'NIGHT_PRAYER');
  assert.equal(resolveLiturgicalHourFromTime(19.0, true), 'NIGHT_PRAYER');
  assert.equal(resolveLiturgicalHourFromTime(19 + 43 / 60, false), 'NIGHT_PRAYER');
  assert.equal(resolveLiturgicalHourFromTime(23 + 59 / 60, false), 'NIGHT_PRAYER');

  // Verify Asia/Ho_Chi_Minh timezone conversion (12:43 UTC = 19:43 VN -> NIGHT_PRAYER, never raw UTC MIDDAY_SEXT)
  const vn1943 = new Date('2026-12-11T12:43:00Z');
  assert.equal(
    getCurrentLiturgicalHour({ instant: vn1943, ianaTimezone: 'Asia/Ho_Chi_Minh' }),
    'NIGHT_PRAYER'
  );
  const vn1859 = new Date('2026-12-11T11:59:00Z');
  assert.equal(
    getCurrentLiturgicalHour({ instant: vn1859, ianaTimezone: 'Asia/Ho_Chi_Minh' }),
    'EVENING_PRAYER_2'
  );
  const vn1900 = new Date('2026-12-11T12:00:00Z');
  assert.equal(
    getCurrentLiturgicalHour({ instant: vn1900, ianaTimezone: 'Asia/Ho_Chi_Minh' }),
    'NIGHT_PRAYER'
  );
});

test('Timezone rollover handles midnight differences across Asia/Ho_Chi_Minh and Europe/Paris', () => {
  const instant = new Date('2026-09-26T19:30:00Z');
  const vn = getLocalClockSnapshot(instant, 'Asia/Ho_Chi_Minh');
  const paris = getLocalClockSnapshot(instant, 'Europe/Paris');
  assert.equal(vn.localDateISO, '2026-09-27');
  assert.equal(paris.localDateISO, '2026-09-26');
});

test('CRITICAL REGRESSION: 2026-12-03 resolves to Feast of St. Francis Xavier (White) in Vietnam Proper, NOT Thursday Advent Week 1 (Violet)', () => {
  const dec3Vi = resolveProductionDay('2026-12-03', 'CM', 'vi');
  assert.equal(dec3Vi.primaryCelebration.slug, 'st-francis-xavier');
  assert.equal(dec3Vi.primaryCelebration.rankCode, 'FEAST');
  assert.equal(dec3Vi.primaryCelebration.color, 'WHITE');
  assert.match(dec3Vi.primaryCelebration.title, /Phanxicô Xaviê/);
  assert.equal(dec3Vi.hasGloria, true);
  assert.match(dec3Vi.seasonalContextTitle ?? '', /Mùa Vọng/);

  const dec3En = resolveProductionDay('2026-12-03', 'DIOCESAN', 'en');
  assert.equal(dec3En.primaryCelebration.slug, 'st-francis-xavier');
  assert.equal(dec3En.primaryCelebration.rankCode, 'FEAST');
  assert.equal(dec3En.primaryCelebration.color, 'WHITE');
  assert.match(dec3En.primaryCelebration.title, /Francis Xavier/);
});

test('Vietnam Proper Calendar resolves Nov 24 Vietnamese Martyrs (Solemnity, Red), Oct 1 St. Thérèse (Feast, White), and Tết Nguyên Đán Mùng 1-2-3', () => {
  const nov24 = resolveProductionDay('2026-11-24', 'CM', 'vi');
  assert.equal(nov24.primaryCelebration.slug, 'vietnamese-martyrs');
  assert.equal(nov24.primaryCelebration.rankCode, 'SOLEMNITY_GENERAL');
  assert.equal(nov24.primaryCelebration.color, 'RED');

  const oct1 = resolveProductionDay('2026-10-01', 'CM', 'vi');
  assert.equal(oct1.primaryCelebration.slug, 'st-therese-of-lisieux');
  assert.equal(oct1.primaryCelebration.rankCode, 'FEAST');
  assert.equal(oct1.primaryCelebration.color, 'WHITE');

  // 2026 Lunar New Year: Mùng 1 = Feb 17 (Tue), Mùng 2 = Feb 18 (Ash Wednesday!), Mùng 3 = Feb 19 (Thu)
  assert.equal(getVietnameseTetDay('2026-02-17')?.dayNumber, 1);
  assert.equal(getVietnameseTetDay('2026-02-18')?.dayNumber, 2);
  assert.equal(getVietnameseTetDay('2026-02-19')?.dayNumber, 3);

  const tet1 = resolveProductionDay('2026-02-17', 'CM', 'vi');
  assert.equal(tet1.primaryCelebration.slug, 'tet-nguyen-dan-mung-1');
  assert.equal(tet1.primaryCelebration.rankCode, 'SOLEMNITY_GENERAL');
  assert.equal(tet1.primaryCelebration.color, 'WHITE');

  // On Feb 18, 2026: Ash Wednesday (weight 2, Violet) MUST supersede both Mùng 2 Tết and St. Francis Régis Clet!
  const ashWed2026 = resolveProductionDay('2026-02-18', 'CM', 'vi');
  assert.equal(ashWed2026.primaryCelebration.slug, 'ash-wednesday');
  assert.equal(ashWed2026.primaryCelebration.color, 'VIOLET');
  assert.equal(ashWed2026.alleluiaEnabled, false);

  // On Feb 19, 2026: Mùng 3 Tết (Feast, White, weight 8) supersedes Lent weekday (weight 9)
  const tet3 = resolveProductionDay('2026-02-19', 'CM', 'vi');
  assert.equal(tet3.primaryCelebration.slug, 'tet-nguyen-dan-mung-3');
  assert.equal(tet3.primaryCelebration.color, 'WHITE');
});

test('Canonical GNLYC Lent & Late Advent (Dec 17-24) demote Memorials to Violet Commemorations while keeping Solemnities/Feasts', () => {
  // St. Joseph (Mar 19, 2026) is Solemnity (White) even during Lent
  const stJoseph = resolveProductionDay('2026-03-19', 'CM', 'vi');
  assert.equal(stJoseph.primaryCelebration.slug, 'st-joseph');
  assert.equal(stJoseph.primaryCelebration.rankCode, 'SOLEMNITY_GENERAL');
  assert.equal(stJoseph.primaryCelebration.color, 'WHITE');

  // St. Perpetua & Felicity (Mar 7, 2026 — Saturday Week 2 of Lent) -> demoted to Commemoration; Lent Weekday (Violet) wins primary!
  const mar7 = resolveProductionDay('2026-03-07', 'CM', 'vi');
  assert.equal(mar7.primaryCelebration.slug, 'seasonal-default');
  assert.equal(mar7.primaryCelebration.rankCode, 'PRIVILEGED_WEEKDAY');
  assert.equal(mar7.primaryCelebration.color, 'VIOLET');
  assert.ok(mar7.availableOptions.some((o) => o.celebrationSlug === 'sts-perpetua-and-felicity' && o.isCommemoration));

  // Dec 21, 2026 (Late Advent Dec 17-24 + St. Peter Canisius) -> Advent Privileged Weekday (Violet) wins primary!
  const dec21 = resolveProductionDay('2026-12-21', 'CM', 'vi');
  assert.equal(dec21.primaryCelebration.slug, 'seasonal-default');
  assert.equal(dec21.primaryCelebration.rankCode, 'PRIVILEGED_WEEKDAY');
  assert.equal(dec21.primaryCelebration.color, 'VIOLET');
  assert.ok(dec21.availableOptions.some((o) => o.celebrationSlug === 'st-peter-canisius' && o.isCommemoration));
});

test('Canonical Solemnity transfers handle Sunday collisions and Holy Week accurately', () => {
  // 2024-12-08 is 2nd Sunday of Advent -> Sunday wins on Dec 8, Immaculate Conception transfers to Monday Dec 9
  const dec8_2024 = resolveProductionDay('2024-12-08', 'CM', 'vi');
  assert.equal(dec8_2024.primaryCelebration.rankCode, 'SUNDAY_ADVENT_LENT_EASTER');
  assert.equal(dec8_2024.primaryCelebration.color, 'VIOLET');

  const dec9_2024 = resolveProductionDay('2024-12-09', 'CM', 'vi');
  assert.equal(dec9_2024.primaryCelebration.slug, 'immaculate-conception');
  assert.equal(dec9_2024.primaryCelebration.color, 'WHITE');
  assert.equal(dec9_2024.transferredFromISO, '2024-12-08');
  assert.equal(dec9_2024.sourceMonth, 12);
  assert.equal(dec9_2024.sourceDay, 8);

  // 2024-03-25 is Monday of Holy Week -> Holy Week wins on Mar 25, Annunciation transfers to Mon after 2nd Sunday of Easter (2024-04-08)
  const mar25_2024 = resolveProductionDay('2024-03-25', 'CM', 'vi');
  assert.equal(mar25_2024.primaryCelebration.slug, 'monday-holy-week');

  const apr8_2024 = resolveProductionDay('2024-04-08', 'CM', 'vi');
  assert.equal(apr8_2024.primaryCelebration.slug, 'annunciation');
  assert.equal(apr8_2024.transferredFromISO, '2024-03-25');
});

test('Moveable Solemnities & Feasts (Ascension, Pentecost, Trinity, Corpus Christi, Sacred Heart, Christ the King, All Souls) resolve accurately in 2026', () => {
  assert.equal(resolveProductionDay('2026-04-05').primaryCelebration.slug, 'easter-sunday');
  assert.equal(resolveProductionDay('2026-04-07').primaryCelebration.slug, 'tuesday-easter-octave');
  assert.equal(resolveProductionDay('2026-05-17').primaryCelebration.slug, 'ascension-of-the-lord');
  assert.equal(resolveProductionDay('2026-05-24').primaryCelebration.slug, 'pentecost-sunday');
  assert.equal(resolveProductionDay('2026-05-24').primaryCelebration.color, 'RED');
  assert.equal(resolveProductionDay('2026-05-25').primaryCelebration.slug, 'mary-mother-of-the-church');
  assert.equal(resolveProductionDay('2026-05-31').primaryCelebration.slug, 'most-holy-trinity');
  assert.equal(resolveProductionDay('2026-06-07').primaryCelebration.slug, 'corpus-christi');
  assert.equal(resolveProductionDay('2026-06-12').primaryCelebration.slug, 'sacred-heart');
  assert.equal(resolveProductionDay('2026-11-02').primaryCelebration.slug, 'all-souls');
  assert.equal(resolveProductionDay('2026-11-22').primaryCelebration.slug, 'christ-the-king');
});

test('Branch overlay upgrades St. Vincent (Sept 27, Sunday 2026) to Solemnity for CM/JMV/DC/SSVP while Diocesan keeps 26th Sunday Ordinary Time', () => {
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

  // Diocesan branch: 26th Sunday in Ordinary Time (weight 7, Green) outranks St. Vincent Memorial (weight 10)
  const diocesanSept27 = resolveProductionDay('2026-09-27', 'DIOCESAN', 'vi');
  assert.equal(diocesanSept27.primaryCelebration.rankCode, 'SUNDAY_ORDINARY');
  assert.equal(diocesanSept27.primaryCelebration.color, 'GREEN');

  // JMV branch: Our Lady of the Miraculous Medal (Nov 27) = Solemnity Proper; St. Catherine Labouré (Nov 28) appears as secondary option under General Weekday
  const jmvNov27 = resolveProductionDay('2026-11-27', 'JMV', 'vi');
  assert.equal(jmvNov27.primaryCelebration.slug, 'our-lady-miraculous-medal');
  assert.equal(jmvNov27.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');

  const jmvNov28 = resolveProductionDay('2026-11-28', 'JMV', 'vi');
  assert.equal(jmvNov28.primaryCelebration.slug, 'seasonal-default');
  const catherineOpt = jmvNov28.availableOptions.find((o) => o.celebrationSlug === 'st-catherine-laboure');
  assert.ok(catherineOpt);
  assert.equal(catherineOpt.rankCode, 'FEAST');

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

test('In-day Option Tabs default to Seasonal Weekday when only Optional Memorials coincide, placing Vincentian and General optional memorials beside it', () => {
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
  assert.equal(resolved.primaryCelebration.slug, 'seasonal-default');
  assert.equal(resolved.availableOptions.length, 3);
  assert.equal(resolved.availableOptions[0].optionType, 'SEASONAL_WEEKDAY');
  assert.equal(resolved.availableOptions[1].optionType, 'PROPER_CONGREGATION');
  assert.equal(resolved.availableOptions[2].optionType, 'GENERAL_MEMORIAL');
});

test('Multi-year Catholic Liturgical Calendar (2026, 2027, 2028): Easter, Advent, Sunday A/B/C, Weekday I/II, Ordinary Time & Psalter 1-4', () => {
  // Exact Gregorian Easter Sundays
  assert.equal(toISODateUTC(calculateEasterSundayUTC(2026)), '2026-04-05');
  assert.equal(toISODateUTC(calculateEasterSundayUTC(2027)), '2027-03-28');
  assert.equal(toISODateUTC(calculateEasterSundayUTC(2028)), '2028-04-16');

  // Exact First Sundays of Advent
  assert.equal(toISODateUTC(calculateFirstAdventSundayUTC(2026)), '2026-11-29');
  assert.equal(toISODateUTC(calculateFirstAdventSundayUTC(2027)), '2027-11-28');
  assert.equal(toISODateUTC(calculateFirstAdventSundayUTC(2028)), '2028-12-03');

  // Sunday Cycle A/B/C & Weekday Cycle ODD/EVEN across 2026, 2027, 2028
  const ord2026 = computeSeasonalContext('2026-06-15');
  assert.equal(ord2026.liturgicalYear, 2026);
  assert.equal(ord2026.sundayCycle, 'A');
  assert.equal(ord2026.weekdayCycle, 'EVEN');

  const advent2026 = computeSeasonalContext('2026-11-29');
  assert.equal(advent2026.season, 'ADVENT');
  assert.equal(advent2026.seasonWeek, 1);
  assert.equal(advent2026.psalterWeek, 1);
  assert.equal(advent2026.liturgicalYear, 2027);
  assert.equal(advent2026.sundayCycle, 'B');
  assert.equal(advent2026.weekdayCycle, 'ODD');

  const ord2027 = computeSeasonalContext('2027-07-12');
  assert.equal(ord2027.sundayCycle, 'B');
  assert.equal(ord2027.weekdayCycle, 'ODD');

  const advent2027 = computeSeasonalContext('2027-11-28');
  assert.equal(advent2027.season, 'ADVENT');
  assert.equal(advent2027.psalterWeek, 1);
  assert.equal(advent2027.liturgicalYear, 2028);
  assert.equal(advent2027.sundayCycle, 'C');
  assert.equal(advent2027.weekdayCycle, 'EVEN');

  // 2027 Moveable Feasts (Easter 2027-03-28): Ash Wed 02-10, Ascension VN 05-09, Pentecost 05-16, Trinity 05-23, Corpus Christi 05-30, Sacred Heart 06-04, Christ the King 11-21
  assert.equal(resolveProductionDay('2027-02-10').primaryCelebration.slug, 'ash-wednesday');
  assert.equal(resolveProductionDay('2027-05-16').primaryCelebration.slug, 'pentecost-sunday');
  assert.equal(resolveProductionDay('2027-05-23').primaryCelebration.slug, 'most-holy-trinity');
  assert.equal(resolveProductionDay('2027-05-30').primaryCelebration.slug, 'corpus-christi');
  assert.equal(resolveProductionDay('2027-06-04').primaryCelebration.slug, 'sacred-heart');
  assert.equal(resolveProductionDay('2027-11-21').primaryCelebration.slug, 'christ-the-king');
  assert.equal(computeSeasonalContext('2027-11-21').seasonWeek, 34);

  // Psalter Week resets to 1 on 1st Sunday of Lent & Easter Sunday
  assert.equal(computeSeasonalContext('2027-02-14').psalterWeek, 1); // 1st Sunday of Lent 2027
  assert.equal(computeSeasonalContext('2027-03-28').psalterWeek, 1); // Easter Sunday 2027
});

test('All 51 Vincentian Family Saints & Blesseds milestones exist in INITIAL_CELEBRATIONS with valid linked Saint profiles', () => {
  const saintIdSet = new Set(INITIAL_SAINTS.map((s) => s.id));
  const requiredMilestones: Array<[number, number, string]> = [
    [1, 7, 'blessed-lindalva-justo'],
    [1, 11, 'blessed-anna-maria-janer'],
    [1, 12, 'blessed-pierre-francois-jamet'],
    [2, 1, 'blessed-marie-anne-vaillot'],
    [2, 3, 'blessed-giuseppina-nicoli'],
    [2, 12, 'blessed-jan-havlik'],
    [2, 18, 'saint-francis-regis-clet'],
    [2, 27, 'blessed-francinaina-cirer'],
    [3, 14, 'blessed-giacomo-cusmano'],
    [3, 15, 'saint-louise-de-marillac'],
    [3, 19, 'blessed-matilde-tellez-robles'],
    [3, 27, 'blessed-francesco-faa-di-bruno'],
    [4, 20, 'blessed-chiara-bosatta'],
    [4, 28, 'saint-gianna-beretta-molla'],
    [4, 30, 'saint-joseph-benedict-cottolengo'],
    [5, 1, 'saint-richard-pampuri'],
    [5, 7, 'blessed-francesco-paleari'],
    [5, 8, 'blessed-miriam-teresa-demjanovich'],
    [5, 9, 'saint-louise-de-marillac'],
    [5, 16, 'saint-luigi-orione'],
    [5, 23, 'saint-jeanne-antide-thouret'],
    [5, 26, 'blessed-henri-planchat'],
    [5, 30, 'blessed-marta-wiecka'],
    [6, 26, 'blessed-marie-madeleine-fontaine'],
    [7, 4, 'saint-pier-giorgio-frassati'],
    [7, 8, 'blessed-peter-vigne'],
    [7, 9, 'saint-francis-regis-clet'],
    [7, 12, 'saints-louis-zelie-martin'],
    [7, 30, 'saint-justin-de-jacobis'],
    [8, 2, 'blessed-zeferino-gimenez'],
    [8, 25, 'blessed-luigi-bordino'],
    [8, 30, 'blessed-ghebre-michael'],
    [9, 1, 'blessed-isabel-cristina'],
    [9, 2, 'blessed-louis-joseph-francois'],
    [9, 9, 'blessed-frederic-ozanam'],
    [9, 9, 'blessed-maria-euthymia-uffing'],
    [9, 11, 'saint-john-gabriel-perboyre'],
    [9, 24, 'blessed-emilie-tavernier-gamelin'],
    [9, 27, 'saint-vincent-de-paul'],
    [9, 30, 'blessed-federico-albert'],
    [10, 3, 'blessed-josef-mayr-nusser'],
    [10, 5, 'blessed-alberto-marvelli'],
    [10, 7, 'blessed-giuseppe-toniolo'],
    [10, 20, 'blessed-contardo-ferrini'],
    [10, 24, 'saint-luigi-guanella'],
    [10, 29, 'blessed-rosario-livatino'],
    [11, 6, 'blessed-jose-maria-fernandez'],
    [11, 13, 'saint-agostina-pietrantoni'],
    [11, 26, 'blessed-enrichetta-alfieri'],
    [11, 28, 'saint-catherine-laboure'],
    [12, 10, 'blessed-marco-antonio-durando'],
    [12, 18, 'blessed-giulia-nemesia-valle'],
  ];

  for (const [m, d, saintId] of requiredMilestones) {
    assert.ok(saintIdSet.has(saintId), `Missing saint profile ${saintId} in INITIAL_SAINTS`);
    const match = INITIAL_CELEBRATIONS.find(
      (c) => c.fixedMonth === m && c.fixedDay === d && c.linkedSaintIds.includes(saintId)
    );
    assert.ok(
      match,
      `Missing celebration on ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')} linked to ${saintId}`
    );
  }
});

test('Special Precedence & Branch Overrides: Mar 19 St. Joseph + Bl. Matilde, May 9 St. Louise, CM Feasts, Sep 9 SSVP, and Oct 20 Contardo Ferrini date customization', () => {
  // 1. Mar 19, 2026: Solemnity of St. Joseph wins (WHITE) & surfaces Bl. Matilde Téllez Robles in coincidingCommemorations
  const mar19 = resolveProductionDay('2026-03-19', 'CM', 'vi');
  assert.equal(mar19.primaryCelebration.slug, 'st-joseph');
  assert.equal(mar19.primaryCelebration.color, 'WHITE');
  assert.ok(
    mar19.coincidingCommemorations?.some((c) => c.celebrationSlug === 'bl-matilde-tellez-robles'),
    'Mar 19 must surface Bl. Matilde Téllez Robles as coinciding commemoration under St. Joseph'
  );

  // 2. May 9, 2026: St. Louise de Marillac is SOLEMNITY_PROPER for DC, JMV, VINCENTIAN_FAMILY;
  //    on CM she remains Memorial as a secondary option while General Roman Weekday is Option 1!
  for (const branch of ['DC', 'JMV', 'VINCENTIAN_FAMILY']) {
    const may9 = resolveProductionDay('2026-05-09', branch, 'vi');
    assert.equal(may9.primaryCelebration.slug, 'st-louise-de-marillac');
    assert.equal(may9.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');
  }
  const may9Cm = resolveProductionDay('2026-05-09', 'CM', 'vi');
  assert.equal(may9Cm.primaryCelebration.slug, 'seasonal-default');
  assert.equal(may9Cm.availableOptions[0]?.optionType, 'SEASONAL_WEEKDAY');
  const louiseCmOpt = may9Cm.availableOptions.find((o) => o.celebrationSlug === 'st-louise-de-marillac');
  assert.ok(louiseCmOpt);
  assert.equal(louiseCmOpt.rankCode, 'MEMORIAL_OBLIGATORY');

  // 2b. Sep 27, 2026 (26th Sunday Ordinary Time): St. Vincent is SOLEMNITY_PROPER on CM,
  //     while on DC Sunday wins Option 1 and St. Vincent is offered as a Memorial secondary option!
  const sep27Dc = resolveProductionDay('2026-09-27', 'DC', 'vi');
  assert.equal(sep27Dc.primaryCelebration.slug, 'seasonal-default');
  assert.equal(sep27Dc.primaryCelebration.rankCode, 'SUNDAY_ORDINARY');
  const vincentDcOpt = sep27Dc.availableOptions.find((o) => o.celebrationSlug === 'st-vincent-de-paul');
  assert.ok(vincentDcOpt);
  assert.equal(vincentDcOpt.rankCode, 'MEMORIAL_OBLIGATORY');

  // 3. Other Vincentian Saints on CM & DC (Jul 9 Clet, Jul 30 Jacobis, Sep 11 Perboyre, Nov 27 Miraculous Medal)
  //    default to General Church Calendar Option 1 with Vincentian Saints as Memorial secondary options
  for (const [dateISO, expectedSlug] of [
    ['2026-07-09', 'st-francis-regis-clet-jul'],
    ['2026-07-30', 'st-justin-de-jacobis'],
    ['2026-09-11', 'st-john-gabriel-perboyre'],
    ['2026-11-27', 'our-lady-miraculous-medal'],
  ] as const) {
    const dayCm = resolveProductionDay(dateISO, 'CM', 'vi');
    assert.equal(dayCm.primaryCelebration.slug, 'seasonal-default', `${dateISO} CM must default to General Church`);
    assert.equal(dayCm.availableOptions[0]?.optionType, 'SEASONAL_WEEKDAY');
    const opt = dayCm.availableOptions.find((o) => o.celebrationSlug === expectedSlug);
    assert.ok(opt, `${dateISO} CM must offer ${expectedSlug} as secondary option`);
    assert.equal(opt.rankCode, 'MEMORIAL_OBLIGATORY');
  }

  // 4. Sep 9, 2026 on SSVP: Bl. Frédéric Ozanam is SOLEMNITY_PROPER & Bl. Maria Euthymia Üffing surfaces as coinciding commemoration
  const sep9Ssvp = resolveProductionDay('2026-09-09', 'SSVP', 'vi');
  assert.equal(sep9Ssvp.primaryCelebration.slug, 'bl-frederic-ozanam');
  assert.equal(sep9Ssvp.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');
  assert.ok(
    sep9Ssvp.coincidingCommemorations?.some((c) => c.celebrationSlug === 'bl-maria-euthymia-uffing'),
    'Sep 9 SSVP must surface Bl. Maria Euthymia Üffing as coinciding commemoration'
  );

  // 5. Oct 20, 2026: Bl. Contardo Ferrini is an Optional Memorial so Seasonal Weekday is default, with Contardo Ferrini selectable beside it; Admin moving date to 17/10 dynamically moves it
  const oct20 = resolveProductionDay('2026-10-20', 'SSVP', 'vi');
  assert.equal(oct20.primaryCelebration.slug, 'seasonal-default');
  assert.equal(oct20.availableOptions[0].optionType, 'SEASONAL_WEEKDAY');
  assert.ok(
    oct20.availableOptions.some(
      (o) => o.celebrationSlug === 'bl-contardo-ferrini' && o.optionType === 'PROPER_CONGREGATION'
    )
  );

  const customizedCelebrations = INITIAL_CELEBRATIONS.map((c) =>
    c.id === 'cel-contardo-ferrini' ? { ...c, fixedMonth: 10, fixedDay: 17 } : c
  );
  const oct17Custom = resolveLiturgicalDay({
    instant: buildInstantForLocalDateTime('2026-10-17', '08:00', 'Asia/Ho_Chi_Minh'),
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: 'SSVP',
    celebrations: customizedCelebrations,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode: 'vi',
  });
  assert.ok(
    oct17Custom.primaryCelebration.slug === 'bl-contardo-ferrini' ||
      oct17Custom.availableOptions.some((o) => o.celebrationSlug === 'bl-contardo-ferrini'),
    'Admin switching Bl. Contardo Ferrini to Oct 17 must immediately take effect in the Liturgical Engine'
  );
});

test('Timezone clock & Easter calendar never throw on Invalid Date, malformed ISO/time strings, or bad timezones', () => {
  assert.equal(isValidLocalDateISO('2026-09-27'), true);
  assert.equal(isValidLocalDateISO('2026-02-31'), false);
  assert.equal(isValidLocalDateISO('not-a-date'), false);
  assert.equal(isValidLocalDateISO(''), false);

  const snapInvalid = getLocalClockSnapshot(new Date(NaN), 'Mars/Olympus_Mons');
  assert.match(snapInvalid.localDateISO, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(snapInvalid.ianaTimezone, 'Asia/Ho_Chi_Minh');
  assert.ok(Number.isFinite(snapInvalid.hourDecimal));

  const builtBadDate = buildInstantForLocalDateTime('2026-99-99', 'xx:yy', 'Invalid/Zone');
  assert.equal(Number.isNaN(builtBadDate.getTime()), false);

  const builtBadTime = buildInstantForLocalDateTime('2026-09-27', '99:99', 'Asia/Ho_Chi_Minh');
  assert.equal(Number.isNaN(builtBadTime.getTime()), false);
  const snapBadTime = getLocalClockSnapshot(builtBadTime, 'Asia/Ho_Chi_Minh');
  assert.equal(snapBadTime.localDateISO, '2026-09-27');
  assert.equal(snapBadTime.localTimeDisplay, '08:00');

  assert.match(toISODateUTC(new Date(NaN)), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(Number.isNaN(parseISODateUTC('not-a-date').getTime()), false);
  assert.equal(Number.isNaN(parseISODateUTC('2026-02-31').getTime()), false);

  const seasonalBad = computeSeasonalContext('2026-02-31');
  assert.match(seasonalBad.localDateISO, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(['A', 'B', 'C'].includes(seasonalBad.sundayCycle));
  assert.ok([1, 2, 3, 4].includes(seasonalBad.psalterWeek));
});

test('Precedence engine tolerates corrupt CMS celebrations, overrides, and ranks without throwing', () => {
  const corruptCelebrations = [
    null,
    undefined,
    { id: 'broken-no-slug' },
    {
      id: 'cel-corrupt-no-translations',
      slug: 'corrupt-saint',
      calendarScope: 'VINCENTIAN_FAMILY',
      celebrationType: 'FIXED_DATE',
      fixedMonth: 9,
      fixedDay: 27,
      baseRankCode: 'UNKNOWN_RANK',
      liturgicalColor: 'WHITE',
      linkedSaintIds: undefined,
      translations: undefined,
    },
  ] as unknown as CelebrationRecord[];

  const corruptOverrides = [
    null,
    { branchCode: 'CM', celebrationId: 'cel-corrupt-no-translations', isSuppressed: false },
  ] as unknown as BranchOverrideRecord[];

  const corruptRanks = {
    WEEKDAY: null,
    BROKEN: { code: 'BROKEN' },
  } as unknown as Record<string, RankRuleRecord>;

  const resolved = resolveLiturgicalDay({
    instant: buildInstantForLocalDateTime('2026-09-27', '08:00', 'Asia/Ho_Chi_Minh'),
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: 'CM',
    celebrations: corruptCelebrations,
    branchOverrides: corruptOverrides,
    ranks: corruptRanks,
    languageCode: 'vi',
    includeBuiltInSanctorale: false,
  });

  assert.equal(resolved.localDateISO, '2026-09-27');
  assert.ok(resolved.primaryCelebration.title.length > 0);
  assert.ok(Array.isArray(resolved.primaryCelebration.linkedSaintIds));
  assert.ok(Array.isArray(resolved.availableOptions));
});

test('resolveLiturgicalDaySafe reports fallback state on Invalid Date or unexpected runtime throw', () => {
  const invalidInstantResult = resolveLiturgicalDaySafe({
    instant: new Date(NaN),
    ianaTimezone: 'Invalid/Timezone',
    branchCode: 'CM',
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode: 'vi',
  });
  assert.equal(invalidInstantResult.usedFallback, true);
  assert.ok(invalidInstantResult.error && invalidInstantResult.error.length > 0);
  assert.match(invalidInstantResult.day.localDateISO, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(invalidInstantResult.day.primaryCelebration.title.length > 0);

  // Force an unexpected getter throw inside resolveLiturgicalDay to verify catch-branch emergency fallback
  const hostileInput = {
    instant: new Date('2026-09-27T08:00:00Z'),
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: 'CM',
    get celebrations(): CelebrationRecord[] {
      throw new Error('Simulated corrupted CMS state');
    },
    branchOverrides: [],
    ranks: {},
    languageCode: 'vi',
  };
  const crashRecovered = resolveLiturgicalDaySafe(hostileInput);
  assert.equal(crashRecovered.usedFallback, true);
  assert.match(crashRecovered.error ?? '', /Simulated corrupted CMS state/);
  assert.equal(crashRecovered.day.primaryCelebration.slug, 'seasonal-default');
  assert.ok(crashRecovered.day.primaryCelebration.title.length > 0);

  const directFallback = buildFallbackLiturgicalDay({ languageCode: 'en' });
  assert.match(directFallback.localDateISO, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(directFallback.primaryCelebration.title.length > 0);
});

test('Catholic Liturgical Default Selection: Optional Memorials default to Seasonal Weekday across all seasons, Obligatory/Feast/Solemnity keep priority, and Lent/Dec 17-24 format Commemoration tabs', () => {
  // 1. Optional Memorials across Advent, Easter, and Ordinary Time MUST default to Seasonal Weekday
  const optionalDates: Array<[string, string]> = [
    ['2026-12-04', 'CM'], // Advent W1 Fri + St. John Damascene
    ['2026-12-09', 'CM'], // Advent W2 Wed + St. Juan Diego
    ['2026-04-28', 'CM'], // Easter W4 Tue + St. Gianna / St. Peter Chanel / St. Louis de Montfort
    ['2026-09-09', 'CM'], // Ordinary W23 Wed + Bl. Ozanam / Bl. Uffing / St. Peter Claver
  ];
  for (const [dateISO, branch] of optionalDates) {
    const day = resolveProductionDay(dateISO, branch, 'vi');
    assert.equal(
      day.primaryCelebration.slug,
      'seasonal-default',
      `${dateISO} (${branch}) with only Optional Memorial(s) must default to Seasonal Weekday`
    );
    assert.equal(day.availableOptions[0]?.optionType, 'SEASONAL_WEEKDAY');
    assert.ok(
      day.availableOptions.length >= 2,
      `${dateISO} (${branch}) must still offer Optional Memorial option(s) beside Seasonal Weekday`
    );
    assert.ok(
      day.availableOptions.slice(1).every((opt) => opt.rankCode === 'MEMORIAL_OPTIONAL'),
      `${dateISO} (${branch}) secondary options should be Optional Memorials`
    );
  }

  // 2. General Church Feasts/Obligatory Memorials and Branch Founder Solemnities keep automatic priority as default,
  //    while non-Founder Vincentian Saints (e.g. Jan 4 St. Elizabeth Ann Seton, May 9 St. Louise on CM) surface as secondary options
  const jan4 = resolveProductionDay('2027-01-04', 'CM', 'vi');
  assert.equal(jan4.primaryCelebration.slug, 'seasonal-default');
  assert.equal(jan4.availableOptions[0]?.optionType, 'SEASONAL_WEEKDAY');
  const setonOpt = jan4.availableOptions.find((o) => o.celebrationSlug === 'st-elizabeth-ann-seton');
  assert.ok(setonOpt);
  assert.equal(setonOpt.rankCode, 'MEMORIAL_OBLIGATORY');

  const dec3 = resolveProductionDay('2026-12-03', 'CM', 'vi');
  assert.equal(dec3.primaryCelebration.slug, 'st-francis-xavier');
  assert.equal(dec3.primaryCelebration.rankCode, 'FEAST');

  const may9Dc = resolveProductionDay('2026-05-09', 'DC', 'vi');
  assert.equal(may9Dc.primaryCelebration.slug, 'st-louise-de-marillac');
  assert.equal(may9Dc.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');

  const sep27Cm = resolveProductionDay('2026-09-27', 'CM', 'vi');
  assert.equal(sep27Cm.primaryCelebration.slug, 'st-vincent-de-paul');
  assert.equal(sep27Cm.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');

  const sep9Ssvp = resolveProductionDay('2026-09-09', 'SSVP', 'vi');
  assert.equal(sep9Ssvp.primaryCelebration.slug, 'bl-frederic-ozanam');
  assert.equal(sep9Ssvp.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');

  // 3. Lent & Dec 17-24 Commemoration Mode: Seasonal Violet Weekday locked as default + exact "+ Kỷ niệm [Tên Thánh] (Thêm lời nguyện)" label
  const commemorationDates: Array<[string, string]> = [
    ['2026-03-07', 'sts-perpetua-and-felicity'],
    ['2026-03-14', 'bl-giacomo-cusmano'],
    ['2026-12-18', 'bl-giulia-nemesia-valle'],
    ['2026-12-21', 'st-peter-canisius'],
  ];
  for (const [dateISO, expectedSlug] of commemorationDates) {
    const day = resolveProductionDay(dateISO, 'CM', 'vi');
    assert.equal(day.primaryCelebration.slug, 'seasonal-default');
    assert.equal(day.primaryCelebration.rankCode, 'PRIVILEGED_WEEKDAY');
    assert.equal(day.primaryCelebration.color, 'VIOLET');
    assert.equal(day.availableOptions[0]?.optionType, 'SEASONAL_WEEKDAY');
    const commOpt = day.availableOptions.find((o) => o.celebrationSlug === expectedSlug);
    assert.ok(commOpt, `${dateISO} must expose commemoration option for ${expectedSlug}`);
    assert.equal(commOpt.isCommemoration, true);
    assert.match(
      commOpt.label,
      /^\+ Kỷ niệm .+ \(Thêm lời nguyện\)$/,
      `${dateISO} commemoration tab label must match "+ Kỷ niệm [Tên Thánh] (Thêm lời nguyện)", got: ${commOpt.label}`
    );
  }
});

test('Canonical Christmas 2-week cycle (Octave + Before Epiphany Week 1 / After Epiphany Week 2) and Triduum Psalter Week 2 stay synchronized', () => {
  // Christmas Day (Dec 25) through Saturday after Christmas continues Psalter Week IV;
  // Week I starts on Holy Family Sunday (Dec 27, 2026) and continues through Before Epiphany.
  const dec25 = computeSeasonalContext('2026-12-25');
  assert.equal(dec25.season, 'CHRISTMAS');
  assert.equal(dec25.seasonWeek, 1);
  assert.equal(dec25.psalterWeek, 4);

  const dec26 = computeSeasonalContext('2026-12-26');
  assert.equal(dec26.season, 'CHRISTMAS');
  assert.equal(dec26.psalterWeek, 4);

  const dec27 = computeSeasonalContext('2026-12-27');
  assert.equal(dec27.season, 'CHRISTMAS');
  assert.equal(dec27.psalterWeek, 1);

  const dec31 = computeSeasonalContext('2026-12-31');
  assert.equal(dec31.season, 'CHRISTMAS');
  assert.equal(dec31.seasonWeek, 1);
  assert.equal(dec31.psalterWeek, 1);

  const jan1 = computeSeasonalContext('2026-01-01');
  assert.equal(jan1.season, 'CHRISTMAS');
  assert.equal(jan1.seasonWeek, 1);
  assert.equal(jan1.psalterWeek, 1);

  const jan2_2027 = computeSeasonalContext('2027-01-02');
  assert.equal(jan2_2027.season, 'CHRISTMAS');
  assert.equal(jan2_2027.seasonWeek, 1);
  assert.equal(jan2_2027.psalterWeek, 1);

  // After Epiphany through Baptism of the Lord (Jan 5–11 in 2026) -> Christmas Week 2, Psalter Week 2
  const jan5 = computeSeasonalContext('2026-01-05');
  assert.equal(jan5.season, 'CHRISTMAS');
  assert.equal(jan5.seasonWeek, 2);
  assert.equal(jan5.psalterWeek, 2);

  const jan11 = computeSeasonalContext('2026-01-11');
  assert.equal(jan11.season, 'CHRISTMAS');
  assert.equal(jan11.seasonWeek, 2);
  assert.equal(jan11.psalterWeek, 2);

  // Day after Baptism (Jan 12, 2026) -> Ordinary Time Week 1, Psalter Week 1
  const jan12 = computeSeasonalContext('2026-01-12');
  assert.equal(jan12.season, 'ORDINARY_1');
  assert.equal(jan12.seasonWeek, 1);
  assert.equal(jan12.psalterWeek, 1);

  // Paschal Triduum (Holy Thursday, Good Friday, Holy Saturday) -> Psalter Week 2 (matches Holy Week)
  for (const iso of ['2026-04-02', '2026-04-03', '2026-04-04']) {
    const triduum = computeSeasonalContext(iso);
    assert.equal(triduum.season, 'TRIDUUM');
    assert.equal(triduum.psalterWeek, 2);
  }
});


