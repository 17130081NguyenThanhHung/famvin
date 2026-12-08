import type {
  CommonOfSaintsCode,
  HourSectionItem,
  LiturgicalHourType,
} from '../types/liturgy';
import {
  extractSeasonalHourCycle,
  loadCommons,
  loadCompline,
  loadPsalterWeek,
  loadSeason,
  normalizeSeasonalMiddaySections,
  type PdfHourSection,
} from './kpv-book-loader';
import type { SeasonalLayerCode } from '../services/liturgical-slot-inheritance';

function pdfSectionsToHourItems(
  sections: PdfHourSection[],
  prefix: string
): HourSectionItem[] {
  const seen = new Map<string, number>();
  return sections.map((sec, idx) => {
    const rawId = `${prefix}-${sec.id || `s${idx + 1}`}`;
    const count = (seen.get(rawId) ?? 0) + 1;
    seen.set(rawId, count);
    return {
      id: count === 1 ? rawId : `${rawId}-${count}`,
      titleByLang: { vi: sec.title || `Phần ${idx + 1}` },
      ...(sec.citation ? { citation: sec.citation } : {}),
      blocksByLang: { vi: sec.blocks ?? [] },
    };
  });
}

/**
 * Loads verbatim Vietnamese KPV sections for a specific Psalter Week (1–4), Day of Week (0–6), and Hour.
 */
export async function loadKpvPsalterHourSections(
  psalterWeek: 1 | 2 | 3 | 4,
  dayOfWeek: number,
  hourType: LiturgicalHourType
): Promise<HourSectionItem[]> {
  try {
    const safeDow = ((Math.floor(dayOfWeek) % 7) + 7) % 7;

    if (hourType === 'NIGHT_PRAYER') {
      const compline = await loadCompline();
      const dayData = compline.days[String(safeDow)] ?? compline.days['0'];
      return pdfSectionsToHourItems(dayData?.sections ?? [], `kpv-compline-d${safeDow}`);
    }

    const weekData = await loadPsalterWeek(psalterWeek);
    const lookupDow = hourType === 'EVENING_PRAYER_1' ? 0 : safeDow;
    const dayData = weekData.days[String(lookupDow)] ?? weekData.days['0'];
    const raw =
      dayData?.hours?.[hourType] ??
      (hourType === 'EVENING_PRAYER_1' ? dayData?.hours?.EVENING_PRAYER_2 : undefined) ??
      [];
    const sliced = extractSeasonalHourCycle(raw, 0);
    return pdfSectionsToHourItems(sliced, `kpv-psalter-w${psalterWeek}-d${lookupDow}-${hourType}`);
  } catch {
    return [];
  }
}

/**
 * Loads verbatim Vietnamese KPV sections for one of the 9 canonical Commons of Saints.
 */
export async function loadKpvCommonHourSections(
  commonCode: CommonOfSaintsCode,
  hourType: LiturgicalHourType
): Promise<HourSectionItem[]> {
  try {
    const commons = await loadCommons();
    const item = commons.items[commonCode];
    if (!item) return [];
    const lookupHour: LiturgicalHourType =
      hourType === 'EVENING_PRAYER_1' && !item.hours[hourType]
        ? 'EVENING_PRAYER_2'
        : hourType;
    const raw = item.hours[hourType] ?? item.hours[lookupHour] ?? [];
    if (raw.length === 0) return [];
    const sliced = extractSeasonalHourCycle(raw, 0);
    const normalized =
      hourType === 'MIDDAY_TERCE' || hourType === 'MIDDAY_SEXT' || hourType === 'MIDDAY_NONE'
        ? normalizeSeasonalMiddaySections(sliced, hourType)
        : sliced;
    return pdfSectionsToHourItems(normalized, `kpv-common-${commonCode}-${hourType}`);
  } catch {
    return [];
  }
}

/**
 * Loads a representative verbatim Vietnamese KPV seasonal entry for Advent, Christmas, Lent, Triduum, or Easter.
 */
export async function loadKpvSeasonHourSections(
  seasonCode: SeasonalLayerCode,
  hourType: LiturgicalHourType
): Promise<HourSectionItem[]> {
  try {
    if (seasonCode === 'ORDINARY') return [];
    const fileKey: 'ADVENT' | 'LENT' | 'EASTER' =
      seasonCode === 'ADVENT' || seasonCode === 'CHRISTMAS'
        ? 'ADVENT'
        : seasonCode === 'LENT' || seasonCode === 'TRIDUUM'
          ? 'LENT'
          : 'EASTER';
    const data = await loadSeason(fileKey);
    const entries = data.entries ?? [];
    if (entries.length === 0) return [];

    // Pick best matching seasonal entry
    let matched = entries[0];
    if (seasonCode === 'CHRISTMAS') {
      matched =
        entries.find((e) => /giáng\s*sinh/i.test(e.title)) ??
        entries.find((e) => /mùa\s*giáng/i.test(e.title)) ??
        entries[0];
    } else if (seasonCode === 'TRIDUUM') {
      matched =
        entries.find((e) => /thứ\s*năm\s*tuần\s*thánh|thứ\s*sáu\s*tuần\s*thánh|tam\s*nhật/i.test(e.title)) ??
        entries[0];
    }

    const lookupHour: LiturgicalHourType =
      hourType === 'EVENING_PRAYER_1' && !matched.hours[hourType]
        ? 'EVENING_PRAYER_2'
        : hourType;
    const raw = matched.hours[hourType] ?? matched.hours[lookupHour] ?? [];
    if (raw.length === 0) return [];
    const sliced = extractSeasonalHourCycle(raw, 0);
    const normalized =
      hourType === 'MIDDAY_TERCE' || hourType === 'MIDDAY_SEXT' || hourType === 'MIDDAY_NONE'
        ? normalizeSeasonalMiddaySections(sliced, hourType)
        : sliced;
    return pdfSectionsToHourItems(normalized, `kpv-season-${seasonCode}-${hourType}`);
  } catch {
    return [];
  }
}
