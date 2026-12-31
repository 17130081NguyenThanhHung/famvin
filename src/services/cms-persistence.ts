import type {
  BranchOverrideRecord,
  CelebrationRecord,
  CommonOfSaintsCode,
  CustomFontConfig,
  HoursContentBundle,
  HourSlotOverridesBundle,
  LanguageItem,
  LiturgicalHourType,
  MassContentBundle,
  ModuleVisibilityConfig,
  RankRuleRecord,
  VincentianBranch,
} from '../types/liturgy';
import type {
  GlobalProvinceItem,
  LibraryBook,
  PrayerCategoryRecord,
  SaintProfile,
  SuperiorGeneralProfile,
  VincentianPrayerItem,
} from '../types/heritage';
import { mergeCanonicalRanks } from '../data/roman-vietnam-sanctorale';
import { mergeUiTranslationsWithBrandMigration } from '../lib/brand-title';
import { sanitizePrayersForWebReader } from '../lib/prayer-text-cleaner';
import { cleanSaintBioHtml, cleanSaintBioPlainText } from '../lib/rich-text-sanitizer';
import { mergeSuperiorsWithEnrichedDefaults } from './superiors-profile';
import { mergeSaintsWithEnrichedDefaults } from './saints-enrichment';
import {
  sanitizeCelebrationCommonRefs,
  sanitizeHourSlotOverrides,
} from './liturgical-slot-inheritance';
import {
  sanitizePageBannersBundle,
  type PageBannersBundle,
} from './page-banners';
import { isVincentianProperCelebration } from './vincentian-calendar-audit';
import { DATA_SCHEMA_VERSION, needsDataSchemaUpgrade } from './data-schema-version';
import { deleteUnifiedVincentianSaintFromCms } from './vincentian-saint-sync';
import {
  DEFAULT_PRAYER_CATEGORIES,
  deletePrayerCategoryPreservingPrayers,
  makePrayerCategoryDeletionId,
  sanitizePrayerCategories,
} from './prayer-categories';
import { sanitizeBrandingSettings, type BrandingSettings } from './branding';

export const CURRENT_CATALOG_REVISION = 5;

/**
 * Legacy CM/DC elevation overrides retired in Catalog Revision 5 when standardizing
 * branch solemnities strictly to each branch's Founder (St. Vincent 27/09 for CM,
 * St. Louise 09/05 for DC). Stripped once during < 5 -> 5 migration so future custom
 * Admin overrides added at catalogRevision >= 5 are preserved.
 */
const V5_REMOVED_LEGACY_OVERRIDE_IDS: ReadonlySet<string> = new Set([
  'ov-cm-paul',
  'ov-cm-medal',
  'ov-cm-louise',
  'ov-cm-clet-jul',
  'ov-cm-jacobis',
  'ov-cm-perboyre',
  'ov-dc-vincent',
  'ov-dc-medal',
  'ov-dc-catherine',
]);

/**
 * Built-in default prayers restored during the one-time Catalog Revision (< 4 -> 4) upgrade so
 * existing Firestore/IndexedDB snapshots recover all 7 hidden default prayers without overwriting
 * any existing CMS prayer. Any deletion performed at catalogRevision >= 4 remains permanently deleted.
 */
const V4_RESTORED_DEFAULT_PRAYER_IDS: ReadonlySet<string> = new Set([
  'prayer-booklet-evening-thanksgiving',
  'prayer-booklet-da-pacem',
  'prayer-booklet-office-chants',
  'prayer-vocation-daily',
  'prayer-miraculous-medal-novena',
  'prayer-litany-vincentian',
  'prayer-community-examen',
]);

/**
 * Exact IDs newly introduced in Catalog Revision 2 (complete 51-milestone Vincentian Family calendar).
 * Restricting v1 -> v2 catalog upgrades strictly to this allow-list ensures that deleting ANY older v1
 * item (even in legacy snapshots without deletedIds) will NEVER resurrect it.
 */
const V2_NEW_CATALOG_IDS: ReadonlySet<string> = new Set([
  // 20 newly added Vincentian Family Saints & Blesseds
  'blessed-anna-maria-janer',
  'blessed-pierre-francois-jamet',
  'blessed-francinaina-cirer',
  'blessed-giacomo-cusmano',
  'blessed-matilde-tellez-robles',
  'blessed-francesco-faa-di-bruno',
  'blessed-chiara-bosatta',
  'saint-joseph-benedict-cottolengo',
  'saint-richard-pampuri',
  'blessed-francesco-paleari',
  'saint-luigi-orione',
  'blessed-henri-planchat',
  'blessed-peter-vigne',
  'blessed-luigi-bordino',
  'blessed-isabel-cristina',
  'blessed-maria-euthymia-uffing',
  'blessed-emilie-tavernier-gamelin',
  'blessed-josef-mayr-nusser',
  'blessed-alberto-marvelli',
  'blessed-giuseppe-toniolo',
  // 22 newly added Vincentian Family Celebrations
  'cel-anna-maria-janer',
  'cel-pierre-francois-jamet',
  'cel-francinaina-cirer',
  'cel-giacomo-cusmano',
  'cel-matilde-tellez-robles',
  'cel-francesco-faa-di-bruno',
  'cel-chiara-bosatta',
  'cel-cottolengo',
  'cel-richard-pampuri',
  'cel-francesco-paleari',
  'cel-luigi-orione',
  'cel-henri-planchat',
  'cel-peter-vigne',
  'cel-luigi-bordino',
  'cel-isabel-cristina',
  'cel-maria-euthymia-uffing',
  'cel-emilie-tavernier-gamelin',
  'cel-federico-albert',
  'cel-josef-mayr-nusser',
  'cel-alberto-marvelli',
  'cel-giuseppe-toniolo',
  'cel-luigi-guanella',
  // Newly added Branch Overrides
  'ov-ssvp-louise',
  'ov-vf-louise',
]);

/**
 * Legacy Missal-print dates from v1/v2 snapshots that must be normalized to the canonical
 * Vincentian Family Proper Calendar dates during the one-time v2 -> v3 upgrade
 * (only when the celebration still holds the legacy date, preserving any custom Admin edits).
 */
const V3_LEGACY_DATE_MIGRATIONS: Readonly<
  Record<string, { legacyMonth: number; legacyDay: number; canonicalMonth: number; canonicalDay: number }>
> = {
  'cel-ceferino-malla': { legacyMonth: 5, legacyDay: 5, canonicalMonth: 8, canonicalDay: 2 },
  'cel-contardo-ferrini': { legacyMonth: 10, legacyDay: 17, canonicalMonth: 10, canonicalDay: 20 },
  'cel-enrichetta-alfieri': { legacyMonth: 11, legacyDay: 23, canonicalMonth: 11, canonicalDay: 26 },
  'cel-giulia-nemesia-valle': { legacyMonth: 12, legacyDay: 12, canonicalMonth: 12, canonicalDay: 18 },
};

export interface PersistentCmsState {
  version: number;
  catalogRevision?: number;
  dataSchemaVersion?: string;
  isInitialized: boolean;
  deletedIds: string[];
  languages: LanguageItem[];
  uiTranslations: Record<string, Record<string, string>>;
  customFonts: CustomFontConfig[];
  moduleVisibility: ModuleVisibilityConfig;
  branches: VincentianBranch[];
  ranks: Record<string, RankRuleRecord>;
  celebrations: CelebrationRecord[];
  overrides: BranchOverrideRecord[];
  hoursContent: HoursContentBundle;
  /** Sparse 4-layer slot overrides for the Liturgy of the Hours */
  hourSlotOverrides?: HourSlotOverridesBundle;
  /** Optional Common of Saints mapping per celebration slug */
  celebrationCommonRefs?: Record<string, CommonOfSaintsCode>;
  massContent: MassContentBundle;
  saints: SaintProfile[];
  books: LibraryBook[];
  superiors: SuperiorGeneralProfile[];
  provinces: GlobalProvinceItem[];
  prayers: VincentianPrayerItem[];
  /** Admin-managed dynamic Prayer Treasury categories */
  prayerCategories?: PrayerCategoryRecord[];
  /** Admin-customizable editorial hero banners (Heritage & Prayers pages) */
  pageBanners?: PageBannersBundle;
  /** Admin-customizable application branding (logo + homepage Hero Banner) */
  branding?: BrandingSettings;
}

export type DeletableCollectionKey =
  | 'prayers'
  | 'celebrations'
  | 'overrides'
  | 'saints'
  | 'books'
  | 'superiors'
  | 'provinces';

export function makeHourDeletionId(slug: string, hourType: LiturgicalHourType | string): string {
  return `hour:${slug}::${hourType}`;
}

export function makeMassDeletionId(slug: string): string {
  return `mass:${slug}`;
}

/**
 * Normalizes legacy dev-only Vite asset URLs (`/src/assets/images/...`) stored in
 * older Firestore / IndexedDB snapshots to production-safe `/images/...` public paths.
 */
export function normalizePublicAssetUrl(url: string | undefined): string | undefined {
  if (typeof url !== 'string') return url;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/')) {
    return `/images/${trimmed.slice('/src/assets/images/'.length)}`;
  }
  return url;
}

const OCR_VIET_VOWEL_WITH_DIACRITIC =
  '(?:ươ|ướ|ườ|ưở|ưỡ|ượ|iê|iế|iề|iể|iễ|iệ|yê|yế|yề|yể|yễ|yệ|uô|uố|uồ|uổ|uỗ|uộ|ư|ứ|ừ|ử|ữ|ự|ơ|ớ|ờ|ở|ỡ|ợ|ă|ắ|ằ|ẳ|ẵ|ặ|â|ấ|ầ|ẩ|ẫ|ậ|ê|ế|ề|ể|ễ|ệ|ô|ố|ồ|ổ|ỗ|ộ|á|à|ả|ã|ạ|é|è|ẻ|ẽ|ẹ|í|ì|ỉ|ĩ|ị|ó|ò|ỏ|õ|ọ|ú|ù|ủ|ũ|ụ|ý|ỳ|ỷ|ỹ|ỵ)';

// Rule A: bare consonant onset (never a standalone Vietnamese word) + space + accented vowel (+ optional space + coda)
const OCR_SPLIT_SYLLABLE_RE = new RegExp(
  `(^|[\\s“"'(–—>-])((?:ngh|ch|gh|gi|kh|ng|nh|ph|qu|th|tr|[bcdfghklmnpqrstvwxzđ]))\\s+(${OCR_VIET_VOWEL_WITH_DIACRITIC})(?:\\s+(ng|nh|ch|[nmtcpiuoy]))?(?=$|[\\s.,;:!?…”"')–—<-])`,
  'gi'
);

// Rule B: consonant + medial glide (i/u/o/uy) + space + accented vowel + space + bare coda
// e.g. "Hi ệ n" -> "Hiện", "Xu ố ng" -> "Xuống", "nguy ệ n" -> "nguyện", "hi ể u" -> "hiểu"
const OCR_GLIDE_SPLIT_SYLLABLE_RE = new RegExp(
  `(^|[\\s“"'(–—>-])((?:ngh|ch|gh|gi|kh|ng|nh|ph|qu|th|tr|[bcdfghklmnpqrstvwxzđ])(?:uy|i|u|o))\\s+(${OCR_VIET_VOWEL_WITH_DIACRITIC})\\s+(ng|nh|ch|[nmtcpiuoy])(?=$|[\\s.,;:!?…”"')–—<-])`,
  'gi'
);

// Rule C: accented syllable stem + space + bare consonant coda (never a standalone Vietnamese word)
// e.g. "Hiệ n" -> "Hiện", "Xuố ng" -> "Xuống"
const OCR_BARE_CODA_RE = new RegExp(
  `(^|[\\s“"'(–—>-])([a-zđà-ỹ]*${OCR_VIET_VOWEL_WITH_DIACRITIC})\\s+(ng|nh|ch|[nmtcp])(?=$|[\\s.,;:!?…”"')–—<-])`,
  'gi'
);

/**
 * Repairs common Vietnamese OCR spacing artifacts (e.g. "Noi g ươ ng" -> "Noi gương",
 * "m ỗ i ng ườ i" -> "mỗi người",
 * "Vào ngày L ễ Hi ệ n Xu ố ng" -> "Vào ngày Lễ Hiện Xuống", "chúng ta,và" -> "chúng ta, và")
 * without altering legitimate Vietnamese words.
 */
export function cleanVietnameseOcrText(text: string): string {
  if (!text || typeof text !== 'string') return text;
  let cleaned = text
    .replace(/([a-zà-ỹđ]),([a-zà-ỹđ])/gi, '$1, $2')
    .replace(/([a-zà-ỹđ]);([a-zà-ỹđ])/gi, '$1; $2')
    .replace(/\bAnseLmo\b/g, 'Anselmo');

  for (let pass = 0; pass < 6; pass += 1) {
    const prev = cleaned;
    cleaned = cleaned
      .replace(
        OCR_GLIDE_SPLIT_SYLLABLE_RE,
        (_match, lead: string, onset: string, vowel: string, coda: string) =>
          `${lead}${onset}${vowel}${coda}`
      )
      .replace(
        OCR_SPLIT_SYLLABLE_RE,
        (_match, lead: string, onset: string, vowel: string, coda?: string) =>
          `${lead}${onset}${vowel}${coda ?? ''}`
      )
      .replace(
        OCR_BARE_CODA_RE,
        (_match, lead: string, stem: string, coda: string) => `${lead}${stem}${coda}`
      );
    if (cleaned === prev) break;
  }

  return cleaned;
}

function cleanLocalizedStringMap(
  map: Record<string, string> | undefined
): Record<string, string> | undefined {
  if (!map || typeof map !== 'object') return map;
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(map)) {
    next[k] = typeof v === 'string' ? cleanVietnameseOcrText(v) : v;
  }
  return next;
}

function sanitizeSaintProfileForReader(saint: SaintProfile): SaintProfile {
  const nextPortrait = normalizePublicAssetUrl(saint.portraitUrl);
  const nextTranslations: SaintProfile['translations'] = {};
  for (const [langCode, tr] of Object.entries(saint.translations ?? {})) {
    if (!tr) continue;
    nextTranslations[langCode] = {
      ...tr,
      shortBio: cleanSaintBioPlainText(cleanVietnameseOcrText(tr.shortBio)),
      fullBiography: cleanSaintBioHtml(cleanVietnameseOcrText(tr.fullBiography)),
      famousQuote: tr.famousQuote
        ? cleanSaintBioPlainText(cleanVietnameseOcrText(tr.famousQuote))
        : tr.famousQuote,
    };
  }
  const nextMissal = saint.missal
    ? {
        ...saint.missal,
        entranceAntiphonByLang: cleanLocalizedStringMap(saint.missal.entranceAntiphonByLang),
        collectByLang: cleanLocalizedStringMap(saint.missal.collectByLang),
        firstReadingByLang: cleanLocalizedStringMap(saint.missal.firstReadingByLang),
        responsorialPsalmByLang: cleanLocalizedStringMap(saint.missal.responsorialPsalmByLang),
        gospelAcclamationByLang: cleanLocalizedStringMap(saint.missal.gospelAcclamationByLang),
        gospelByLang: cleanLocalizedStringMap(saint.missal.gospelByLang),
        prayerOverOfferingsByLang: cleanLocalizedStringMap(saint.missal.prayerOverOfferingsByLang),
        prefaceByLang: cleanLocalizedStringMap(saint.missal.prefaceByLang),
        communionAntiphonByLang: cleanLocalizedStringMap(saint.missal.communionAntiphonByLang),
        prayerAfterCommunionByLang: cleanLocalizedStringMap(saint.missal.prayerAfterCommunionByLang),
      }
    : saint.missal;
  return {
    ...saint,
    portraitUrl: nextPortrait,
    translations: nextTranslations,
    ...(nextMissal !== undefined ? { missal: nextMissal } : {}),
  };
}

function sanitizeLibraryBookForReader(book: LibraryBook): LibraryBook {
  return {
    ...book,
    coverUrl: normalizePublicAssetUrl(book.coverUrl),
  };
}

export function normalizeDeletedIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const trimmed = item.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        out.push(trimmed);
      }
    }
  }
  return out;
}

export function addDeletedIds(existing: string[], idsToAdd: string[]): string[] {
  const base = normalizeDeletedIds(existing);
  const seen = new Set(base);
  for (const raw of idsToAdd) {
    const id = typeof raw === 'string' ? raw.trim() : '';
    if (id && !seen.has(id)) {
      seen.add(id);
      base.push(id);
    }
  }
  return base;
}

export function removeDeletedIds(existing: string[], idsToRemove: Iterable<string>): string[] {
  const removeSet = new Set<string>();
  for (const raw of idsToRemove) {
    if (typeof raw === 'string' && raw.trim()) {
      removeSet.add(raw.trim());
    }
  }
  if (removeSet.size === 0) return normalizeDeletedIds(existing);
  return normalizeDeletedIds(existing).filter((id) => !removeSet.has(id));
}

const LEGACY_CM_DC_DESCRIPTION_RE =
  /25\/1|27\/11|Foundation Day|Miraculous Medal|Médaille Miraculeuse|Thánh Vinh Sơn Phaolô \(27\/9\),\s*Thánh nữ Louise/i;

function mergeBranchesRespectingDeletions(
  defaults: VincentianBranch[],
  incoming: VincentianBranch[] | undefined,
  deletedSet: Set<string>,
  preserveDeletions: boolean,
  refreshLegacyBranchDescriptions = false
): VincentianBranch[] {
  const defaultByCode = new Map(defaults.map((b) => [b.code, b]));
  const refreshDescriptionsIfLegacy = (branch: VincentianBranch): VincentianBranch => {
    if (!refreshLegacyBranchDescriptions || (branch.code !== 'CM' && branch.code !== 'DC')) {
      return branch;
    }
    const def = defaultByCode.get(branch.code);
    if (!def) return branch;
    const viDesc = branch.translations?.vi?.description ?? '';
    const enDesc = branch.translations?.en?.description ?? '';
    if (
      !viDesc ||
      LEGACY_CM_DC_DESCRIPTION_RE.test(viDesc) ||
      LEGACY_CM_DC_DESCRIPTION_RE.test(enDesc)
    ) {
      return {
        ...branch,
        translations: {
          ...branch.translations,
          ...def.translations,
        },
      };
    }
    return branch;
  };

  if (!Array.isArray(incoming)) {
    return defaults.filter((b) => !deletedSet.has(b.code));
  }
  if (preserveDeletions) {
    // Allow newly shipped system branches (like JMV) unless explicitly deleted
    const seen = new Set(incoming.map((item) => item.code));
    const additions = defaults.filter(
      (item) => !seen.has(item.code) && !deletedSet.has(item.code) && !deletedSet.has(`branch:${item.code}`)
    );
    const combined = additions.length > 0 ? [...incoming, ...additions] : incoming;
    return combined
      .filter((b) => !deletedSet.has(b.code) && !deletedSet.has(`branch:${b.code}`))
      .map(refreshDescriptionsIfLegacy)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }
  const seen = new Set(incoming.map((item) => item.code));
  const additions = defaults.filter((item) => !seen.has(item.code) && !deletedSet.has(item.code));
  return [...incoming, ...additions]
    .filter((b) => !deletedSet.has(b.code))
    .map(refreshDescriptionsIfLegacy)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function resolveEntityArray<T extends { id: string }>(
  defaults: T[],
  incoming: T[] | undefined,
  deletedSet: Set<string>,
  preserveDeletions: boolean,
  preserveDefaultOrderWhenSeeding = false,
  upgradeNewCatalogEntries = false,
  upgradePredicate?: (item: T) => boolean
): T[] {
  if (!Array.isArray(incoming)) {
    return defaults.filter((item) => !deletedSet.has(item.id));
  }

  const filteredIncoming = incoming.filter((item) => item && typeof item.id === 'string' && !deletedSet.has(item.id));

  // Once the CMS dataset is initialized (published to Cloud or modified/deleted by Admin),
  // NEVER auto-resurrect deleted default items from code.
  // Only when a newer built-in catalog revision ships, append ONLY allow-listed newly introduced IDs
  // (or canonical Vincentian celebrations on v2->v3 sync) that are neither present nor listed in deletedIds.
  if (preserveDeletions) {
    if (!upgradeNewCatalogEntries) {
      return filteredIncoming;
    }
    const seen = new Set(filteredIncoming.map((item) => item.id));
    const isAllowedAddition = upgradePredicate ?? ((item: T) => V2_NEW_CATALOG_IDS.has(item.id));
    const additions = defaults.filter(
      (item) => isAllowedAddition(item) && !seen.has(item.id) && !deletedSet.has(item.id)
    );
    return additions.length > 0 ? [...filteredIncoming, ...additions] : filteredIncoming;
  }

  // Legacy uninitialized snapshot (first-time upgrade before isInitialized existed):
  // seed missing defaults EXCEPT any IDs explicitly listed in deletedIds.
  if (preserveDefaultOrderWhenSeeding) {
    const incomingById = new Map(filteredIncoming.map((item) => [item.id, item]));
    const defaultIds = new Set(defaults.map((item) => item.id));
    const mergedDefaults = defaults
      .filter((item) => !deletedSet.has(item.id))
      .map((item) => incomingById.get(item.id) ?? item);
    const customExtras = filteredIncoming.filter((item) => !defaultIds.has(item.id));
    return customExtras.length > 0 ? [...mergedDefaults, ...customExtras] : mergedDefaults;
  }

  const seen = new Set(filteredIncoming.map((item) => item.id));
  const additions = defaults.filter((item) => !seen.has(item.id) && !deletedSet.has(item.id));
  return additions.length > 0 ? [...filteredIncoming, ...additions] : filteredIncoming;
}

function sanitizeHourSectionsList(rawSections: unknown): HoursContentBundle[string][LiturgicalHourType] {
  if (!Array.isArray(rawSections)) return [];
  return rawSections
    .filter((sec): sec is Record<string, unknown> => Boolean(sec && typeof sec === 'object'))
    .map((sec, idx) => ({
      ...(sec as unknown as NonNullable<HoursContentBundle[string][LiturgicalHourType]>[number]),
      id: typeof sec.id === 'string' && sec.id.trim() ? sec.id : `cms-sec-${idx + 1}`,
      titleByLang:
        sec.titleByLang && typeof sec.titleByLang === 'object' && !Array.isArray(sec.titleByLang)
          ? (sec.titleByLang as Record<string, string>)
          : {},
      blocksByLang:
        sec.blocksByLang && typeof sec.blocksByLang === 'object' && !Array.isArray(sec.blocksByLang)
          ? (sec.blocksByLang as NonNullable<HoursContentBundle[string][LiturgicalHourType]>[number]['blocksByLang'])
          : {},
    }));
}

function sanitizeMassReadingsList(rawReadings: unknown): MassContentBundle[string] {
  if (!Array.isArray(rawReadings)) return [];
  return rawReadings
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      ...(item as unknown as MassContentBundle[string][number]),
      id: typeof item.id === 'string' && item.id.trim() ? item.id : `cms-mass-${idx + 1}`,
      labelByLang:
        item.labelByLang && typeof item.labelByLang === 'object' && !Array.isArray(item.labelByLang)
          ? (item.labelByLang as Record<string, string>)
          : {},
      citationByLang:
        item.citationByLang && typeof item.citationByLang === 'object' && !Array.isArray(item.citationByLang)
          ? (item.citationByLang as Record<string, string>)
          : {},
      blocksByLang:
        item.blocksByLang && typeof item.blocksByLang === 'object' && !Array.isArray(item.blocksByLang)
          ? (item.blocksByLang as MassContentBundle[string][number]['blocksByLang'])
          : {},
    }));
}

function applyHourDeletions(
  source: HoursContentBundle | undefined,
  fallback: HoursContentBundle,
  deletedSet: Set<string>,
  preserveDeletions: boolean
): HoursContentBundle {
  const base: HoursContentBundle =
    source && typeof source === 'object'
      ? preserveDeletions
        ? source
        : { ...fallback, ...source }
      : fallback;

  const cleaned: HoursContentBundle = {};
  for (const [slug, hourMap] of Object.entries(base)) {
    if (!hourMap || typeof hourMap !== 'object') continue;
    const nextHourMap: Partial<Record<LiturgicalHourType, HoursContentBundle[string][LiturgicalHourType]>> = {};
    for (const [hourType, sections] of Object.entries(hourMap)) {
      if (deletedSet.has(makeHourDeletionId(slug, hourType))) {
        continue;
      }
      if (!Array.isArray(sections)) {
        continue;
      }
      const sanitized = sanitizeHourSectionsList(sections) ?? [];
      const filtered =
        slug === 'st-vincent-de-paul'
          ? sanitized.filter((sec) => sec?.id !== 'svp-mp-1')
          : sanitized;
      if (slug === 'st-vincent-de-paul' && sanitized.length > 0 && filtered.length === 0) {
        continue;
      }
      nextHourMap[hourType as LiturgicalHourType] = filtered;
    }
    if (Object.keys(nextHourMap).length > 0 || slug === 'DEFAULT_PSALTER') {
      cleaned[slug] = nextHourMap as HoursContentBundle[string];
    }
  }
  return cleaned;
}

function applyMassDeletions(
  source: MassContentBundle | undefined,
  fallback: MassContentBundle,
  deletedSet: Set<string>,
  preserveDeletions: boolean
): MassContentBundle {
  const base: MassContentBundle =
    source && typeof source === 'object'
      ? preserveDeletions
        ? source
        : { ...fallback, ...source }
      : fallback;

  const cleaned: MassContentBundle = {};
  for (const [slug, readings] of Object.entries(base)) {
    if (deletedSet.has(makeMassDeletionId(slug))) {
      continue;
    }
    if (!Array.isArray(readings)) {
      continue;
    }
    cleaned[slug] = sanitizeMassReadingsList(readings);
  }
  return cleaned;
}

const UNTRANSLATED_EVENING_THANKSGIVING_VI_RE = /I adore you,\s*my God/i;
const UNTRANSLATED_ST_VINCENT_MAXIMS_EN_RE =
  /Tình yêu sáng tạo đến vô tận|Gia nghiệp của chúng ta là người nghèo|Vietnamese Original/i;

function backfillMissingPrayerLanguageSide(
  existing: VincentianPrayerItem,
  defaultPrayer: VincentianPrayerItem | undefined
): VincentianPrayerItem {
  if (!defaultPrayer) return existing;

  if (existing.id === 'prayer-booklet-evening-thanksgiving') {
    const existingVi = existing.translations?.vi;
    const viBlocksText = (existingVi?.blocks ?? [])
      .map((b) => [b.text, b.leader, b.people].filter(Boolean).join(' '))
      .join(' ');
    const needsViBackfill =
      !existingVi ||
      !Array.isArray(existingVi.blocks) ||
      existingVi.blocks.length === 0 ||
      UNTRANSLATED_EVENING_THANKSGIVING_VI_RE.test(viBlocksText);

    if (needsViBackfill && defaultPrayer.translations?.vi) {
      return {
        ...existing,
        translations: {
          ...existing.translations,
          vi: defaultPrayer.translations.vi,
        },
      };
    }
  }

  if (existing.id === 'prayer-booklet-st-vincent-maxims') {
    const existingEn = existing.translations?.en;
    const enCombined = [
      existingEn?.title ?? '',
      ...(existingEn?.blocks ?? []).map((b) => [b.text, b.leader, b.people].filter(Boolean).join(' ')),
    ].join(' ');
    const needsEnBackfill =
      !existingEn ||
      !Array.isArray(existingEn.blocks) ||
      existingEn.blocks.length === 0 ||
      UNTRANSLATED_ST_VINCENT_MAXIMS_EN_RE.test(enCombined);

    if (needsEnBackfill && defaultPrayer.translations?.en) {
      return {
        ...existing,
        translations: {
          ...existing.translations,
          en: defaultPrayer.translations.en,
        },
      };
    }
  }

  return existing;
}

function mergePrayersPreservingExisting(
  defaults: VincentianPrayerItem[],
  incoming: VincentianPrayerItem[] | undefined,
  deletedSet: Set<string>
): VincentianPrayerItem[] {
  if (!Array.isArray(incoming)) {
    return defaults.filter((item) => !deletedSet.has(item.id));
  }

  const defaultsById = new Map(defaults.map((item) => [item.id, item]));
  const preservedIncoming = incoming
    .filter((item) => item && typeof item.id === 'string' && !deletedSet.has(item.id))
    .map((item) => backfillMissingPrayerLanguageSide(item, defaultsById.get(item.id)));

  const seenIds = new Set(preservedIncoming.map((item) => item.id));
  const missingDefaults = defaults.filter(
    (item) => !seenIds.has(item.id) && !deletedSet.has(item.id)
  );

  return missingDefaults.length > 0
    ? [...preservedIncoming, ...missingDefaults]
    : preservedIncoming;
}

/**
 * Hydrates a CMS snapshot (from IndexedDB or Firestore Cloud) against built-in defaults
 * WITHOUT ever resurrecting items that Admin deleted.
 *
 * Enforces BOTH mechanisms:
 * 1. `deletedIds`: every tombstoned ID (entity ID, `hour:slug::hourType`, `mass:slug`) is stripped unconditionally.
 * 2. `isInitialized`: once initialized (any published Cloud doc or saved Admin state), missing default
 *    entries from code are NEVER merged back in (except built-in prayers not in `deletedIds`, which are
 *    safely appended without overwriting any existing CMS prayer).
 */
export function hydrateCmsSnapshot(
  defaults: PersistentCmsState,
  snap: Partial<PersistentCmsState> | null | undefined,
  options?: { fromCloud?: boolean; forceCatalogRefresh?: boolean }
): PersistentCmsState {
  if (!snap || typeof snap !== 'object') {
    return {
      ...defaults,
      prayerCategories: sanitizePrayerCategories(defaults.prayerCategories, DEFAULT_PRAYER_CATEGORIES),
      catalogRevision: CURRENT_CATALOG_REVISION,
      dataSchemaVersion: DATA_SCHEMA_VERSION,
      isInitialized: Boolean(defaults.isInitialized),
      deletedIds: normalizeDeletedIds(defaults.deletedIds),
      branding: sanitizeBrandingSettings(defaults.branding),
    };
  }

  const rawDeletedIds = normalizeDeletedIds(snap.deletedIds);

  // Treat any published Firestore Cloud bundle, any snapshot explicitly marked isInitialized,
  // or any snapshot that already carries deletedIds or version > 1 as initialized so F5 never
  // resurrects deleted items.
  const isInitialized =
    Boolean(snap.isInitialized) ||
    Boolean(options?.fromCloud) ||
    rawDeletedIds.length > 0 ||
    (typeof snap.version === 'number' && snap.version > 1);

  // Detect one-time catalog schema upgrade (e.g. upgrading from v1 to v2/v3/v4 or newer DATA_SCHEMA_VERSION)
  // so existing initialized users always get newly shipped saints/celebrations/overrides UNLESS tombstoned in deletedIds.
  // Never runs on books/superiors/provinces and never resurrects any deleted ID (except the one-time v4 prayer restoration).
  const incomingCatalogRev =
    typeof snap.catalogRevision === 'number' && Number.isFinite(snap.catalogRevision)
      ? Math.floor(snap.catalogRevision)
      : 1;
  const needsSchemaCatalogRefresh =
    Boolean(options?.forceCatalogRefresh) ||
    (typeof snap.dataSchemaVersion === 'string' && needsDataSchemaUpgrade(snap.dataSchemaVersion));
  const shouldUpgradeV2Catalog = incomingCatalogRev < 2 || needsSchemaCatalogRefresh;
  const shouldUpgradeVincentianCelebrations =
    incomingCatalogRev < 3 || needsSchemaCatalogRefresh;
  const shouldRestoreV4DefaultPrayers = incomingCatalogRev < 4;
  const shouldApplyV5BranchRankStandardization = incomingCatalogRev < 5;

  const deletedIds = shouldRestoreV4DefaultPrayers
    ? rawDeletedIds.filter((id) => !V4_RESTORED_DEFAULT_PRAYER_IDS.has(id))
    : rawDeletedIds;
  const deletedSet = new Set(deletedIds);

  const hydratedSuperiors = mergeSuperiorsWithEnrichedDefaults(
    defaults.superiors,
    snap.superiors,
    {
      deletedIds: deletedSet,
      preserveDeletions: isInitialized,
    }
  );

  const hydratedPrayers = sanitizePrayersForWebReader(
    mergePrayersPreservingExisting(defaults.prayers, snap.prayers, deletedSet)
  );

  const rawHydratedOverrides = resolveEntityArray(
    defaults.overrides,
    snap.overrides,
    deletedSet,
    isInitialized,
    false,
    shouldUpgradeV2Catalog
  );
  const hydratedOverrides = shouldApplyV5BranchRankStandardization
    ? rawHydratedOverrides.filter((ov) => !V5_REMOVED_LEGACY_OVERRIDE_IDS.has(ov.id))
    : rawHydratedOverrides;

  return {
    ...defaults,
    ...snap,
    version:
      typeof snap.version === 'number' && Number.isFinite(snap.version) && snap.version >= 1
        ? Math.floor(snap.version)
        : defaults.version,
    catalogRevision: CURRENT_CATALOG_REVISION,
    dataSchemaVersion: DATA_SCHEMA_VERSION,
    isInitialized,
    deletedIds,
    languages: Array.isArray(snap.languages) && snap.languages.length > 0 ? snap.languages : defaults.languages,
    customFonts:
      Array.isArray(snap.customFonts) && snap.customFonts.length > 0
        ? snap.customFonts
        : defaults.customFonts,
    moduleVisibility:
      snap.moduleVisibility && typeof snap.moduleVisibility === 'object'
        ? { ...defaults.moduleVisibility, ...snap.moduleVisibility }
        : defaults.moduleVisibility,
    ranks: mergeCanonicalRanks(snap.ranks ?? defaults.ranks),
    branches: mergeBranchesRespectingDeletions(
      defaults.branches,
      snap.branches,
      deletedSet,
      isInitialized,
      shouldApplyV5BranchRankStandardization || needsSchemaCatalogRefresh
    ),
    overrides: hydratedOverrides,
    celebrations: resolveEntityArray(
      defaults.celebrations,
      snap.celebrations,
      deletedSet,
      isInitialized,
      false,
      shouldUpgradeVincentianCelebrations,
      (item) => V2_NEW_CATALOG_IDS.has(item.id) || isVincentianProperCelebration(item)
    ).map((cel) => {
      let nextCel = cel;
      if (nextCel.slug === 'mary-mother-of-the-church' && nextCel.liturgicalColor !== 'WHITE') {
        nextCel = { ...nextCel, liturgicalColor: 'WHITE' };
      }
      if (
        shouldApplyV5BranchRankStandardization &&
        nextCel.id === 'cel-miraculous-medal' &&
        nextCel.baseRankCode === 'FEAST'
      ) {
        nextCel = { ...nextCel, baseRankCode: 'MEMORIAL_OBLIGATORY' };
      }
      if (!shouldUpgradeVincentianCelebrations) return nextCel;
      const mig = V3_LEGACY_DATE_MIGRATIONS[nextCel.id];
      if (
        mig &&
        Number(nextCel.fixedMonth) === mig.legacyMonth &&
        Number(nextCel.fixedDay) === mig.legacyDay
      ) {
        return {
          ...nextCel,
          fixedMonth: mig.canonicalMonth,
          fixedDay: mig.canonicalDay,
        };
      }
      return nextCel;
    }),
    saints: mergeSaintsWithEnrichedDefaults(defaults.saints, snap.saints, {
      deletedIds: deletedSet,
      preserveDeletions: isInitialized,
      upgradeNewCatalogEntries: shouldUpgradeV2Catalog,
      newCatalogIds: V2_NEW_CATALOG_IDS,
    })
      .filter((saint) => {
        const viName = (saint.translations?.vi?.fullName ?? '').trim().toLowerCase();
        const enName = (saint.translations?.en?.fullName ?? '').trim().toLowerCase();
        if (
          viName === 'hồ sơ thánh / chân phước mới' ||
          enName === 'new saint / blessed profile'
        ) {
          return false;
        }
        return true;
      })
      .map(sanitizeSaintProfileForReader),
    books: resolveEntityArray(defaults.books, snap.books, deletedSet, isInitialized, false, false).map(
      sanitizeLibraryBookForReader
    ),
    provinces: resolveEntityArray(defaults.provinces, snap.provinces, deletedSet, isInitialized, false, false),
    superiors: hydratedSuperiors,
    prayers: hydratedPrayers,
    prayerCategories: (() => {
      const defaultCats = sanitizePrayerCategories(
        defaults.prayerCategories,
        DEFAULT_PRAYER_CATEGORIES
      );
      const isTombstoned = (id: string) =>
        deletedSet.has(id) || deletedSet.has(makePrayerCategoryDeletionId(id));
      if (!Array.isArray(snap.prayerCategories)) {
        return defaultCats.filter((c) => !isTombstoned(c.id));
      }
      const sanitizedIncoming = sanitizePrayerCategories(snap.prayerCategories, []).filter(
        (c) => !isTombstoned(c.id)
      );
      const seen = new Set(sanitizedIncoming.map((c) => c.id));
      if (isInitialized) {
        const referencedCatIds = new Set(
          hydratedPrayers
            .map((p) => p.categoryId ?? p.category)
            .filter((cat): cat is string => typeof cat === 'string' && cat.trim().length > 0)
        );
        const referencedAdditions = defaultCats.filter(
          (c) => !seen.has(c.id) && !isTombstoned(c.id) && referencedCatIds.has(c.id)
        );
        return referencedAdditions.length > 0
          ? sanitizePrayerCategories([...sanitizedIncoming, ...referencedAdditions], [])
          : sanitizedIncoming;
      }
      const additions = defaultCats.filter((c) => !seen.has(c.id) && !isTombstoned(c.id));
      return sanitizePrayerCategories([...sanitizedIncoming, ...additions], []);
    })(),
    hoursContent: applyHourDeletions(snap.hoursContent, defaults.hoursContent, deletedSet, isInitialized),
    hourSlotOverrides: sanitizeHourSlotOverrides(snap.hourSlotOverrides ?? defaults.hourSlotOverrides),
    celebrationCommonRefs: sanitizeCelebrationCommonRefs(
      snap.celebrationCommonRefs ?? defaults.celebrationCommonRefs
    ),
    massContent: applyMassDeletions(snap.massContent, defaults.massContent, deletedSet, isInitialized),
    uiTranslations: mergeUiTranslationsWithBrandMigration(
      defaults.uiTranslations,
      snap.uiTranslations
    ),
    pageBanners: sanitizePageBannersBundle(snap.pageBanners ?? defaults.pageBanners),
    branding: sanitizeBrandingSettings(snap.branding ?? defaults.branding),
  };
}

/**
 * Extracts a clean, Firestore-ready payload from CmsDataState for safe `{ merge: true }` chunked publishing.
 */
export function serializeCmsPayload(state: PersistentCmsState): Record<string, unknown> {
  return {
    version: state.version,
    catalogRevision: CURRENT_CATALOG_REVISION,
    dataSchemaVersion: DATA_SCHEMA_VERSION,
    isInitialized: true,
    deletedIds: normalizeDeletedIds(state.deletedIds),
    languages: state.languages,
    uiTranslations: state.uiTranslations,
    customFonts: state.customFonts,
    moduleVisibility: state.moduleVisibility,
    branches: state.branches,
    ranks: state.ranks,
    celebrations: state.celebrations,
    overrides: state.overrides,
    hoursContent: state.hoursContent,
    hourSlotOverrides: sanitizeHourSlotOverrides(state.hourSlotOverrides),
    celebrationCommonRefs: sanitizeCelebrationCommonRefs(state.celebrationCommonRefs),
    massContent: state.massContent,
    saints: state.saints,
    books: state.books,
    superiors: state.superiors,
    provinces: state.provinces,
    prayers: state.prayers,
    prayerCategories: sanitizePrayerCategories(
      state.prayerCategories,
      DEFAULT_PRAYER_CATEGORIES
    ),
    pageBanners: sanitizePageBannersBundle(state.pageBanners),
    branding: sanitizeBrandingSettings(state.branding),
  };
}

/**
 * Pure state transition for deleting any entity by collection + id.
 * Removes the entity from the collection, appends its ID to `deletedIds`,
 * and marks `isInitialized = true`.
 */
export function deleteEntityFromCmsState(
  prev: PersistentCmsState,
  collection: DeletableCollectionKey,
  entityId: string
): PersistentCmsState {
  const safeId = entityId.trim();
  if (!safeId) return prev;
  if (collection === 'saints') {
    return deleteUnifiedVincentianSaintFromCms(prev, safeId);
  }
  const currentList = prev[collection] as Array<{ id: string }>;
  return {
    ...prev,
    catalogRevision: CURRENT_CATALOG_REVISION,
    isInitialized: true,
    deletedIds: addDeletedIds(prev.deletedIds, [safeId]),
    [collection]: currentList.filter((item) => item.id !== safeId),
  };
}

/**
 * Pure state transition for deleting a Prayer Category safely:
 * - Removes the category and tombstones it in `deletedIds` so F5 / Cloud sync never resurrects it.
 * - Preserves 100% of every prayer's content and moves prayers in the deleted category to `categoryId: null`.
 */
export function deletePrayerCategoryFromCmsState(
  prev: PersistentCmsState,
  categoryId: string
): { nextState: PersistentCmsState; reassignedCount: number } {
  const safeId = categoryId.trim();
  if (!safeId) {
    return { nextState: prev, reassignedCount: 0 };
  }
  const currentCategories = sanitizePrayerCategories(
    prev.prayerCategories,
    DEFAULT_PRAYER_CATEGORIES
  );
  const { nextCategories, nextPrayers, reassignedCount } =
    deletePrayerCategoryPreservingPrayers(currentCategories, prev.prayers, safeId);
  return {
    reassignedCount,
    nextState: {
      ...prev,
      isInitialized: true,
      deletedIds: addDeletedIds(prev.deletedIds, [makePrayerCategoryDeletionId(safeId)]),
      prayerCategories: nextCategories,
      prayers: nextPrayers,
    },
  };
}

/**
 * Pure state transition for deleting a specific Liturgical Hour section bundle.
 */
export function deleteHourFromCmsState(
  prev: PersistentCmsState,
  slug: string,
  hourType: LiturgicalHourType
): PersistentCmsState {
  const bundle = { ...(prev.hoursContent[slug] ?? {}) };
  delete bundle[hourType];
  const nextHours: HoursContentBundle = { ...prev.hoursContent };
  if (Object.keys(bundle).length === 0 && slug !== 'DEFAULT_PSALTER') {
    delete nextHours[slug];
  } else {
    nextHours[slug] = bundle;
  }
  return {
    ...prev,
    isInitialized: true,
    deletedIds: addDeletedIds(prev.deletedIds, [makeHourDeletionId(slug, hourType)]),
    hoursContent: nextHours,
  };
}

/**
 * Restores all built-in default prayers while keeping any custom Admin-added prayers intact.
 * Clears built-in prayer IDs from `deletedIds` so they remain persisted after F5.
 */
export function restoreDefaultPrayersInCmsState(
  prev: PersistentCmsState,
  defaultPrayers: VincentianPrayerItem[]
): { nextState: PersistentCmsState; restoredCount: number } {
  const existingById = new Map(prev.prayers.map((p) => [p.id, p]));
  const defaultIds = new Set(defaultPrayers.map((p) => p.id));

  let restoredCount = 0;
  const restoredDefaults = defaultPrayers.map((defPrayer) => {
    const existing = existingById.get(defPrayer.id);
    if (existing) {
      return existing;
    }
    restoredCount += 1;
    return defPrayer;
  });

  const customAdminPrayers = prev.prayers.filter((p) => !defaultIds.has(p.id));
  const combinedPrayers = sanitizePrayersForWebReader([
    ...restoredDefaults,
    ...customAdminPrayers,
  ]);

  return {
    restoredCount,
    nextState: {
      ...prev,
      isInitialized: true,
      deletedIds: removeDeletedIds(prev.deletedIds, defaultIds),
      prayers: combinedPrayers,
    },
  };
}

/**
 * Counts how many built-in default prayers are currently missing (deleted) from the live state.
 */
export function countMissingDefaultPrayers(
  currentPrayers: VincentianPrayerItem[],
  defaultPrayers: VincentianPrayerItem[]
): number {
  const existingIds = new Set(currentPrayers.map((p) => p.id));
  return defaultPrayers.filter((p) => !existingIds.has(p.id)).length;
}

/**
 * Decides on automatic page boot (F5) whether a fetched Firestore Cloud bundle should
 * replace the local IndexedDB snapshot.
 *
 * Critically: if Admin just made a local mutation or offline delete (`localVersion > cloudVersion`),
 * automatic boot MUST NOT overwrite the newer local IndexedDB state with an older Cloud version.
 */
export function shouldApplyCloudSnapshotOnBoot(input: {
  hasLocalSnapshot: boolean;
  localVersion: number;
  cloudVersion: number;
  cloudUpdatedAtIso: string | null;
  lastCloudUpdatedAtIso: string | null;
}): boolean {
  const {
    hasLocalSnapshot,
    localVersion,
    cloudVersion,
    cloudUpdatedAtIso,
    lastCloudUpdatedAtIso,
  } = input;

  if (!hasLocalSnapshot) return true;
  if (cloudVersion > localVersion) return true;
  if (cloudVersion < localVersion) return false;

  // Equal versions: apply Cloud only if the Cloud document timestamp actually changed
  return Boolean(cloudUpdatedAtIso) && cloudUpdatedAtIso !== lastCloudUpdatedAtIso;
}
