import type {
  CommonOfSaintsCode,
  LiturgicalColor,
  StructuredLiturgyBlock,
} from './liturgy';

export type CanonizationRank = 'SAINT' | 'BLESSED' | 'VENERABLE' | 'SERVANT_OF_GOD';
export type BookCategory =
  | 'COSTE_LETTERS'
  | 'COSTE_CONFERENCES'
  | 'CONSTITUTIONS'
  | 'LOUISE_WRITINGS'
  | 'SPIRITUALITY';
export type ConferenceCode = 'ASPAC' | 'COVIAM' | 'CLAPVI' | 'CEVIM' | 'NCV';
export type ProvinceType = 'GENERAL_CURIA' | 'PROVINCE' | 'VICE_PROVINCE' | 'REGION' | 'MISSION';
export type BuiltInPrayerCategory =
  | 'DAILY_PRAYER'
  | 'MIRACULOUS_MEDAL_NOVENA'
  | 'LITANY'
  | 'COMMUNITY_RITE';

export type PrayerCategory = BuiltInPrayerCategory | (string & {});

export interface PrayerCategoryRecord {
  id: string;
  slug: string;
  slugsByLang?: Record<string, string>;
  sortOrder: number;
  translations: Record<
    string,
    {
      name: string;
      description?: string;
    }
  >;
}

/**
 * Proper Liturgy of the Hours fields stored directly on a unified VincentianSaintRecord.
 * Syncs automatically into the Liturgy of the Hours slot override layer.
 */
export interface SaintLiturgyHoursProper {
  invitatoryAntiphonByLang?: Record<string, string>;
  hymnByLang?: Record<string, string>;
  morningAntiphonByLang?: Record<string, string>;
  eveningAntiphonByLang?: Record<string, string>;
  reading2Citation?: string;
  reading2ByLang?: Record<string, string>;
  responsory2ByLang?: Record<string, string>;
  intercessionsByLang?: Record<string, string>;
  collectByLang?: Record<string, string>;
}

/**
 * Proper Vincentian Missal (Sách Lễ Vinh Sơn) fields stored directly on a unified VincentianSaintRecord.
 * Supports sanitized rich HTML (including liturgical red rubrics) and automatic Common of Saints fallback.
 */
export interface SaintMissalProper {
  commonFallback?: CommonOfSaintsCode;
  entranceAntiphonCitation?: string;
  entranceAntiphonByLang?: Record<string, string>;
  collectByLang?: Record<string, string>;
  firstReadingCitation?: string;
  firstReadingIntroByLang?: Record<string, string>;
  firstReadingByLang?: Record<string, string>;
  responsorialPsalmCitation?: string;
  responsorialPsalmResponseByLang?: Record<string, string>;
  responsorialPsalmByLang?: Record<string, string>;
  secondReadingCitation?: string;
  secondReadingIntroByLang?: Record<string, string>;
  secondReadingByLang?: Record<string, string>;
  gospelAcclamationCitation?: string;
  gospelAcclamationByLang?: Record<string, string>;
  gospelCitation?: string;
  gospelIntroByLang?: Record<string, string>;
  gospelByLang?: Record<string, string>;
  prayerOverOfferingsByLang?: Record<string, string>;
  prefaceTitleByLang?: Record<string, string>;
  prefaceByLang?: Record<string, string>;
  communionAntiphonCitation?: string;
  communionAntiphonByLang?: Record<string, string>;
  prayerAfterCommunionByLang?: Record<string, string>;
}

export interface SaintProfile {
  id: string;
  slug: string;
  slugsByLang?: Record<string, string>;
  canonizationRank: CanonizationRank;
  branchCode: string;
  countryCode: string;
  feastMonth: number;
  feastDay: number;
  birthYear?: number;
  deathYear?: number;
  canonizationOrBeatificationYear?: number;
  celebrationSlug?: string;
  /** Unified liturgical rank code (SOLEMNITY | FEAST | OBL_MEMORIAL | OPT_MEMORIAL) synced to Hours & Missal */
  liturgicalRankCode?: string;
  /** Unified liturgical vestment color (WHITE | RED | VIOLET | GREEN) synced to Hours & Missal */
  liturgicalColor?: LiturgicalColor;
  /** Default Common of Saints for automatic Hours & Missal inheritance */
  commonOfSaints?: CommonOfSaintsCode;
  portraitUrl?: string;
  translations: Record<
    string,
    {
      fullName: string;
      religiousTitle: string;
      countryName: string;
      famousQuote: string;
      shortBio: string;
      fullBiography: string;
    }
  >;
  /** Sub-record 2: Proper Liturgy of the Hours overrides */
  liturgyHours?: SaintLiturgyHoursProper;
  /** Sub-record 3: Proper Vincentian Missal (Sách Lễ Vinh Sơn) texts */
  missal?: SaintMissalProper;
}

/** Semantic Single Source of Truth alias for unified Heritage + Hours + Missal records */
export type VincentianSaintRecord = SaintProfile;

export interface LibraryFootnote {
  id: string; // marker id as typed in content, e.g. "1", "2", "a"
  text: string;
}

export interface LibraryChapter {
  id: string;
  chapterNumber: number;
  chapterCode: string;
  translations: Record<
    string,
    {
      title: string;
      contentMarkdown: string;
      footnotes?: LibraryFootnote[];
    }
  >;
}

export interface LibraryBook {
  id: string;
  slug: string;
  category: BookCategory;
  publicationYear?: number;
  coverUrl?: string;
  translations: Record<
    string,
    {
      title: string;
      subtitle: string;
      authorDisplay: string;
      description: string;
      translator?: string;
      publisher?: string;
    }
  >;
  chapters: LibraryChapter[];
  updatedAt?: string;
}

export interface SuperiorGeneralAssemblyItem {
  number: number;
  year: number;
  location: string;
  sessionNoteByLang?: Record<string, string>;
  themeByLang?: Record<string, string>;
  summaryByLang?: Record<string, string>;
}

export interface SuperiorGeneralProfile {
  id: string;
  orderNumber: number;
  termStartYear: number;
  termEndYear: number | null;
  isCurrent?: boolean;
  portraitUrl?: string;
  birthYear?: number;
  deathYear?: number;
  birthDate?: string;
  deathDate?: string;
  perpetualVowsDate?: string;
  ordinationDate?: string;
  nationalityCode: string;
  generalAssemblies: SuperiorGeneralAssemblyItem[];
  translations: Record<
    string,
    {
      fullName: string;
      birthPlace?: string;
      education?: string;
      summaryBio: string;
      pastoralLetters: { title: string; year: number; excerpt: string }[];
    }
  >;
}

export interface GlobalProvinceItem {
  id: string;
  conferenceCode: ConferenceCode;
  branchCode: string;
  provinceType: ProvinceType;
  countries: string[];
  headquartersCity: string;
  address: string;
  lat: number;
  lng: number;
  websiteUrl: string;
  translations: Record<
    string,
    {
      name: string;
      ministryFields: string;
    }
  >;
}

export interface VincentianPrayerItem {
  id: string;
  slug: string;
  slugsByLang?: Record<string, string>;
  /** Stable dynamic category ID (`null` when uncategorized) */
  categoryId?: string | null;
  /** Legacy/mirrored category ID kept in sync with `categoryId` (`null` when uncategorized) */
  category: PrayerCategory | null;
  branchCode?: string;
  translations: Record<
    string,
    {
      title: string;
      rubricInstruction?: string;
      blocks: StructuredLiturgyBlock[];
    }
  >;
}

export interface ReadingBookmarkRecord {
  id: string; // `${bookId}__${chapterId}`
  bookId: string;
  chapterId: string;
  scrollPercentage: number;
  note: string;
  updatedAt: string;
}
