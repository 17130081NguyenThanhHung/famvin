import type { SaintMissalProper, SaintProfile } from '../types/heritage';
import { richHtmlToPlainText } from '../lib/rich-text-sanitizer';

export const LEGACY_GENERIC_BIO_MARKER_VI =
  'Cuộc đời ngài chiếu tỏa linh đạo Gia đình Vinh Sơn qua năm nhân đức đặc thù';

export const LEGACY_GENERIC_BIO_MARKER_EN =
  'Their life radiates the Vincentian charism of simplicity, humility, meekness, mortification, and apostolic zeal for the poor.';

export type AdminSaintQualityFilter = 'ALL' | 'MISSING_PORTRAIT' | 'MISSING_BIO';

/**
 * Strips outer quotation marks (“…”, "…", «…», '…') so UI quote blocks never render doubled quotes.
 */
export function stripOuterQuotes(raw: string | undefined | null): string {
  if (!raw) return '';
  let text = raw.trim();
  const pairs: Array<[string, string]> = [
    ['“', '”'],
    ['"', '"'],
    ['«', '»'],
    ['‘', '’'],
    ["'", "'"],
  ];
  let changed = true;
  while (changed && text.length >= 2) {
    changed = false;
    for (const [open, close] of pairs) {
      if (text.startsWith(open) && text.endsWith(close)) {
        text = text.slice(open.length, text.length - close.length).trim();
        changed = true;
      }
    }
  }
  return text;
}

/**
 * Splits a biography string into clean non-empty paragraphs for editorial rendering.
 */
export function splitBiographyParagraphs(fullBiography: string | undefined | null): string[] {
  if (!fullBiography) return [];
  const normalized = fullBiography.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const byBlankLine = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (byBlankLine.length > 1) return byBlankLine;
  return normalized
    .split(/\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Detects whether a saint's full biography is empty, too short, single-paragraph, or still uses the legacy generic stub.
 */
export function isGenericOrMissingSaintBio(saint: SaintProfile, lang = 'vi'): boolean {
  const loc = saint.translations[lang] ?? saint.translations.vi ?? Object.values(saint.translations)[0];
  if (!loc) return true;

  const fullBio = richHtmlToPlainText(loc.fullBiography ?? '').trim();
  if (!fullBio) return true;
  if (
    fullBio.includes(LEGACY_GENERIC_BIO_MARKER_VI) ||
    fullBio.includes(LEGACY_GENERIC_BIO_MARKER_EN)
  ) {
    return true;
  }

  const paragraphs = splitBiographyParagraphs(fullBio);
  if (paragraphs.length < 2 || fullBio.length < 180) {
    return true;
  }

  if (!loc.famousQuote?.trim() || !loc.shortBio?.trim()) {
    return true;
  }

  return false;
}

/**
 * Returns true if the saint does not yet have a portrait image URL or embedded portrait.
 */
export function isSaintMissingPortrait(saint: SaintProfile): boolean {
  return !(saint.portraitUrl && saint.portraitUrl.trim().length > 0);
}

const HONORIFIC_PREFIX_RE =
  /^(?:Các\s+Chân\s+phước|Chân\s+phước|Thánh\s+nữ|Thánh|Đấng\s+Đáng\s+Kính|Tôi\s+Tớ\s+Chúa|Saints|Saint|St\.|Blessed|Bl\.|Venerable|Servant\s+of\s+God)\s+/i;

/**
 * Extracts a refined 1-2 letter liturgical monogram from a saint's full name,
 * stripping Vietnamese/English honorific prefixes.
 */
export function getSaintInitialsMonogram(fullName: string | undefined | null): string {
  if (!fullName) return 'VS';
  let cleaned = fullName.trim();
  // Remove parenthetical aliases like "(El Pelé)" or "(Lôi Minh Viễn)"
  cleaned = cleaned.replace(/\([^)]*\)/g, ' ').replace(/&.*$/, ' ').trim();
  // Strip repeated honorifics
  let prev = '';
  while (cleaned !== prev) {
    prev = cleaned;
    cleaned = cleaned.replace(HONORIFIC_PREFIX_RE, '').trim();
  }
  const tokens = cleaned
    .split(/[\s\-–—]+/)
    .map((t) => t.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''))
    .filter((t) => t.length > 0 && !['de', 'da', 'di', 'del', 'du', 'of', 'và', 'của'].includes(t.toLowerCase()));

  if (tokens.length === 0) return 'VS';
  if (tokens.length === 1) {
    return tokens[0].slice(0, 2).toUpperCase();
  }
  const first = Array.from(tokens[0])[0] ?? 'V';
  const last = Array.from(tokens[tokens.length - 1])[0] ?? 'S';
  return `${first}${last}`.toUpperCase();
}

/**
 * Filters saints in the Admin Saint Manager by text search, quality filter, branch, and canonization rank.
 */
export function filterAdminSaints(
  saints: SaintProfile[],
  options: {
    query?: string;
    qualityFilter?: AdminSaintQualityFilter;
    branch?: string;
    rank?: string;
    lang?: string;
  }
): SaintProfile[] {
  const {
    query = '',
    qualityFilter = 'ALL',
    branch = 'ALL',
    rank = 'ALL',
    lang = 'vi',
  } = options;
  const q = query.trim().toLowerCase();

  return saints.filter((saint) => {
    if (qualityFilter === 'MISSING_PORTRAIT' && !isSaintMissingPortrait(saint)) {
      return false;
    }
    if (qualityFilter === 'MISSING_BIO' && !isGenericOrMissingSaintBio(saint, lang)) {
      return false;
    }
    if (branch !== 'ALL' && saint.branchCode !== branch) {
      return false;
    }
    if (rank !== 'ALL' && saint.canonizationRank !== rank) {
      return false;
    }
    if (!q) return true;

    const vi = saint.translations.vi;
    const en = saint.translations.en;
    const haystack = [
      saint.id,
      saint.branchCode,
      saint.countryCode,
      `${saint.feastDay}/${saint.feastMonth}`,
      vi?.fullName ?? '',
      vi?.religiousTitle ?? '',
      vi?.countryName ?? '',
      vi?.shortBio ?? '',
      en?.fullName ?? '',
      en?.religiousTitle ?? '',
      en?.countryName ?? '',
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}

function shouldUpgradeBiographyField(
  incomingFullBio: string | undefined,
  defaultFullBio: string | undefined
): boolean {
  if (!defaultFullBio || !defaultFullBio.trim()) return false;
  const trimmed = (incomingFullBio ?? '').trim();
  if (!trimmed) return true;
  if (
    trimmed.includes(LEGACY_GENERIC_BIO_MARKER_VI) ||
    trimmed.includes(LEGACY_GENERIC_BIO_MARKER_EN)
  ) {
    return true;
  }
  return false;
}

function hasPopulatedSaintMissal(missal?: SaintMissalProper): boolean {
  if (!missal) return false;
  const maps = [
    missal.entranceAntiphonByLang,
    missal.collectByLang,
    missal.firstReadingByLang,
    missal.responsorialPsalmByLang,
    missal.secondReadingByLang,
    missal.gospelAcclamationByLang,
    missal.gospelByLang,
    missal.prayerOverOfferingsByLang,
    missal.prefaceByLang,
    missal.communionAntiphonByLang,
    missal.prayerAfterCommunionByLang,
  ];
  return maps.some((m) =>
    Boolean(m && Object.values(m).some((v) => typeof v === 'string' && v.trim().length > 0))
  );
}

/**
 * Merges incoming Saint profiles (from IndexedDB or Firestore) with enriched default biographies
 * and newly seeded proper Missal texts.
 *
 * Guarantees:
 * 1. Never resurrects any ID in `deletedIds` or any missing default when `preserveDeletions` is true
 *    (except allow-listed newly introduced catalog IDs when `upgradeNewCatalogEntries` is true).
 * 2. Automatically upgrades legacy 1-sentence boilerplate `fullBiography` fields to the full
 *    multi-paragraph biographies from `defaults` while preserving custom Admin bio edits and custom `portraitUrl`s.
 * 3. When a schema upgrade runs (`upgradeNewCatalogEntries`) and a default saint ships with seeded
 *    `missal` proper texts while the stored saint has none, hydrates `def.missal` without overwriting Admin edits.
 */
export function mergeSaintsWithEnrichedDefaults(
  defaults: SaintProfile[],
  incoming: SaintProfile[] | undefined,
  options: {
    deletedIds: ReadonlySet<string>;
    preserveDeletions: boolean;
    upgradeNewCatalogEntries: boolean;
    newCatalogIds: ReadonlySet<string>;
  }
): SaintProfile[] {
  const { deletedIds, preserveDeletions, upgradeNewCatalogEntries, newCatalogIds } = options;

  if (!Array.isArray(incoming)) {
    return defaults.filter((item) => !deletedIds.has(item.id));
  }

  const defaultById = new Map(defaults.map((item) => [item.id, item]));
  const filteredIncoming = incoming.filter(
    (item) => item && typeof item.id === 'string' && !deletedIds.has(item.id)
  );

  const enrichedIncoming = filteredIncoming.map((item) => {
    const def = defaultById.get(item.id);
    if (!def) return item;

    const mergedTranslations: SaintProfile['translations'] = { ...item.translations };
    let translationsChanged = false;

    for (const [langCode, defLoc] of Object.entries(def.translations)) {
      const incLoc = mergedTranslations[langCode];
      if (!incLoc) {
        mergedTranslations[langCode] = { ...defLoc };
        translationsChanged = true;
        continue;
      }

      const upgradeFull = shouldUpgradeBiographyField(incLoc.fullBiography, defLoc.fullBiography);
      const shouldAppendSpanishAppendixEn =
        upgradeNewCatalogEntries &&
        langCode === 'en' &&
        Boolean(defLoc.fullBiography?.includes('I. MARTYRS BEATIFIED 13 OCTOBER 2013')) &&
        Boolean(incLoc.fullBiography?.trim()) &&
        !incLoc.fullBiography.includes('I. MARTYRS BEATIFIED 13 OCTOBER 2013');
      const upgradeShort = !incLoc.shortBio?.trim() && Boolean(defLoc.shortBio?.trim());
      const upgradeQuote = !incLoc.famousQuote?.trim() && Boolean(defLoc.famousQuote?.trim());

      if (upgradeFull || shouldAppendSpanishAppendixEn || upgradeShort || upgradeQuote) {
        let nextFullBio = incLoc.fullBiography;
        if (upgradeFull) {
          nextFullBio = defLoc.fullBiography;
        } else if (shouldAppendSpanishAppendixEn) {
          const fullListIdx = defLoc.fullBiography.indexOf(
            'Full List of the Martyrs of the Vincentian Family'
          );
          const appendixIdx =
            fullListIdx >= 0
              ? fullListIdx
              : defLoc.fullBiography.indexOf('I. MARTYRS BEATIFIED 13 OCTOBER 2013');
          const appendixSlice =
            appendixIdx >= 0 ? defLoc.fullBiography.slice(appendixIdx).trim() : '';
          nextFullBio = appendixSlice
            ? `${incLoc.fullBiography.trim()}\n\n${appendixSlice}`
            : defLoc.fullBiography;
        }
        mergedTranslations[langCode] = {
          ...incLoc,
          fullBiography: nextFullBio,
          shortBio: upgradeShort ? defLoc.shortBio : incLoc.shortBio,
          famousQuote: upgradeQuote ? defLoc.famousQuote : incLoc.famousQuote,
        };
        translationsChanged = true;
      }
    }

    const shouldHydrateMissal =
      upgradeNewCatalogEntries &&
      hasPopulatedSaintMissal(def.missal) &&
      !hasPopulatedSaintMissal(item.missal);

    const shouldHydrateMissalCollectEn =
      !shouldHydrateMissal &&
      upgradeNewCatalogEntries &&
      Boolean(def.missal?.collectByLang?.en?.trim()) &&
      Boolean(item.missal) &&
      !item.missal?.collectByLang?.en?.trim();

    if (!translationsChanged && !shouldHydrateMissal && !shouldHydrateMissalCollectEn) {
      return item;
    }

    return {
      ...item,
      ...(translationsChanged ? { translations: mergedTranslations } : {}),
      ...(shouldHydrateMissal && def.missal
        ? {
            missal: {
              ...def.missal,
              commonFallback: item.missal?.commonFallback ?? def.missal.commonFallback,
            },
          }
        : shouldHydrateMissalCollectEn && item.missal && def.missal?.collectByLang?.en
          ? {
              missal: {
                ...item.missal,
                collectByLang: {
                  ...(item.missal.collectByLang ?? {}),
                  en: def.missal.collectByLang.en,
                },
              },
            }
          : {}),
    };
  });

  if (preserveDeletions) {
    if (!upgradeNewCatalogEntries) {
      return enrichedIncoming;
    }
    const seen = new Set(enrichedIncoming.map((item) => item.id));
    const additions = defaults.filter(
      (item) => newCatalogIds.has(item.id) && !seen.has(item.id) && !deletedIds.has(item.id)
    );
    return additions.length > 0 ? [...enrichedIncoming, ...additions] : enrichedIncoming;
  }

  const seen = new Set(enrichedIncoming.map((item) => item.id));
  const additions = defaults.filter((item) => !seen.has(item.id) && !deletedIds.has(item.id));
  return additions.length > 0 ? [...enrichedIncoming, ...additions] : enrichedIncoming;
}
