import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInstantForLocalDateTime,
  getLocalClockSnapshot,
  resolveLiturgicalHourFromTime,
} from './timezone-clock';
import {
  calculateBaptismOfLordUTC,
  calculateEasterSundayUTC,
  calculateEpiphanyVietnamUTC,
  calculateFirstAdventSundayUTC,
  calculateHolyFamilyUTC,
  computeSeasonalContext,
  toISODateUTC,
} from './easter-calendar';
import { getVietnameseTetDay } from './lunar-tet';
import { resolveLiturgicalDay } from './precedence-engine';
import { INITIAL_CELEBRATIONS, INITIAL_OVERRIDES, INITIAL_RANKS } from '../data/liturgy-seed';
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

  // JMV branch: Our Lady of the Miraculous Medal (Nov 27) = Solemnity Proper, St. Catherine Labouré (Nov 28) = Feast!
  const jmvNov27 = resolveProductionDay('2026-11-27', 'JMV', 'vi');
  assert.equal(jmvNov27.primaryCelebration.slug, 'our-lady-miraculous-medal');
  assert.equal(jmvNov27.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');

  const jmvNov28 = resolveProductionDay('2026-11-28', 'JMV', 'vi');
  assert.equal(jmvNov28.primaryCelebration.slug, 'st-catherine-laboure');
  assert.equal(jmvNov28.primaryCelebration.rankCode, 'FEAST');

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
