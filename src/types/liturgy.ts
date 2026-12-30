export type LiturgicalColor = 'GREEN' | 'WHITE' | 'RED' | 'VIOLET' | 'ROSE' | 'BLACK';

export type LiturgicalHourType =
  | 'OFFICE_OF_READINGS'
  | 'MORNING_PRAYER'
  | 'MIDDAY_TERCE'
  | 'MIDDAY_SEXT'
  | 'MIDDAY_NONE'
  | 'EVENING_PRAYER_1'
  | 'EVENING_PRAYER_2'
  | 'NIGHT_PRAYER';

export type LiturgicalSeasonCode =
  | 'ADVENT'
  | 'CHRISTMAS'
  | 'ORDINARY_1'
  | 'LENT'
  | 'TRIDUUM'
  | 'EASTER'
  | 'ORDINARY_2';

export type ChoirRole = 'PRESIDER' | 'CONGREGATION' | 'CHOIR_1' | 'CHOIR_2' | 'ALL' | 'READER';

export interface PsalmMetadataHeader {
  psalmTitle?: string;
  psalmSubtitle?: string;
  psalmEpigraph?: string;
}

export interface StructuredLiturgyBlock {
  type: 'rubric' | 'antiphon' | 'verse' | 'response' | 'paragraph' | 'doxology';
  role?: ChoirRole;
  label?: string;
  stanza?: number;
  text?: string;
  /** Optional sanitized rich HTML created by the Admin WYSIWYG editor (rendered via AST SafeRichTextRenderer) */
  html?: string;
  lines?: string[];
  leader?: string;
  people?: string;
  /** Optional structured Psalm/Canticle metadata header fields */
  psalmTitle?: string;
  psalmSubtitle?: string;
  psalmEpigraph?: string;
}

export interface RankRuleRecord {
  code: string;
  precedenceWeight: number;
  hasFirstVespers: boolean;
  hasSecondReading: boolean;
  hasGloria: boolean;
  hasCredo: boolean;
  labels: Record<string, string>;
}

export interface VincentianBranch {
  code: string;
  accentHex: string;
  sortOrder: number;
  isActive: boolean;
  translations: Record<
    string,
    {
      name: string;
      shortName: string;
      description: string;
    }
  >;
}

export interface CelebrationRecord {
  id: string;
  slug: string;
  calendarScope: 'GENERAL_ROMAN' | 'VINCENTIAN_FAMILY' | 'BRANCH_SPECIFIC' | 'LOCAL';
  celebrationType: 'FIXED_DATE' | 'MOVEABLE' | 'WEEKDAY_SEASONAL';
  fixedMonth?: number;
  fixedDay?: number;
  moveableFormula?: string;
  baseRankCode: string;
  liturgicalColor: LiturgicalColor;
  linkedSaintIds: string[];
  /** Optional canonical metadata for Vietnam Proper & transfer rules */
  isVietnamProper?: boolean;
  transferRule?: 'SOLEMNITY_STANDARD' | 'ST_JOSEPH' | 'ANNUNCIATION' | 'NONE';
  /** Optional alternate feast dates configurable by Admin (e.g. Bl. Contardo Ferrini: 20/10, 17/10, 26/10) */
  optionalDates?: Array<{ month: number; day: number; note?: string }>;
  translations: Record<
    string,
    {
      title: string;
      subtitle?: string;
      shortNote?: string;
    }
  >;
}

export interface BranchOverrideRecord {
  id: string;
  branchCode: string;
  celebrationId: string;
  overrideRankCode: string;
  overrideColor?: LiturgicalColor;
  isObligatory: boolean;
  isSuppressed: boolean;
  customPrecedenceBoost: number;
}

export interface InDayLiturgicalOption {
  optionId: string;
  optionType:
    | 'PROPER_CONGREGATION'
    | 'SEASONAL_WEEKDAY'
    | 'GENERAL_MEMORIAL'
    | 'VIETNAM_TRADITIONAL';
  label: string;
  celebrationId: string;
  celebrationSlug: string;
  title: string;
  subtitle?: string;
  rankCode: string;
  rankLabel: string;
  liturgicalColor: LiturgicalColor;
  linkedSaintIds: string[];
  isCommemoration?: boolean;
  sourceMonth?: number;
  sourceDay?: number;
}

export interface ResolvedLiturgicalDay {
  localDateISO: string;
  localTimeDisplay: string;
  ianaTimezone: string;
  branchCode?: string;
  activeHour: LiturgicalHourType;
  isFirstVespersActive: boolean;
  /** True on every Saturday and every Eve of a Solemnity (whenever tomorrow has First Vespers and outranks/equals today), regardless of current time of day. */
  hasFirstVespersEve?: boolean;
  /** Tomorrow's liturgical context used whenever Kinh Chiều I (EVENING_PRAYER_1) is viewed. */
  firstVespersContext?: {
    localDateISO: string;
    season: LiturgicalSeasonCode;
    seasonWeek: number;
    psalterWeek: 1 | 2 | 3 | 4;
    sundayCycle: 'A' | 'B' | 'C';
    weekdayCycle: 'ODD' | 'EVEN';
    alleluiaEnabled: boolean;
    celebration: ResolvedLiturgicalDay['primaryCelebration'];
    calendarSourceLabel?: string;
    sourceMonth?: number;
    sourceDay?: number;
  };
  /** Today's own seasonal/day context preserved when First Vespers shifts top-level fields to tomorrow after 16:30. */
  todayOwnContext?: {
    season: LiturgicalSeasonCode;
    seasonWeek: number;
    psalterWeek: 1 | 2 | 3 | 4;
    celebration: ResolvedLiturgicalDay['primaryCelebration'];
    calendarSourceLabel?: string;
    sourceMonth?: number;
    sourceDay?: number;
  };
  season: LiturgicalSeasonCode;
  seasonWeek: number;
  psalterWeek: 1 | 2 | 3 | 4;
  sundayCycle: 'A' | 'B' | 'C';
  weekdayCycle: 'ODD' | 'EVEN';
  alleluiaEnabled: boolean;
  hasSecondReading: boolean;
  hasGloria?: boolean;
  hasCredo?: boolean;
  /** Underlying seasonal day description (e.g., "Thứ Năm Tuần I Mùa Vọng") when a Feast/Memorial overrides a weekday */
  seasonalContextTitle?: string;
  /** ISO date YYYY-MM-DD from which a Solemnity was canonically transferred, if applicable */
  transferredFromISO?: string;
  /** Solemnities normally fixed on this date that were canonically transferred away (e.g. Vincentian Solemnity coinciding with a Sunday of Advent/Lent/Easter) */
  transferredOutCelebrations?: Array<{
    id: string;
    slug: string;
    title: string;
    observedDateISO: string;
    reason: string;
  }>;
  /** Optional vestment color rubric note (e.g. "có thể dùng màu Tím" on Rose Sundays: Advent III & Lent IV) */
  vestmentColorOptionalNote?: string;
  /** Canonical season boundary note (e.g. Dec 24 evening Advent -> Christmas; Holy Thursday evening Lent -> Triduum) */
  seasonTransitionNote?: string;
  /** Calendar provenance badge (e.g., "Lịch Riêng Việt Nam", "Lịch Riêng Gia Đình Vinh Sơn", "Lịch Chung Rôma") */
  calendarSourceLabel?: string;
  /** Original fixed month/day for KPV Sanctorale lookup (especially when canonically transferred) */
  sourceMonth?: number;
  sourceDay?: number;
  /** Vietnamese Lunar Calendar date (UTC+7 / Asia/Ho_Chi_Minh) for traditional Vietnamese Church observances */
  vietnameseLunarDate?: {
    day: number;
    month: number;
    year: number;
    isLeapMonth: boolean;
    canChiYearVi: string;
    labelVi: string;
    isTetEve: boolean;
    isTraditionalDay: boolean;
  };
  primaryCelebration: {
    id: string;
    slug: string;
    title: string;
    subtitle?: string;
    rankCode: string;
    rankLabel: string;
    color: LiturgicalColor;
    linkedSaintIds: string[];
  };
  availableOptions: InDayLiturgicalOption[];
  /** Secondary Vincentian celebrations coinciding with a higher-precedence Solemnity/Sunday/Ash Wednesday/Holy Week (e.g. Mar 19 Bl. Matilde Téllez Robles under St. Joseph) */
  coincidingCommemorations?: InDayLiturgicalOption[];
}

export interface PsalmodyClosingMeta {
  /** Suppress repeating the opening antiphon at the end of this section (Psalms 1 & 2 in Single-Antiphon Midday mode). */
  suppressClosingAntiphon?: boolean;
  /** Explicit closing antiphon to append after the final Doxology (final Psalm in Single-Antiphon Midday mode). */
  explicitClosingAntiphonByLang?: Record<string, { label: string; text: string }>;
  /** Treat all verses/segments inside this section as ONE continuous psalm unit with only ONE Doxology at the very end. */
  keepAsSingleUnit?: boolean;
  /**
   * When a single section contains multiple official psalm divisions (e.g., Tv 117 I/II/III or Tv 7 I/II)
   * rendered under Single-Antiphon Midday mode: emit Doxology at the end of each division, suppress closing
   * antiphon on non-final divisions, and emit `explicitClosingAntiphonByLang` only after the very last division.
   */
  singleAntiphonAcrossSubUnits?: boolean;
}

export type LanguageCode = 'vi' | 'en' | 'fr' | 'es' | 'it';

/**
 * Optional 2-year Biblical lectionary cycle for Office of Readings (GILH §145).
 * Canonical default across all 5 languages is the single-year fixed cycle (`undefined`),
 * while `yearCycle?: 'I' | 'II'` supports optional Year I (odd) / Year II (even) readings.
 */
export type OorYearCycle = 'I' | 'II';

export interface HourSectionItem {
  id: string;
  titleByLang: Record<string, string>;
  citation?: string;
  blocksByLang: Record<string, StructuredLiturgyBlock[]>;
  psalmodyClosing?: PsalmodyClosingMeta;
  /** Optional structured Psalm/Canticle header metadata (per language or flat fallback) */
  psalmMetaByLang?: Record<string, PsalmMetadataHeader>;
  psalmTitle?: string;
  psalmSubtitle?: string;
  psalmEpigraph?: string;
  /** Optional Psalm-prayer text (flat fallback or per-language override; never auto-populated for VI) */
  psalmPrayer?: string;
  psalmPrayerByLang?: Partial<Record<LanguageCode, string>>;
  /** Optional 2-year OOR lectionary cycle marker ('I' | 'II'); omitted in canonical single-year default */
  yearCycle?: OorYearCycle;
  /** Optional alternative prayer variants (e.g. Mẫu 1 / Mẫu 2 Collects from commons.json) */
  alternativeVariants?: Array<{
    label: string;
    blocksByLang: Record<string, StructuredLiturgyBlock[]>;
  }>;
}

export type HoursContentBundle = Record<
  string, // celebrationSlug or 'DEFAULT_PSALTER'
  Partial<Record<LiturgicalHourType, HourSectionItem[]>>
>;

/**
 * 11 canonical independent liturgical slots for Slot-Based Inheritance Architecture.
 */
export type LiturgicalSlotId =
  | 'slot_invitatory'
  | 'slot_hymn'
  | 'slot_psalmody'
  | 'slot_reading_1'
  | 'slot_responsory_1'
  | 'slot_reading_2'
  | 'slot_responsory_2'
  | 'slot_te_deum'
  | 'slot_gospel_canticle'
  | 'slot_intercessions'
  | 'slot_prayer';

/**
 * 9 canonical Common of Saints slugs matching public/data/kpv-book/commons.json.
 */
export type CommonOfSaintsCode =
  | 'THANH_TU_DAO'
  | 'THANH_MUC_TU'
  | 'THANH_TIEN_SI'
  | 'THANH_TRINH_NU'
  | 'THANH_NAM'
  | 'THANH_NU'
  | 'DUC_MARIA'
  | 'THANH_TONG_DO'
  | 'CUNG_HIEN';

/**
 * 4-Layer Inheritance Hierarchy + Common of Saints Buffer.
 */
export type LiturgicalLayerKind =
  | 'PSALTER_BASE'
  | 'SEASONAL'
  | 'COMMON_OF_SAINTS'
  | 'GENERAL_FEAST'
  | 'VINCENTIAN_FEAST';

/**
 * Sparse override value for a single liturgical slot.
 * Only non-empty fields are persisted so Firestore payloads stay minimal.
 */
export interface SlotContentOverride {
  /** Editable liturgical markup text per language (vi, en, fr, es, it, la) */
  textByLang?: Record<string, string>;
  /** Optional scripture or patristic citation (e.g., "Rm 12,1-2" or "Thư thánh Vinh Sơn...") */
  citation?: string;
  /** Invitatory Psalm preference for slot_invitatory ('94' | '99' | '66' | '23') */
  invitatoryPsalmId?: '94' | '99' | '66' | '23';
  /** Explicit Te Deum toggle for slot_te_deum (Office of Readings); undefined = inherit */
  teDeumEnabled?: boolean;
}

export type HourSlotsOverrideMap = Partial<Record<LiturgicalSlotId, SlotContentOverride>>;

export type LayerHoursSlotMap = Partial<Record<LiturgicalHourType, HourSlotsOverrideMap>>;

/**
 * Sparse map keyed by canonical layer key:
 * - Layer 1 (Psalter Base):   `psalter:w1-d0` .. `psalter:w4-d6` (d0=Sun..d6=Sat)
 * - Layer 2 (Seasonal):       `season:ADVENT` | `season:CHRISTMAS` | `season:LENT` | `season:TRIDUUM` | `season:EASTER` | `season:ORDINARY`
 * - Buffer  (Common Saints):  `common:THANH_MUC_TU` .. etc.
 * - Layer 3 (Church Feast):   `feast:<celebrationSlug>`
 * - Layer 4 (Vincentian):     `vincentian:<celebrationSlug>`
 */
export type HourSlotOverridesBundle = Record<string, LayerHoursSlotMap>;

export interface MassReadingItem {
  id: string;
  partType:
    | 'ENTRANCE_ANTIPHON'
    | 'FIRST_READING'
    | 'RESPONSORIAL_PSALM'
    | 'SECOND_READING'
    | 'GOSPEL_ACCLAMATION'
    | 'GOSPEL'
    | 'COMMUNION_ANTIPHON';
  labelByLang: Record<string, string>;
  citationByLang: Record<string, string>;
  rubricIntroByLang?: Record<string, string>;
  psalmResponseByLang?: Record<string, string>;
  acclamationVerseByLang?: Record<string, string>;
  blocksByLang: Record<string, StructuredLiturgyBlock[]>;
}

export type MassContentBundle = Record<string, MassReadingItem[]>; // celebrationSlug or 'SEASONAL_DEFAULT'

export interface LanguageItem {
  code: string;
  name: string;
  nativeName: string;
  isActive: boolean;
}

export interface CustomFontConfig {
  slug: string;
  displayName: string;
  fontFamily: string;
  category: 'SERIF' | 'SANS' | 'ACCESSIBLE_LARGE';
  fontUrl?: string;
}

export interface ModuleVisibilityConfig {
  liturgyHours: boolean;
  massReadings: boolean;
  heritageLibrary: boolean;
  heritageSaints: boolean;
  heritageSuperiors: boolean;
  heritageProvinces: boolean;
  vincentianPrayers: boolean;
}

export interface StudioPreferences {
  branchCode: string;
  primaryLanguage: string;
  bilingualEnabled: boolean;
  secondaryLanguage: string;
  bilingualLayout: 'SPLIT' | 'INTERLEAVED';
  themePresetSlug: 'pure-light' | 'warm-sepia' | 'soft-dark' | 'oled-black';
  syncLiturgicalAccent: boolean;
  manualAccentColor: LiturgicalColor;
  readingLayout: 'FOCUS' | 'CHOIR' | 'STUDY';
  fontSlug: string;
  fontSizePx: number;
  lineHeight: number;
  showRubrics: boolean;
}
