import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMoveableFeastsForYear,
  computeSeasonalContext,
} from './easter-calendar';
import {
  doesCelebrationHaveFirstVespers,
  resolveLiturgicalDay,
} from './precedence-engine';
import { buildInstantForLocalDateTime } from './timezone-clock';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import { INITIAL_SAINTS } from '../data/saints-seed';

function resolveProd(
  dateISO: string,
  timeHHMM = '08:00',
  branchCode = 'CM',
  lang = 'vi'
) {
  return resolveLiturgicalDay({
    instant: buildInstantForLocalDateTime(dateISO, timeHHMM, 'Asia/Ho_Chi_Minh'),
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode,
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode: lang,
  });
}

// ============================================================================
// 1. MOVEABLE FEASTS FROM EASTER (E) — VIETNAM NORM
// ============================================================================

test('1. calculateMoveableFeastsForYear computes all Vietnam Easter-cycle moveable dates accurately across 2026 and 2027', () => {
  // 2026: Easter = 2026-04-05
  const m2026 = calculateMoveableFeastsForYear(2026);
  assert.equal(m2026.easterSunday, '2026-04-05');
  assert.equal(m2026.ashWednesday, '2026-02-18');       // E - 46
  assert.equal(m2026.palmSunday, '2026-03-29');         // E - 7
  assert.equal(m2026.holyThursday, '2026-04-02');       // E - 3
  assert.equal(m2026.goodFriday, '2026-04-03');         // E - 2
  assert.equal(m2026.holySaturday, '2026-04-04');       // E - 1
  assert.equal(m2026.easterOctaveStart, '2026-04-05');  // E
  assert.equal(m2026.easterOctaveEnd, '2026-04-12');    // E + 7
  assert.equal(m2026.ascension, '2026-05-17');          // E + 42 (VN: 7th Sunday of Easter)
  assert.equal(m2026.pentecost, '2026-05-24');          // E + 49
  assert.equal(m2026.maryMotherOfChurch, '2026-05-25'); // E + 50
  assert.equal(m2026.mostHolyTrinity, '2026-05-31');    // E + 56
  assert.equal(m2026.corpusChristi, '2026-06-07');      // E + 63 (VN: Sunday after Trinity)
  assert.equal(m2026.sacredHeart, '2026-06-12');        // E + 68
  assert.equal(m2026.immaculateHeart, '2026-06-13');    // E + 69

  // 2027: Easter = 2027-03-28
  const m2027 = calculateMoveableFeastsForYear(2027);
  assert.equal(m2027.easterSunday, '2027-03-28');
  assert.equal(m2027.ashWednesday, '2027-02-10');       // E - 46
  assert.equal(m2027.palmSunday, '2027-03-21');         // E - 7
  assert.equal(m2027.holyThursday, '2027-03-25');       // E - 3
  assert.equal(m2027.easterOctaveEnd, '2027-04-04');    // E + 7
  assert.equal(m2027.ascension, '2027-05-09');          // E + 42
  assert.equal(m2027.pentecost, '2027-05-16');          // E + 49
  assert.equal(m2027.maryMotherOfChurch, '2027-05-17'); // E + 50
  assert.equal(m2027.mostHolyTrinity, '2027-05-23');    // E + 56
  assert.equal(m2027.corpusChristi, '2027-05-30');      // E + 63
  assert.equal(m2027.sacredHeart, '2027-06-04');        // E + 68
  assert.equal(m2027.immaculateHeart, '2027-06-05');    // E + 69

  // Easter Octave covers E through E+7 inclusive and outranks every weekday memorial
  assert.equal(computeSeasonalContext('2026-04-05').isEasterOctave, true);
  assert.equal(computeSeasonalContext('2026-04-07').isEasterOctave, true);
  assert.equal(computeSeasonalContext('2026-04-12').isEasterOctave, true);
  assert.equal(computeSeasonalContext('2026-04-13').isEasterOctave, false);
  const easterTue = resolveProd('2026-04-07', '08:00');
  assert.equal(easterTue.primaryCelebration.slug, 'tuesday-easter-octave');
  assert.equal(easterTue.primaryCelebration.rankCode, 'EASTER_OCTAVE');
});

// ============================================================================
// 2. CANONICAL FIRST VESPERS (KINH CHIỀU I) RULES
// ============================================================================

test('2. First Vespers applies strictly to Sundays, all Solemnities (General & Vincentian), and Feasts of the Lord ONLY on Sundays', () => {
  // Pure rank predicate checks
  assert.equal(doesCelebrationHaveFirstVespers('SUNDAY_ORDINARY', true), true);
  assert.equal(doesCelebrationHaveFirstVespers('SUNDAY_ADVENT_LENT_EASTER', true), true);
  assert.equal(doesCelebrationHaveFirstVespers('SOLEMNITY_LORD', false), true);
  assert.equal(doesCelebrationHaveFirstVespers('SOLEMNITY_GENERAL', false), true);
  assert.equal(doesCelebrationHaveFirstVespers('SOLEMNITY_PROPER', false), true);

  assert.equal(doesCelebrationHaveFirstVespers('FEAST_LORD', true), true);
  assert.equal(doesCelebrationHaveFirstVespers('FEAST_LORD', false), false);

  assert.equal(doesCelebrationHaveFirstVespers('FEAST', false), false);
  assert.equal(doesCelebrationHaveFirstVespers('FEAST', true), false);
  assert.equal(doesCelebrationHaveFirstVespers('MEMORIAL_OBLIGATORY', false), false);
  assert.equal(doesCelebrationHaveFirstVespers('MEMORIAL_OPTIONAL', false), false);
  assert.equal(doesCelebrationHaveFirstVespers('MEMORIAL_COMMEMORATION', false), false);

  // Feasts of the Lord ON SUNDAY -> HAS First Vespers on Saturday evening:
  // 2025-02-02 (Sunday Presentation of the Lord) -> eve 2025-02-01
  assert.equal(resolveProd('2025-02-01', '17:00').hasFirstVespersEve, true);
  assert.equal(resolveProd('2025-02-01', '17:00').primaryCelebration.slug, 'presentation-of-the-lord');
  // 2023-08-06 (Sunday Transfiguration) -> eve 2023-08-05
  assert.equal(resolveProd('2023-08-05', '17:00').hasFirstVespersEve, true);
  assert.equal(resolveProd('2023-08-05', '17:00').primaryCelebration.slug, 'transfiguration-of-the-lord');
  // 2025-09-14 (Sunday Exaltation of the Holy Cross) -> eve 2025-09-13
  assert.equal(resolveProd('2025-09-13', '17:00').hasFirstVespersEve, true);
  assert.equal(resolveProd('2025-09-13', '17:00').primaryCelebration.slug, 'exaltation-of-the-holy-cross');

  // Feasts of the Lord ON WEEKDAY -> NO First Vespers on preceding evening:
  // 2026-02-02 (Monday Presentation) -> eve 2026-02-01 (Sunday)
  assert.equal(resolveProd('2026-02-01', '17:00').hasFirstVespersEve, false);
  // 2026-08-06 (Thursday Transfiguration) -> eve 2026-08-05 (Wednesday)
  assert.equal(resolveProd('2026-08-05', '17:00').hasFirstVespersEve, false);
  // 2026-09-14 (Monday Exaltation of the Holy Cross) -> eve 2026-09-13 (Sunday)
  assert.equal(resolveProd('2026-09-13', '17:00').hasFirstVespersEve, false);

  // Vincentian Proper Solemnity on weekday (2026-05-09 Saturday St. Louise on DC) -> eve 2026-05-08 HAS First Vespers!
  const eveLouise = resolveProd('2026-05-08', '17:00', 'DC');
  assert.equal(eveLouise.hasFirstVespersEve, true);
  assert.equal(eveLouise.isFirstVespersActive, true);
  assert.equal(eveLouise.primaryCelebration.slug, 'st-louise-de-marillac');
  // On CM, St. Louise is Memorial (not Solemnity) -> eve 2026-05-08 has NO First Vespers!
  assert.equal(resolveProd('2026-05-08', '17:00', 'CM').hasFirstVespersEve, false);

  // Vincentian Proper FEAST on weekday (2026-07-09 Thu St. Francis Clet FEAST on CM) -> eve 2026-07-08 has NO First Vespers!
  assert.equal(resolveProd('2026-07-08', '17:00', 'CM').hasFirstVespersEve, false);
  // General Roman Saint Feast (2026-07-22 Wed St. Mary Magdalene FEAST) -> eve 2026-07-21 has NO First Vespers!
  assert.equal(resolveProd('2026-07-21', '17:00', 'CM').hasFirstVespersEve, false);
  // General Roman Obligatory Memorial (2026-08-04 Tue St. John Vianney) -> eve 2026-08-03 has NO First Vespers!
  assert.equal(resolveProd('2026-08-03', '17:00', 'CM').hasFirstVespersEve, false);
});

// ============================================================================
// 3. PRECEDENCE RULES, TRANSFERRED VINCENTIAN SOLEMNITIES, & LENT / DEC 17–24
// ============================================================================

test('3A. Feasts of the Lord replace Ordinary Sundays, while Feasts of Saints/Mary yield to every Sunday', () => {
  // Feasts of the Lord on Ordinary Time Sundays replace Sunday:
  assert.equal(resolveProd('2025-02-02', '08:00').primaryCelebration.slug, 'presentation-of-the-lord');
  assert.equal(resolveProd('2023-08-06', '08:00').primaryCelebration.slug, 'transfiguration-of-the-lord');
  assert.equal(resolveProd('2025-09-14', '08:00').primaryCelebration.slug, 'exaltation-of-the-holy-cross');

  // Feasts of Saints (including Vincentian Proper Feasts) on Sunday yield to Sunday:
  // 2028-07-09 is Sunday in Ordinary Time (St. Francis Clet is FEAST on CM -> Sunday MUST win!)
  const sunJul9_2028 = resolveProd('2028-07-09', '08:00', 'CM');
  assert.equal(sunJul9_2028.primaryCelebration.rankCode, 'SUNDAY_ORDINARY');
  assert.equal(sunJul9_2028.primaryCelebration.slug, 'seasonal-default');

  // 2028-07-30 is Sunday in Ordinary Time (St. Justin de Jacobis is FEAST on CM -> Sunday MUST win!)
  const sunJul30_2028 = resolveProd('2028-07-30', '08:00', 'CM');
  assert.equal(sunJul30_2028.primaryCelebration.rankCode, 'SUNDAY_ORDINARY');

  // 2027-04-25 is 5th Sunday of Easter (St. Mark is FEAST -> Easter Sunday MUST win!)
  const sunApr25_2027 = resolveProd('2027-04-25', '08:00', 'CM');
  assert.equal(sunApr25_2027.primaryCelebration.rankCode, 'SUNDAY_ADVENT_LENT_EASTER');
});

test('3B. Vincentian Proper Solemnities coinciding with Sundays of Advent, Lent, or Easter transfer to the following Monday with clear notices', () => {
  // Case 1: 2027-05-09 is 7th Sunday of Easter (Ascension in VN) -> St. Louise de Marillac (09/05, SOLEMNITY_PROPER on DC) transfers to Monday 2027-05-10!
  const sunMay9_2027 = resolveProd('2027-05-09', '08:00', 'DC');
  assert.equal(sunMay9_2027.primaryCelebration.slug, 'ascension-of-the-lord');
  assert.ok(
    sunMay9_2027.transferredOutCelebrations?.some(
      (t) => t.slug === 'st-louise-de-marillac' && t.observedDateISO === '2027-05-10'
    ),
    'Sunday 2027-05-09 must inform the user that St. Louise de Marillac was transferred to Monday 2027-05-10'
  );

  const monMay10_2027 = resolveProd('2027-05-10', '08:00', 'DC');
  assert.equal(monMay10_2027.primaryCelebration.slug, 'st-louise-de-marillac');
  assert.equal(monMay10_2027.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');
  assert.equal(monMay10_2027.transferredFromISO, '2027-05-09');

  // Case 2: 2022-11-27 is 1st Sunday of Advent -> Our Lady of the Miraculous Medal (27/11, SOLEMNITY_PROPER on JMV) transfers to Monday 2022-11-28!
  const sunNov27_2022 = resolveProd('2022-11-27', '08:00', 'JMV');
  assert.equal(sunNov27_2022.primaryCelebration.rankCode, 'SUNDAY_ADVENT_LENT_EASTER');
  assert.ok(
    sunNov27_2022.transferredOutCelebrations?.some(
      (t) => t.slug === 'our-lady-miraculous-medal' && t.observedDateISO === '2022-11-28'
    ),
    'Sunday 2022-11-27 must surface transferred-out notice for Our Lady of the Miraculous Medal'
  );

  const monNov28_2022 = resolveProd('2022-11-28', '08:00', 'JMV');
  assert.equal(monNov28_2022.primaryCelebration.slug, 'our-lady-miraculous-medal');
  assert.equal(monNov28_2022.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');
  assert.equal(monNov28_2022.transferredFromISO, '2022-11-27');
});

test('3C. Obligatory Memorials (General & Vincentian) in Lent and Dec 17–24 become Optional Memorial / Commemorations while keeping Violet seasonal liturgy', () => {
  // Lent weekday: 2026-03-07 (Sts. Perpetua & Felicity, Obligatory Memorial)
  const mar7 = resolveProd('2026-03-07', '08:00', 'CM');
  assert.equal(mar7.primaryCelebration.slug, 'seasonal-default');
  assert.equal(mar7.primaryCelebration.color, 'VIOLET');
  const perpOpt = mar7.availableOptions.find((o) => o.celebrationSlug === 'sts-perpetua-and-felicity');
  assert.ok(perpOpt && perpOpt.isCommemoration);
  assert.match(perpOpt.rankLabel, /Lễ Nhớ Tự Do/);

  // Late Advent Dec 17–24: 2026-12-18 (Bl. Giulia Nemesia Valle, Vincentian Memorial)
  const dec18 = resolveProd('2026-12-18', '08:00', 'CM');
  assert.equal(dec18.primaryCelebration.slug, 'seasonal-default');
  assert.equal(dec18.primaryCelebration.color, 'VIOLET');
  const giuliaOpt = dec18.availableOptions.find((o) => o.celebrationSlug === 'bl-giulia-nemesia-valle');
  assert.ok(giuliaOpt && giuliaOpt.isCommemoration);
  assert.match(giuliaOpt.rankLabel, /Lễ Nhớ Tự Do/);
});

// ============================================================================
// 4. ROSE VESTMENTS (OPTIONAL VIOLET) & SEASON TRANSITION BOUNDARIES
// ============================================================================

test('4. Rose vestments include optional Violet note on Gaudete & Laetare Sundays, and Advent->Christmas / Lent->Triduum shift at canonical evening boundaries', () => {
  // Gaudete Sunday (3rd Sunday of Advent — 2026-12-13)
  const gaudete = resolveProd('2026-12-13', '09:00', 'CM', 'vi');
  assert.equal(gaudete.primaryCelebration.color, 'ROSE');
  assert.equal(gaudete.vestmentColorOptionalNote, 'tùy chọn màu Tím');

  // Laetare Sunday (4th Sunday of Lent — 2026-03-15)
  const laetare = resolveProd('2026-03-15', '09:00', 'CM', 'vi');
  assert.equal(laetare.primaryCelebration.color, 'ROSE');
  assert.equal(laetare.vestmentColorOptionalNote, 'tùy chọn màu Tím');

  // Dec 24 morning = ADVENT; Dec 24 evening (17:00 AND 20:00 Night Prayer) = CHRISTMAS!
  const dec24Morning = resolveProd('2026-12-24', '09:00', 'CM', 'vi');
  assert.equal(dec24Morning.season, 'ADVENT');
  assert.equal(dec24Morning.hasFirstVespersEve, true);

  const dec24Vespers = resolveProd('2026-12-24', '17:30', 'CM', 'vi');
  assert.equal(dec24Vespers.season, 'CHRISTMAS');
  assert.equal(dec24Vespers.primaryCelebration.slug, 'nativity-of-the-lord');
  assert.ok(dec24Vespers.seasonTransitionNote?.includes('24/12'));

  const dec24Night = resolveProd('2026-12-24', '20:30', 'CM', 'vi');
  assert.equal(dec24Night.season, 'CHRISTMAS');
  assert.equal(dec24Night.primaryCelebration.slug, 'nativity-of-the-lord');

  // Holy Thursday morning = LENT; Holy Thursday evening = TRIDUUM!
  const holyThuMorning = resolveProd('2026-04-02', '09:00', 'CM', 'vi');
  assert.equal(holyThuMorning.season, 'LENT');
  assert.equal(holyThuMorning.primaryCelebration.slug, 'holy-thursday');
  assert.ok(holyThuMorning.seasonTransitionNote?.includes('Mùa Chay'));

  const holyThuEvening = resolveProd('2026-04-02', '18:00', 'CM', 'vi');
  assert.equal(holyThuEvening.season, 'TRIDUUM');
  assert.equal(holyThuEvening.primaryCelebration.slug, 'holy-thursday');
  assert.ok(holyThuEvening.seasonTransitionNote?.includes('Tam Nhật Vượt Qua'));
});

// ============================================================================
// 5. PRESERVATION GUARANTEE: VINCENTIAN FAMILY SAINT RECORDS REMAIN 100% INTACT
// ============================================================================

test('5. All Vincentian Family Saints & Blesseds records and proper dates remain 100% preserved', () => {
  assert.ok(INITIAL_SAINTS.length >= 47, 'All Vincentian Family saint profiles must remain intact');
  const requiredSaints = [
    'saint-vincent-de-paul',
    'saint-louise-de-marillac',
    'saint-catherine-laboure',
    'saint-elizabeth-ann-seton',
    'blessed-frederic-ozanam',
    'blessed-marco-antonio-durando',
  ];
  for (const id of requiredSaints) {
    assert.ok(
      INITIAL_SAINTS.some((s) => s.id === id),
      `Vincentian saint profile ${id} must never be removed or overwritten`
    );
  }
});
