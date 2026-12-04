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

export interface StructuredLiturgyBlock {
  type: 'rubric' | 'antiphon' | 'verse' | 'response' | 'paragraph' | 'doxology';
  role?: ChoirRole;
  label?: string;
  stanza?: number;
  text?: string;
  lines?: string[];
  leader?: string;
  people?: string;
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
  optionType: 'PROPER_CONGREGATION' | 'SEASONAL_WEEKDAY' | 'GENERAL_MEMORIAL';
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
  activeHour: LiturgicalHourType;
  isFirstVespersActive: boolean;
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
  /** Calendar provenance badge (e.g., "Lịch Riêng Việt Nam", "Lịch Riêng Gia Đình Vinh Sơn", "Lịch Chung Rôma") */
  calendarSourceLabel?: string;
  /** Original fixed month/day for KPV Sanctorale lookup (especially when canonically transferred) */
  sourceMonth?: number;
  sourceDay?: number;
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

export interface HourSectionItem {
  id: string;
  titleByLang: Record<string, string>;
  citation?: string;
  blocksByLang: Record<string, StructuredLiturgyBlock[]>;
}

export type HoursContentBundle = Record<
  string, // celebrationSlug or 'DEFAULT_PSALTER'
  Partial<Record<LiturgicalHourType, HourSectionItem[]>>
>;

export interface MassReadingItem {
  id: string;
  partType:
    | 'ENTRANCE_ANTIPHON'
    | 'FIRST_READING'
    | 'RESPONSORIAL_PSALM'
    | 'SECOND_READING'
    | 'GOSPEL_ACCLAMATION'
    | 'GOSPEL';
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
