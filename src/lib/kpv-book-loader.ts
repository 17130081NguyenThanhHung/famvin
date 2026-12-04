import type {
  HourSectionItem,
  LiturgicalHourType,
  ResolvedLiturgicalDay,
  StructuredLiturgyBlock,
} from '../types/liturgy';

export const KPV_SOURCE_PDF_PATH =
  '/assets/aistudio/catholicinart.com_Ca_c_Gio___Kinh_Phu_ng_Vu__9ef88538.pdf';

export interface PdfHourSection {
  id: string;
  title: string;
  citation?: string;
  blocks: StructuredLiturgyBlock[];
}

export interface KpvPsalterDay {
  dayOfWeek: number;
  dayName: string;
  psalterWeek: 1 | 2 | 3 | 4;
  hours: Partial<Record<LiturgicalHourType, PdfHourSection[]>>;
}

export interface KpvPsalterWeekData {
  psalterWeek: 1 | 2 | 3 | 4;
  title: string;
  days: Record<string, KpvPsalterDay>;
}

export interface KpvComplineDay {
  dayOfWeek: number;
  dayName: string;
  sections: PdfHourSection[];
}

export interface KpvComplineData {
  title: string;
  days: Record<string, KpvComplineDay>;
}

export interface KpvSanctoraleEntry {
  id: string;
  mmdd: string;
  day: number;
  month: number;
  title: string;
  rankNote: string;
  commonRef: string;
  hours: Partial<Record<LiturgicalHourType, PdfHourSection[]>>;
  properSections: PdfHourSection[];
}

export interface KpvSanctoraleMonthData {
  month: number;
  title: string;
  entriesByDate: Record<string, KpvSanctoraleEntry[]>;
}

export interface KpvNamedHoursItem {
  slug: string;
  title: string;
  hours: Partial<Record<LiturgicalHourType, PdfHourSection[]>>;
}

export interface KpvCollectionData {
  title: string;
  items: Record<string, KpvNamedHoursItem>;
}

export interface KpvSeasonEntry {
  id: string;
  title: string;
  hours: Partial<Record<LiturgicalHourType, PdfHourSection[]>>;
  properSections?: PdfHourSection[];
}

export interface KpvSeasonData {
  season: string;
  title: string;
  entries: KpvSeasonEntry[];
}

export interface KpvBookIndex {
  sourcePdf: string;
  sourceTitle: string;
  totalPages: number;
  psalterWeeks: Record<
    string,
    {
      file: string;
      title: string;
      days: Record<string, { dayName: string; hours: LiturgicalHourType[] }>;
    }
  >;
  complineFile: string;
  sanctoraleMonths: Record<
    string,
    {
      file: string;
      title: string;
      dates: Record<
        string,
        Array<{ id: string; title: string; rankNote: string; commonRef: string }>
      >;
    }
  >;
  solemnities: Array<{ slug: string; title: string; hours: LiturgicalHourType[] }>;
  commons: Array<{ slug: string; title: string; hours: LiturgicalHourType[] }>;
  seasons: Record<
    string,
    {
      file: string;
      title: string;
      entryCount: number;
      entries: Array<{ id: string; title: string; hours: LiturgicalHourType[] }>;
    }
  >;
}

const jsonCache = new Map<string, Promise<unknown>>();

export function clearKpvBookMemoryCache(): void {
  jsonCache.clear();
}

async function fetchCachedJson<T>(relativeFile: string): Promise<T> {
  const url = `/data/kpv-book/${relativeFile}`;
  const existing = jsonCache.get(url);
  if (existing) {
    return existing as Promise<T>;
  }
  const req = fetch(url).then(async (res) => {
    if (!res.ok) {
      jsonCache.delete(url);
      throw new Error(`Failed to fetch KPV book data (${url}): HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  });
  jsonCache.set(url, req);
  return req;
}

export function loadKpvIndex(): Promise<KpvBookIndex> {
  return fetchCachedJson<KpvBookIndex>('index.json');
}

export function loadPsalterWeek(week: 1 | 2 | 3 | 4): Promise<KpvPsalterWeekData> {
  return fetchCachedJson<KpvPsalterWeekData>(`psalter-w${week}.json`);
}

export function loadCompline(): Promise<KpvComplineData> {
  return fetchCachedJson<KpvComplineData>('compline.json');
}

export function loadSanctoraleMonth(month: number): Promise<KpvSanctoraleMonthData> {
  const mm = String(Math.max(1, Math.min(12, month))).padStart(2, '0');
  return fetchCachedJson<KpvSanctoraleMonthData>(`sanctorale-${mm}.json`);
}

export function loadCommons(): Promise<KpvCollectionData> {
  return fetchCachedJson<KpvCollectionData>('commons.json');
}

export function loadSolemnities(): Promise<KpvCollectionData> {
  return fetchCachedJson<KpvCollectionData>('solemnities.json');
}

export function loadSeason(
  seasonKey: 'ADVENT' | 'LENT' | 'EASTER'
): Promise<KpvSeasonData> {
  const fileMap: Record<'ADVENT' | 'LENT' | 'EASTER', string> = {
    ADVENT: 'season-advent-christmas.json',
    LENT: 'season-lent.json',
    EASTER: 'season-easter.json',
  };
  return fetchCachedJson<KpvSeasonData>(fileMap[seasonKey]);
}

/**
 * Converts verbatim PDF sections into standard HourSectionItem records
 * compatible with StructuredLiturgyRenderer and LiturgyWorkspace.
 */
export function pdfSectionsToHourItems(
  sections: PdfHourSection[],
  idPrefix = 'pdf'
): HourSectionItem[] {
  return sections
    .filter((sec) => Array.isArray(sec.blocks) && sec.blocks.length > 0)
    .map((sec, idx) => ({
      id: `${idPrefix}-${sec.id || idx + 1}`,
      titleByLang: { vi: sec.title },
      citation: sec.citation,
      blocksByLang: { vi: sec.blocks },
    }));
}

/**
 * Resolves a Common slug from a PDF rubric note such as
 * "Lễ nhớ, xem Phần Chung Các Thánh Mục Tử".
 */
export function resolveCommonSlugFromRef(commonRef: string | undefined): string | null {
  if (!commonRef) return null;
  const text = commonRef.toLowerCase();
  if (text.includes('đức trinh nữ maria') || text.includes('đức maria') || text.includes('ảnh phép lạ')) return 'DUC_MARIA';
  if (text.includes('cung hiến')) return 'CUNG_HIEN';
  if (text.includes('tông đồ')) return 'THANH_TONG_DO';
  if (text.includes('tử đạo') || text.includes('martyr')) return 'THANH_TU_DAO';
  if (text.includes('mục tử') || text.includes('giám mục') || text.includes('bishop')) return 'THANH_MUC_TU';
  if (text.includes('tiến sĩ') || text.includes('tsĩ')) return 'THANH_TIEN_SI';
  if (text.includes('trinh nữ') || text.includes('virgin')) return 'THANH_TRINH_NU';
  if (text.includes('thánh nữ') || text.includes('hiền mẫu') || text.includes('nữ tử')) return 'THANH_NU';
  if (text.includes('thánh nam') || text.includes('tu sĩ') || text.includes('linh mục') || text.includes('giáo dân')) return 'THANH_NAM';
  return null;
}

/**
 * Infers the appropriate Common of Saints slug when a Vincentian Solemnity/Feast
 * does not have a dedicated entry in the General Roman Sanctorale PDF.
 */
export function inferCommonSlugForCelebration(params: {
  title?: string;
  slug?: string;
  color?: string;
}): string | null {
  const combined = `${params.title ?? ''} ${params.slug ?? ''}`.toLowerCase();
  if (combined.includes('miraculous-medal') || combined.includes('đức mẹ') || combined.includes('maria')) {
    return 'DUC_MARIA';
  }
  if (params.color === 'RED' || combined.includes('tử đạo') || combined.includes('martyr')) {
    return 'THANH_TU_DAO';
  }
  const fromRef = resolveCommonSlugFromRef(combined);
  if (fromRef) return fromRef;
  return 'THANH_NAM';
}

/**
 * Maps a resolved liturgical day to its corresponding verbatim seasonal KPV file & entry selector.
 */
export function resolveSeasonLookup(params: {
  season: string;
  seasonWeek: number;
  month: number;
  day: number;
  dayOfWeek: number;
  displayedSlug: string;
}): { seasonKey: 'ADVENT' | 'LENT' | 'EASTER'; entryId?: string; dayPrefix?: string } | null {
  const { season, seasonWeek, month, day, dayOfWeek, displayedSlug } = params;

  if (displayedSlug === 'holy-family') {
    return { seasonKey: 'ADVENT', entryId: 'advent-45' };
  }
  if (displayedSlug === 'christmas-day' || (season === 'CHRISTMAS' && month === 12 && day >= 25 && day <= 28)) {
    return { seasonKey: 'ADVENT', entryId: 'advent-46' };
  }
  if (season === 'ADVENT') {
    if (month === 12 && day >= 17 && day <= 24) {
      return { seasonKey: 'ADVENT', dayPrefix: `Ngày ${day} tháng 12` };
    }
    if (dayOfWeek === 0 && seasonWeek >= 1 && seasonWeek <= 4) {
      return { seasonKey: 'ADVENT', entryId: `advent-${seasonWeek}` };
    }
  }
  if (season === 'LENT' || season === 'TRIDUUM') {
    if (displayedSlug === 'ash-wednesday') return { seasonKey: 'LENT', entryId: 'lent-1' };
    if (season === 'LENT' && seasonWeek === 0) {
      if (dayOfWeek === 4) return { seasonKey: 'LENT', entryId: 'lent-2' };
      if (dayOfWeek === 5) return { seasonKey: 'LENT', entryId: 'lent-3' };
      if (dayOfWeek === 6) return { seasonKey: 'LENT', entryId: 'lent-4' };
    }
    const holyWeekMap: Record<string, string> = {
      'monday-holy-week': 'lent-5',
      'tuesday-holy-week': 'lent-6',
      'wednesday-holy-week': 'lent-7',
      'holy-thursday': 'lent-8',
      'good-friday': 'lent-9',
      'holy-saturday': 'lent-10',
    };
    if (holyWeekMap[displayedSlug]) {
      return { seasonKey: 'LENT', entryId: holyWeekMap[displayedSlug] };
    }
  }
  if (season === 'EASTER') {
    const easterMap: Record<string, string> = {
      'easter-sunday': 'easter-1',
      'monday-easter-octave': 'easter-2',
      'tuesday-easter-octave': 'easter-3',
      'wednesday-easter-octave': 'easter-4',
      'friday-easter-octave': 'easter-5',
      'saturday-easter-octave': 'easter-6',
    };
    if (easterMap[displayedSlug]) {
      return { seasonKey: 'EASTER', entryId: easterMap[displayedSlug] };
    }
  }
  return null;
}

/**
 * Pure helper that merges partial CMS proper sections (e.g., Admin-authored Proper Collect "Lời nguyện",
 * Proper Antiphon "Điệp ca", or Proper Hymn "Thánh thi") ON TOP of a full verbatim Psalter/Common hour
 * so the 4-Week Psalter psalms are preserved alongside Vincentian proper prayers.
 * If Admin authored a full custom hour (>= 3 sections), it replaces the base hour cleanly.
 */
export function mergeCmsProperOverridesIntoBaseSections(
  baseSections: HourSectionItem[],
  cmsProperSections: HourSectionItem[] | undefined
): HourSectionItem[] {
  if (!cmsProperSections || cmsProperSections.length === 0) {
    return baseSections;
  }
  if (baseSections.length === 0 || cmsProperSections.length >= 3) {
    return cmsProperSections;
  }

  const merged = baseSections.map((sec) => ({ ...sec }));

  for (const properSec of cmsProperSections) {
    const title = (properSec.titleByLang.vi ?? properSec.titleByLang.en ?? '').toLowerCase();
    if (/lời\s*nguyện|collect|oratio/i.test(title)) {
      const idx = merged.findIndex((s) =>
        /lời\s*nguyện|collect|oratio/i.test((s.titleByLang.vi ?? s.titleByLang.en ?? '').toLowerCase())
      );
      if (idx >= 0) {
        merged[idx] = properSec;
      } else {
        merged.push(properSec);
      }
    } else if (/thánh\s*thi|hymn/i.test(title)) {
      const idx = merged.findIndex((s) =>
        /thánh\s*thi|hymn/i.test((s.titleByLang.vi ?? s.titleByLang.en ?? '').toLowerCase())
      );
      if (idx >= 0) {
        merged[idx] = properSec;
      } else {
        merged.unshift(properSec);
      }
    } else if (/điệp\s*ca|antiphon|benedictus|magnificat/i.test(title)) {
      const idx = merged.findIndex((s) =>
        /tc\s*tin\s*mừng|thánh\s*ca\s*tin\s*mừng|benedictus|magnificat/i.test(
          (s.titleByLang.vi ?? s.titleByLang.en ?? '').toLowerCase()
        )
      );
      if (idx >= 0) {
        const existing = merged[idx];
        const nextBlocksByLang = { ...existing.blocksByLang };
        for (const [l, properBlocks] of Object.entries(properSec.blocksByLang)) {
          const baseBlocks = nextBlocksByLang[l] ?? [];
          const nonAnt = baseBlocks.filter((b) => b.type !== 'antiphon');
          nextBlocksByLang[l] = [...properBlocks, ...nonAnt];
        }
        merged[idx] = { ...existing, blocksByLang: nextBlocksByLang };
      } else {
        merged.push(properSec);
      }
    } else {
      merged.push(properSec);
    }
  }

  return merged;
}

/**
 * Pure helper that combines a verbatim base hour (from the 4-Week Psalter or Common of Saints)
 * with a feast/memorial's verbatim proper sections (proper Gospel Canticle antiphon and proper Collect).
 */
export function mergeMemorialWithBaseHour(
  baseSections: PdfHourSection[],
  entry: KpvSanctoraleEntry,
  activeHour: LiturgicalHourType
): PdfHourSection[] {
  const properHour = entry.hours[activeHour];

  // If the Sanctorale entry already contains a full proper hour (>= 2 sections), return verbatim.
  if (properHour && properHour.length >= 2) {
    return properHour;
  }

  const merged: PdfHourSection[] = baseSections.map((sec) => ({
    ...sec,
    blocks: [...sec.blocks],
  }));

  // 1. Apply verbatim proper antiphon for Morning Prayer (Benedictus) or Evening Prayer (Magnificat)
  const properAntiphonBlocks =
    properHour?.flatMap((sec) => sec.blocks.filter((b) => b.type === 'antiphon')) ?? [];

  if (properAntiphonBlocks.length > 0) {
    const canticleIdx = merged.findIndex((sec) =>
      /tc\s*tin\s*mừng|thánh\s*ca\s*tin\s*mừng|benedictus|magnificat/i.test(sec.title)
    );
    if (canticleIdx >= 0) {
      const existing = merged[canticleIdx];
      const nonAntiphons = existing.blocks.filter((b) => b.type !== 'antiphon');
      merged[canticleIdx] = {
        ...existing,
        blocks: [...properAntiphonBlocks, ...nonAntiphons],
      };
    } else {
      merged.unshift({
        id: `${entry.id}-proper-ant`,
        title: `Điệp ca lễ ${entry.title}`,
        blocks: properAntiphonBlocks,
      });
    }
  }

  // 2. Apply verbatim proper Collect ("Lời nguyện") from the Sanctorale entry
  const properCollect = entry.properSections.find((sec) =>
    /lời\s*nguyện/i.test(sec.title)
  );
  if (properCollect && properCollect.blocks.length > 0) {
    const collectIdx = merged.findIndex((sec) => /lời\s*nguyện/i.test(sec.title));
    if (collectIdx >= 0) {
      merged[collectIdx] = {
        ...properCollect,
        id: `${entry.id}-proper-collect`,
        title: 'Lời nguyện',
      };
    } else {
      merged.push({
        ...properCollect,
        id: `${entry.id}-proper-collect`,
        title: 'Lời nguyện',
      });
    }
  }

  return merged;
}

/**
 * Parses YYYY-MM-DD cleanly into month (1..12), day (1..31), mmdd ("MM-DD"), and dayOfWeek (0=Sun..6=Sat).
 */
export function parseLocalDateParts(localDateISO: string): {
  year: number;
  month: number;
  day: number;
  mmdd: string;
  dayOfWeek: number;
} {
  const [y, m, d] = localDateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  const mm = String(m || 1).padStart(2, '0');
  const dd = String(d || 1).padStart(2, '0');
  return {
    year: y,
    month: m || 1,
    day: d || 1,
    mmdd: `${mm}-${dd}`,
    dayOfWeek: dt.getUTCDay(),
  };
}

const SLUG_TO_SOLEMNITY: Record<string, string> = {
  'most-holy-trinity': 'CHUA_BA_NGOI',
  'corpus-christi': 'MINH_MAU_THANH',
  'sacred-heart': 'THANH_TAM',
  'immaculate-heart': 'TRAI_TIM_ME',
  'christ-the-king': 'KITO_VUA',
  'all-souls': 'CAU_CHO_TIN_HUU',
};

export interface VerbatimHourResolution {
  sections: HourSectionItem[];
  sourceLabel: string;
}

function normalizeDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function pickBestSanctoraleCandidate(
  candidates: KpvSanctoraleEntry[],
  displayedTitle?: string,
  displayedSlug?: string
): KpvSanctoraleEntry | undefined {
  if (candidates.length <= 1) return candidates[0];
  const targetTokens = normalizeDiacritics(`${displayedTitle ?? ''} ${displayedSlug ?? ''}`)
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 3 && !['thanh', 'le', 'linh', 'muc', 'giam', 'tu', 'dao', 'trinh', 'nu', 'saint'].includes(tok));

  if (targetTokens.length === 0) return candidates[0];

  let bestEntry = candidates[0];
  let bestScore = -1;

  for (const cand of candidates) {
    const normTitle = normalizeDiacritics(cand.title);
    let score = 0;
    for (const tok of targetTokens) {
      if (normTitle.includes(tok)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = cand;
    }
  }
  return bestEntry;
}

/**
 * Resolves the exact verbatim Vietnamese Liturgy of the Hours sections
 * from the extracted PDF book for the given liturgical day, hour, and active option.
 */
export async function resolveVerbatimPdfHourSections(params: {
  resolvedDay: ResolvedLiturgicalDay;
  activeHour: LiturgicalHourType;
  displayedSlug: string;
  displayedTitle?: string;
  displayedRankCode: string;
  isSeasonalOption: boolean;
  sourceMonth?: number;
  sourceDay?: number;
}): Promise<VerbatimHourResolution | null> {
  const {
    resolvedDay,
    activeHour,
    displayedSlug,
    displayedTitle,
    displayedRankCode,
    isSeasonalOption,
    sourceMonth,
    sourceDay,
  } = params;
  const { month, mmdd, dayOfWeek } = parseLocalDateParts(resolvedDay.localDateISO);

  // If a Solemnity was canonically transferred (e.g., Dec 8 -> Dec 9), look up its original Sanctorale date
  const lookupMonth = sourceMonth ?? month;
  const lookupMmdd =
    sourceMonth && sourceDay
      ? `${String(sourceMonth).padStart(2, '0')}-${String(sourceDay).padStart(2, '0')}`
      : mmdd;

  try {
    // 1. Night Prayer (Compline) — 7 verbatim days from compline.json
    if (activeHour === 'NIGHT_PRAYER') {
      const compline = await loadCompline();
      // On Saturday night / Eve of Solemnity (First Vespers active), use Saturday Night Prayer ("Thứ Bảy")
      const complineDayKey =
        resolvedDay.isFirstVespersActive && dayOfWeek !== 0
          ? '6'
          : String(dayOfWeek);
      const dayEntry = compline.days[complineDayKey] ?? compline.days['0'];
      if (!dayEntry) return null;
      return {
        sections: pdfSectionsToHourItems(dayEntry.sections, `compline-d${complineDayKey}`),
        sourceLabel: `Kinh Tối ${dayEntry.dayName} — Các Giờ Kinh Phụng Vụ`,
      };
    }

    // 2. Moveable Solemnities of the Lord / Mary / All Souls
    const solemnitySlug = SLUG_TO_SOLEMNITY[displayedSlug];
    if (solemnitySlug && !isSeasonalOption) {
      const solemnities = await loadSolemnities();
      const item = solemnities.items[solemnitySlug];
      const lookupHour =
        activeHour === 'EVENING_PRAYER_1' && !item?.hours[activeHour]
          ? 'EVENING_PRAYER_2'
          : activeHour;
      const secs = item?.hours[lookupHour];
      if (item && secs && secs.length > 0) {
        return {
          sections: pdfSectionsToHourItems(secs, `solemnity-${solemnitySlug}-${lookupHour}`),
          sourceLabel: `${item.title} — Các Giờ Kinh Phụng Vụ`,
        };
      }
    }

    // 3. Seasonal Proper Hours (Advent Sundays, Dec 17-24 O-Antiphons, Holy Family, Christmas, Ash Wednesday, Holy Week, Easter Octave)
    const seasonLookup = resolveSeasonLookup({
      season: resolvedDay.season,
      seasonWeek: resolvedDay.seasonWeek,
      month,
      day: parseLocalDateParts(resolvedDay.localDateISO).day,
      dayOfWeek,
      displayedSlug,
    });
    if (
      seasonLookup &&
      (isSeasonalOption ||
        displayedSlug === 'seasonal-default' ||
        displayedRankCode === 'SUNDAY_ADVENT_LENT_EASTER' ||
        displayedRankCode === 'TRIDUUM' ||
        displayedRankCode === 'ASH_WEDNESDAY_HOLY_WEEK' ||
        displayedRankCode === 'EASTER_OCTAVE' ||
        displayedRankCode === 'SOLEMNITY_LORD' ||
        displayedSlug === 'holy-family')
    ) {
      const seasonData = await loadSeason(seasonLookup.seasonKey);
      const lookupHour: LiturgicalHourType =
        activeHour === 'EVENING_PRAYER_1' ? 'EVENING_PRAYER_2' : activeHour;
      let matchedEntry = seasonLookup.entryId
        ? seasonData.entries.find((e) => e.id === seasonLookup.entryId)
        : undefined;
      if (!matchedEntry && seasonLookup.dayPrefix) {
        matchedEntry =
          seasonData.entries.find(
            (e) =>
              e.title.startsWith(seasonLookup.dayPrefix!) &&
              Boolean(e.hours[activeHour]?.length || e.hours[lookupHour]?.length)
          ) ?? seasonData.entries.find((e) => e.title.startsWith(seasonLookup.dayPrefix!));
      }
      const seasonSecs = matchedEntry?.hours[activeHour] ?? matchedEntry?.hours[lookupHour];
      if (matchedEntry && seasonSecs && seasonSecs.length > 0) {
        return {
          sections: pdfSectionsToHourItems(seasonSecs, `season-${matchedEntry.id}-${lookupHour}`),
          sourceLabel: `${matchedEntry.title} (${seasonData.title}) — Các Giờ Kinh Phụng Vụ`,
        };
      }
    }

    // 4. Sanctorale (12 months of fixed feasts/memorials in PDF, e.g. 12-03 St. Francis Xavier, 09-27 St. Vincent de Paul)
    if (!isSeasonalOption) {
      const index = await loadKpvIndex();
      const mmKey = String(lookupMonth).padStart(2, '0');
      const hasSanctoraleDate = Boolean(index.sanctoraleMonths[mmKey]?.dates[lookupMmdd]?.length);

      if (hasSanctoraleDate) {
        const monthData = await loadSanctoraleMonth(lookupMonth);
        const candidates = monthData.entriesByDate[lookupMmdd] ?? [];
        const entry = pickBestSanctoraleCandidate(candidates, displayedTitle, displayedSlug);

        if (entry) {
          const lookupHour: LiturgicalHourType =
            activeHour === 'EVENING_PRAYER_1' && !entry.hours[activeHour]
              ? 'EVENING_PRAYER_2'
              : activeHour;

          // Full proper feast in PDF (Solemnities & Feasts like 01-01, 03-19, 08-15, 11-01, 11-24, 12-08)
          const directSecs = entry.hours[lookupHour];
          if (directSecs && directSecs.length >= 2) {
            return {
              sections: pdfSectionsToHourItems(directSecs, `sanc-${entry.id}-${lookupHour}`),
              sourceLabel: `${entry.title} (${entry.day}/${entry.month}) — Các Giờ Kinh Phụng Vụ`,
            };
          }

          // Memorial or upgraded Solemnity/Feast referencing a Common (e.g., 3/12 Thánh Phanxicô Xaviê -> Phần Chung Các Thánh Mục Tử)
          const isHighRank =
            displayedRankCode.includes('SOLEMNITY') || displayedRankCode.includes('FEAST');
          const commonSlug =
            resolveCommonSlugFromRef(entry.commonRef || entry.rankNote) ??
            (isHighRank
              ? inferCommonSlugForCelebration({
                  title: displayedTitle,
                  slug: displayedSlug,
                  color: resolvedDay.primaryCelebration.color,
                })
              : null);

          let baseSections: PdfHourSection[] = [];
          let baseNote = '';

          if (isHighRank && commonSlug) {
            const commons = await loadCommons();
            const commonItem = commons.items[commonSlug];
            const commonSecs =
              commonItem?.hours[activeHour] ?? commonItem?.hours[lookupHour] ?? [];
            if (commonSecs.length > 0) {
              baseSections = commonSecs;
              baseNote = commonItem.title;
            }
          }

          if (baseSections.length === 0) {
            const psalter = await loadPsalterWeek(resolvedDay.psalterWeek);
            const targetDayKey = activeHour === 'EVENING_PRAYER_1' ? '0' : String(dayOfWeek);
            const dayData = psalter.days[targetDayKey] ?? psalter.days['0'];
            baseSections =
              dayData?.hours[activeHour] ??
              dayData?.hours[lookupHour] ??
              dayData?.hours.MORNING_PRAYER ??
              [];
            baseNote = `${psalter.title} · ${dayData?.dayName ?? ''}`;
          }

          if (baseSections.length > 0) {
            const merged = mergeMemorialWithBaseHour(baseSections, entry, lookupHour);
            return {
              sections: pdfSectionsToHourItems(merged, `sanc-merged-${entry.id}-${lookupHour}`),
              sourceLabel: `${entry.title} (${baseNote}) — Các Giờ Kinh Phụng Vụ`,
            };
          }
        }
      }

      // 4b. Vincentian Proper Solemnities & Feasts not in General Roman Sanctorale PDF (e.g., May 9 St. Louise, Jul 9 Clet, Jul 30 Jacobis, Sep 11 Perboyre, Nov 27 Miraculous Medal)
      const isProperHighRank =
        displayedRankCode.includes('SOLEMNITY') || displayedRankCode.includes('FEAST');
      if (isProperHighRank && displayedSlug !== 'seasonal-default') {
        const inferredCommon = inferCommonSlugForCelebration({
          title: displayedTitle,
          slug: displayedSlug,
          color: resolvedDay.primaryCelebration.color,
        });
        if (inferredCommon) {
          const commons = await loadCommons();
          const commonItem = commons.items[inferredCommon];
          const lookupHour: LiturgicalHourType =
            activeHour === 'EVENING_PRAYER_1' && !commonItem?.hours[activeHour]
              ? 'EVENING_PRAYER_2'
              : activeHour;
          const commonSecs =
            commonItem?.hours[activeHour] ?? commonItem?.hours[lookupHour] ?? [];
          if (commonItem && commonSecs.length > 0) {
            return {
              sections: pdfSectionsToHourItems(
                commonSecs,
                `common-${inferredCommon}-${displayedSlug}-${lookupHour}`
              ),
              sourceLabel: `${displayedTitle ?? displayedSlug} (${commonItem.title}) — Các Giờ Kinh Phụng Vụ`,
            };
          }
        }
      }
    }

    // 5. Default: Exact 4-Week Psalter verbatim for the current Psalter Week & day of week
    const psalter = await loadPsalterWeek(resolvedDay.psalterWeek);
    const targetDayKey = activeHour === 'EVENING_PRAYER_1' ? '0' : String(dayOfWeek);
    const dayData = psalter.days[targetDayKey] ?? psalter.days['0'];
    const lookupHour: LiturgicalHourType =
      activeHour === 'EVENING_PRAYER_1' && !dayData?.hours[activeHour]
        ? 'EVENING_PRAYER_2'
        : activeHour;
    const sections =
      dayData?.hours[lookupHour] ??
      dayData?.hours.EVENING_PRAYER_2 ??
      dayData?.hours.MORNING_PRAYER ??
      [];

    if (sections.length === 0) return null;

    return {
      sections: pdfSectionsToHourItems(
        sections,
        `psalter-w${resolvedDay.psalterWeek}-d${targetDayKey}-${lookupHour}`
      ),
      sourceLabel: `${psalter.title} · ${dayData?.dayName ?? ''} — Các Giờ Kinh Phụng Vụ`,
    };
  } catch (err) {
    console.warn('[KPV Book Loader] Fallback to CMS bundle:', err);
    return null;
  }
}
