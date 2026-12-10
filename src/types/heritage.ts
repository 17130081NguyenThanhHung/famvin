import type { StructuredLiturgyBlock } from './liturgy';

export type CanonizationRank = 'SAINT' | 'BLESSED' | 'VENERABLE' | 'SERVANT_OF_GOD';
export type BookCategory =
  | 'COSTE_LETTERS'
  | 'COSTE_CONFERENCES'
  | 'CONSTITUTIONS'
  | 'LOUISE_WRITINGS'
  | 'SPIRITUALITY';
export type ConferenceCode = 'ASPAC' | 'COVIAM' | 'CLAPVI' | 'CEVIM' | 'NCV';
export type ProvinceType = 'GENERAL_CURIA' | 'PROVINCE' | 'VICE_PROVINCE' | 'REGION' | 'MISSION';
export type PrayerCategory =
  | 'DAILY_PRAYER'
  | 'MIRACULOUS_MEDAL_NOVENA'
  | 'LITANY'
  | 'COMMUNITY_RITE';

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
    }
  >;
  chapters: LibraryChapter[];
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
  category: PrayerCategory;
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
