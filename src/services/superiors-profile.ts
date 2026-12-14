import type { SuperiorGeneralProfile } from '../types/heritage';
import { localizeSuperiorName, pickLocalized } from '../lib/i18n';

/** Convert a positive integer (1..100) to standard uppercase Roman numeral. */
export function formatRomanNumeral(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return String(num);
  const table: [number, string][] = [
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.floor(num);
  let out = '';
  for (const [val, sym] of table) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

/** Normalize Vietnamese / Latin diacritics for forgiving search matching. */
export function normalizeForSearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

/** Format term range e.g. "2016 – Hiện nay" or "1625 – 1660". */
export function formatSuperiorTerm(
  sup: Pick<SuperiorGeneralProfile, 'termStartYear' | 'termEndYear'>,
  presentLabel: string
): string {
  return `${sup.termStartYear} – ${sup.termEndYear ?? presentLabel}`;
}

/** Extract clean 2-letter archival monogram initials for fallback portraits. */
export function getSuperiorInitials(fullName: string): string {
  const cleaned = fullName
    .replace(/\([^)]*\)/g, ' ')
    .replace(/(?:^|[\s,])C\.?\s*M\.?(?=$|[\s,])/gi, ' ')
    .replace(/(?:^|\s)(Cha|Thánh|Fr\.?|St\.?|Père|Padre|San|Saint)(?=\s|$)/gi, ' ')
    .replace(/[,.;:]+/g, ' ')
    .trim();
  const parts = cleaned.split(/\s+/).filter((p) => /\p{L}/u.test(p));
  if (parts.length === 0) return 'CM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Filter Superiors General across name, Roman numeral, order, term, birthplace, education, bio, and General Assemblies. */
export function filterSuperiors(
  list: SuperiorGeneralProfile[],
  query: string,
  lang: string
): SuperiorGeneralProfile[] {
  const q = normalizeForSearch(query);
  if (!q) return list;

  return list.filter((sup) => {
    const loc = pickLocalized(sup.translations, lang);
    if (!loc) return false;
    const haystacks = [
      localizeSuperiorName(loc.fullName, lang),
      loc.fullName,
      loc.birthPlace ?? '',
      loc.education ?? '',
      loc.summaryBio,
      sup.birthDate ?? '',
      sup.deathDate ?? '',
      sup.perpetualVowsDate ?? '',
      sup.ordinationDate ?? '',
      sup.nationalityCode,
      String(sup.termStartYear),
      sup.termEndYear ? String(sup.termEndYear) : '',
      String(sup.orderNumber),
      formatRomanNumeral(sup.orderNumber),
      ...sup.generalAssemblies.flatMap((ga) => [
        String(ga.number),
        formatRomanNumeral(ga.number),
        String(ga.year),
        ga.location,
        ga.themeByLang?.[lang] ?? ga.themeByLang?.vi ?? '',
        ga.summaryByLang?.[lang] ?? ga.summaryByLang?.vi ?? '',
      ]),
    ];
    return haystacks.some((h) => normalizeForSearch(h).includes(q));
  });
}

/**
 * Detects pre-upgrade legacy snapshots where #8 Louis de Bras was omitted and #24/#25 duplicated Fr. Tomaž Mavrič.
 */
function isLegacyShiftedSuperiorsSnapshot(incoming: SuperiorGeneralProfile[]): boolean {
  const sg24 = incoming.find((s) => s.id === 'sg-24');
  const sg08 = incoming.find((s) => s.id === 'sg-08');
  const sg24Name = sg24?.translations?.vi?.fullName ?? '';
  const sg08Name = sg08?.translations?.vi?.fullName ?? '';
  const duplicatedMavric = /mavri[cč]/i.test(sg24Name) && /nhi[eệ]m\s*k[yỳ]\s*I/i.test(sg24Name);
  const shiftedJacquier = /jacquier/i.test(sg08Name);
  return duplicatedMavric || shiftedJacquier;
}

export interface MergeSuperiorsOptions {
  deletedIds?: Iterable<string>;
  preserveDeletions?: boolean;
}

/**
 * Merges newly enriched default Superiors General (portraits, biographical fields, 43 General Assemblies)
 * with cached IndexedDB/Firestore snapshots while preserving genuine Admin edits, deletions, and any added #26+ Superiors.
 */
export function mergeSuperiorsWithEnrichedDefaults(
  defaults: SuperiorGeneralProfile[],
  incoming?: SuperiorGeneralProfile[],
  options?: MergeSuperiorsOptions
): SuperiorGeneralProfile[] {
  const deletedSet = new Set<string>(options?.deletedIds ?? []);
  const preserveDeletions = Boolean(options?.preserveDeletions);

  if (!Array.isArray(incoming)) {
    return defaults.filter((d) => !deletedSet.has(d.id));
  }

  if (incoming.length === 0) {
    return preserveDeletions ? [] : defaults.filter((d) => !deletedSet.has(d.id));
  }

  const filteredIncoming = incoming.filter((item) => !deletedSet.has(item.id));
  const defaultIds = new Set(defaults.map((d) => d.id));
  const customExtras = filteredIncoming.filter((item) => !defaultIds.has(item.id));

  // If the incoming cache came from the pre-upgrade shifted 25-list (missing Louis de Bras, duplicating #24/#25),
  // upgrade cleanly to the authoritative 25 defaults (minus any deleted IDs) while retaining any custom #26+ entries.
  if (isLegacyShiftedSuperiorsSnapshot(filteredIncoming)) {
    const cleanDefaults = defaults.filter((d) => !deletedSet.has(d.id));
    return customExtras.length > 0 ? [...cleanDefaults, ...customExtras] : cleanDefaults;
  }

  const incomingById = new Map(filteredIncoming.map((item) => [item.id, item]));

  const mergedDefaults: SuperiorGeneralProfile[] = [];
  for (const def of defaults) {
    if (deletedSet.has(def.id)) continue;
    const inc = incomingById.get(def.id);
    if (!inc) {
      // Once CMS is initialized, do NOT resurrect Superiors removed by Admin
      if (!preserveDeletions) {
        mergedDefaults.push(def);
      }
      continue;
    }

    const mergedTranslations: SuperiorGeneralProfile['translations'] = { ...def.translations };
    for (const [langCode, incTrans] of Object.entries(inc.translations ?? {})) {
      const defTrans = def.translations[langCode];
      if (!defTrans) {
        mergedTranslations[langCode] = incTrans;
      } else {
        mergedTranslations[langCode] = {
          fullName: incTrans.fullName?.trim() ? incTrans.fullName : defTrans.fullName,
          birthPlace: incTrans.birthPlace?.trim() ? incTrans.birthPlace : defTrans.birthPlace,
          education: incTrans.education?.trim() ? incTrans.education : defTrans.education,
          summaryBio: incTrans.summaryBio?.trim() ? incTrans.summaryBio : defTrans.summaryBio,
          pastoralLetters:
            Array.isArray(incTrans.pastoralLetters) && incTrans.pastoralLetters.length > 0
              ? incTrans.pastoralLetters
              : defTrans.pastoralLetters,
        };
      }
    }

    const incomingHasDetailedAssemblies =
      Array.isArray(inc.generalAssemblies) &&
      inc.generalAssemblies.length > 0 &&
      inc.generalAssemblies.some((ga) => Boolean(ga.summaryByLang?.vi || ga.summaryByLang?.en));

    mergedDefaults.push({
      ...def,
      ...inc,
      portraitUrl: inc.portraitUrl?.trim() ? inc.portraitUrl : def.portraitUrl,
      birthYear: inc.birthYear ?? def.birthYear,
      deathYear: inc.deathYear !== undefined ? inc.deathYear : def.deathYear,
      birthDate: inc.birthDate?.trim() ? inc.birthDate : def.birthDate,
      deathDate: inc.deathDate !== undefined ? inc.deathDate : def.deathDate,
      perpetualVowsDate: inc.perpetualVowsDate?.trim()
        ? inc.perpetualVowsDate
        : def.perpetualVowsDate,
      ordinationDate: inc.ordinationDate?.trim() ? inc.ordinationDate : def.ordinationDate,
      isCurrent: inc.isCurrent !== undefined ? inc.isCurrent : def.isCurrent,
      generalAssemblies: incomingHasDetailedAssemblies
        ? inc.generalAssemblies
        : def.generalAssemblies,
      translations: mergedTranslations,
    });
  }

  return customExtras.length > 0 ? [...mergedDefaults, ...customExtras] : mergedDefaults;
}

export type SuperiorSortOrder = 'newest_first' | 'oldest_first';

/** Check whether a Superior General profile represents the current incumbent. */
export function isIncumbentSuperior(
  sup: Pick<SuperiorGeneralProfile, 'isCurrent' | 'termEndYear'>
): boolean {
  return Boolean(sup.isCurrent || sup.termEndYear === null);
}

/**
 * Sort Superiors General by order number / tenure without mutating the source array.
 * Default is `newest_first` (current incumbent #25 first, descending to Founder #1).
 */
export function sortSuperiors(
  list: SuperiorGeneralProfile[],
  order: SuperiorSortOrder = 'newest_first'
): SuperiorGeneralProfile[] {
  return [...list].sort((a, b) => {
    const orderDiff = a.orderNumber - b.orderNumber;
    if (orderDiff !== 0) {
      return order === 'newest_first' ? -orderDiff : orderDiff;
    }
    const yearDiff = a.termStartYear - b.termStartYear;
    if (yearDiff !== 0) {
      return order === 'newest_first' ? -yearDiff : yearDiff;
    }
    const incumbentDiff = Number(isIncumbentSuperior(a)) - Number(isIncumbentSuperior(b));
    return order === 'newest_first' ? -incumbentDiff : incumbentDiff;
  });
}

/**
 * Resolve true historical predecessor (#n-1) and successor (#n+1) from an ascending
 * chronological list, independent of the user's current visual sort order.
 */
export function getAdjacentSuperiors(
  chronologicalAsc: SuperiorGeneralProfile[],
  selectedId: string
): { prev: SuperiorGeneralProfile | null; next: SuperiorGeneralProfile | null } {
  const idx = chronologicalAsc.findIndex((s) => s.id === selectedId);
  if (idx < 0) return { prev: null, next: null };
  return {
    prev: idx > 0 ? chronologicalAsc[idx - 1] : null,
    next: idx < chronologicalAsc.length - 1 ? chronologicalAsc[idx + 1] : null,
  };
}

/** Find the default-selected Superior General (prefer current incumbent or first item). */
export function resolveInitialSuperiorId(
  list: SuperiorGeneralProfile[],
  preferIncumbent = true
): string {
  if (list.length === 0) return '';
  if (preferIncumbent) {
    const incumbent = list.find((s) => isIncumbentSuperior(s));
    if (incumbent) return incumbent.id;
  }
  return list[0].id;
}

