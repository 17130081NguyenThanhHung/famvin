import type {
  CelebrationRecord,
  HoursContentBundle,
  HourSectionItem,
  HourSlotOverridesBundle,
  LiturgicalHourType,
  StructuredLiturgyBlock,
} from '../types/liturgy';
import type { SaintProfile } from '../types/heritage';
import {
  findMissalFeastForCelebration,
  getMissalFeastPrayers,
  type VincentianMissalArchive,
  type VincentianMissalFeast,
} from '../lib/vincentian-missal-loader';
import {
  makeFeastLayerKey,
  makeVincentianLayerKey,
} from './liturgical-slot-inheritance';
import { richHtmlToPlainText } from '../lib/rich-text-sanitizer';
import { splitBiographyParagraphs } from './saints-enrichment';
import { getVincentianProperEnBySlug } from '../data/vincentian-propers-en';

export interface ParsedDayMonth {
  month: number;
  day: number;
  ddmm: string;
  mmdd: string;
}

const MAX_DAYS_IN_MONTH = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function toValidDayMonth(monthRaw: unknown, dayRaw: unknown): ParsedDayMonth | null {
  const month =
    typeof monthRaw === 'number'
      ? Math.trunc(monthRaw)
      : typeof monthRaw === 'string' && /^\d+$/.test(monthRaw.trim())
        ? Number.parseInt(monthRaw.trim(), 10)
        : Number.NaN;
  const day =
    typeof dayRaw === 'number'
      ? Math.trunc(dayRaw)
      : typeof dayRaw === 'string' && /^\d+$/.test(dayRaw.trim())
        ? Number.parseInt(dayRaw.trim(), 10)
        : Number.NaN;

  if (!Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > MAX_DAYS_IN_MONTH[month]) return null;

  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return {
    month,
    day,
    ddmm: `${dd}/${mm}`,
    mmdd: `${mm}-${dd}`,
  };
}

/**
 * Normalizes flexible liturgical date inputs into canonical `{ month, day, ddmm, mmdd }`.
 * Supports:
 * - Vietnamese slash format `DD/MM` or `D/M` (e.g. `"10/12"`, `"4/1"`, `"04/01"`)
 * - ISO date strings `YYYY-MM-DD` (e.g. `"2026-12-10"`)
 * - Hyphen month-day `MM-DD` or `M-D` (e.g. `"12-10"`, `"1-4"`)
 * - Structured objects `{ fixedMonth, fixedDay }`, `{ feastMonth, feastDay }`, or `{ feastDate }`
 */
export function parseFlexibleDayMonth(
  input:
    | string
    | {
        fixedMonth?: number | string | null;
        fixedDay?: number | string | null;
        feastMonth?: number | string | null;
        feastDay?: number | string | null;
        feastDate?: string | null;
      }
    | null
    | undefined
): ParsedDayMonth | null {
  if (!input) return null;

  if (typeof input === 'object') {
    const fromFixed = toValidDayMonth(input.fixedMonth, input.fixedDay);
    if (fromFixed) return fromFixed;

    const fromFeast = toValidDayMonth(input.feastMonth, input.feastDay);
    if (fromFeast) return fromFeast;

    if (typeof input.feastDate === 'string' && input.feastDate.trim()) {
      return parseFlexibleDayMonth(input.feastDate);
    }
    return null;
  }

  const trimmed = input.trim();
  if (!trimmed) return null;

  // YYYY-MM-DD (or YYYY/MM/DD)
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    return toValidDayMonth(isoMatch[2], isoMatch[3]);
  }

  // DD/MM (Vietnamese standard: day first, month second)
  const slashMatch = /^(\d{1,2})\s*\/\s*(\d{1,2})$/.exec(trimmed);
  if (slashMatch) {
    return toValidDayMonth(slashMatch[2], slashMatch[1]);
  }

  // MM-DD (canonical archive key: month first, day second)
  const dashMatch = /^(\d{1,2})\s*-\s*(\d{1,2})$/.exec(trimmed);
  if (dashMatch) {
    return toValidDayMonth(dashMatch[1], dashMatch[2]);
  }

  return null;
}

/**
 * Checks whether a celebration record belongs to the Vincentian Family proper calendar.
 */
export function isVincentianProperCelebration(cel: CelebrationRecord | null | undefined): boolean {
  if (!cel || cel.celebrationType !== 'FIXED_DATE') return false;
  return (
    cel.calendarScope === 'VINCENTIAN_FAMILY' ||
    cel.calendarScope === 'BRANCH_SPECIFIC' ||
    cel.id === 'cel-vincent' ||
    cel.id === 'cel-conversion-paul'
  );
}

/**
 * Rejoins PDF line-wrap splits inside Missal Collect paragraphs cleanly
 * (e.g. `"...nguồn mạch Ơn"` + `"Cứu Độ."` -> `"...nguồn mạch Ơn Cứu Độ."`).
 */
export function normalizeMissalCollectParagraphs(rawLines: string[] | undefined): string[] {
  if (!Array.isArray(rawLines) || rawLines.length === 0) return [];
  const merged: string[] = [];
  for (const raw of rawLines) {
    const line = (raw ?? '').replace(/\s+/g, ' ').trim();
    if (!line) continue;
    if (merged.length > 0) {
      const prev = merged[merged.length - 1];
      const prevEndsSentence = /[.!?…:;”"]$/.test(prev);
      const isClosingFormula = /^Chúng con cầu xin/i.test(line);
      if (!prevEndsSentence && !isClosingFormula) {
        merged[merged.length - 1] = `${prev} ${line}`;
        continue;
      }
    }
    merged.push(line);
  }
  return merged;
}

function slotTextToBlocks(slot?: { textByLang?: Record<string, string> }, lang = 'vi'): StructuredLiturgyBlock[] | null {
  const raw = (slot?.textByLang?.[lang] ?? slot?.textByLang?.vi ?? '').trim();
  if (!raw) return null;
  const paras = raw
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paras.length === 0) return null;
  return paras.map((text) => ({ type: 'paragraph', text }));
}

const COLLECT_TITLE_RE = /^(?:lời\s+nguyện(?:\s+kết)?|prayer|collect|oratio)\b/i;
const READING_2_TITLE_RE = /^(?:bài\s+đọc\s+(?:2|ii)|second\s+reading)\b/i;
const KET_THUC_TITLE_RE = /^(?:kết\s+thúc|conclusion|blessing|dismissal)\b/i;

export interface VincentianMemorialAssemblyInput {
  sections: HourSectionItem[];
  activeHour: LiturgicalHourType;
  celebrationSlug: string;
  celebrationTitle: string;
  linkedSaintIds?: string[];
  lang: string;
  isCommemoration: boolean;
  isVincentianProper: boolean;
  hourSlotOverrides?: HourSlotOverridesBundle;
  hoursContent?: HoursContentBundle;
  missalFeast?: VincentianMissalFeast | null;
  linkedSaints?: SaintProfile[];
}

export interface VincentianMemorialAssemblyResult {
  sections: HourSectionItem[];
  usedProperCollect: boolean;
  usedProperReading2: boolean;
  collectSource?: 'CMS_SLOT' | 'CMS_HOUR' | 'MISSAL' | 'SAINT_BIO';
  reading2Source?: 'CMS_SLOT' | 'CMS_HOUR' | 'MISSAL' | 'SAINT_BIO';
}

/**
 * Pure deterministic assembler that enriches a Vincentian Memorial (both regular/Early Advent
 * Optional/Obligatory Memorials like 10/12 Bl. Marc Antonio Durando AND Late Advent / Lent
 * Commemorations like 18/12 Bl. Giulia Nemesia Valle) with:
 * 1. Office of Readings Reading II (Tiểu sử Thánh / Chân phước from CMS > Missal > Heritage Saint bio)
 * 2. Proper Collect ("Lời nguyện riêng" from CMS > Missal COLLECT > Saint bio prayer)
 *
 * Guarantees:
 * - Never touches Night Prayer (`NIGHT_PRAYER`).
 * - In full Memorial mode, keeps Weekday Psalter & Antiphons intact while injecting Proper Reading II
 *   (in Office of Readings) and Proper Collect (in Office of Readings, Morning, Midday, Evening).
 * - In Commemoration mode, keeps 100% of the Privileged Weekday hour intact (including seasonal Collect)
 *   and appends `Bài đọc II · Kỷ niệm` + `Lời nguyện Kỷ niệm` non-destructively.
 */
export function assembleVincentianMemorialHourSections(
  input: VincentianMemorialAssemblyInput
): VincentianMemorialAssemblyResult {
  const {
    sections,
    activeHour,
    celebrationSlug,
    celebrationTitle,
    lang,
    isCommemoration,
    isVincentianProper,
    hourSlotOverrides,
    hoursContent,
    missalFeast,
    linkedSaints = [],
  } = input;

  if (
    activeHour === 'NIGHT_PRAYER' ||
    !celebrationSlug ||
    celebrationSlug === 'seasonal-default' ||
    (!isVincentianProper && !isCommemoration)
  ) {
    return {
      sections,
      usedProperCollect: false,
      usedProperReading2: false,
    };
  }

  const safeTitle = celebrationTitle.trim() || 'Vị Thánh';

  // 1. Resolve highest-priority Proper Collect
  const vSlots = hourSlotOverrides?.[makeVincentianLayerKey(celebrationSlug)];
  const gSlots = hourSlotOverrides?.[makeFeastLayerKey(celebrationSlug)];
  const slotHour =
    vSlots?.[activeHour] ??
    vSlots?.MORNING_PRAYER ??
    gSlots?.[activeHour] ??
    gSlots?.MORNING_PRAYER;
  const oorSlots = vSlots?.OFFICE_OF_READINGS ?? gSlots?.OFFICE_OF_READINGS;

  const cmsProperBundle = hoursContent?.[celebrationSlug];
  const cmsPrayerSec =
    cmsProperBundle?.[activeHour]?.find((s) =>
      COLLECT_TITLE_RE.test((s.titleByLang[lang] ?? s.titleByLang.vi ?? '').trim())
    ) ??
    cmsProperBundle?.MORNING_PRAYER?.find((s) =>
      COLLECT_TITLE_RE.test((s.titleByLang[lang] ?? s.titleByLang.vi ?? '').trim())
    );
  const cmsReading2Sec = cmsProperBundle?.OFFICE_OF_READINGS?.find((s) =>
    READING_2_TITLE_RE.test((s.titleByLang[lang] ?? s.titleByLang.vi ?? '').trim())
  );
  const cmsResp2Sec = cmsProperBundle?.OFFICE_OF_READINGS?.find((s) =>
    /^(?:xướng\s+đáp\s+(?:2|ii)|second\s+responsory)\b/i.test(
      (s.titleByLang[lang] ?? s.titleByLang.vi ?? '').trim()
    )
  );

  // Extract Missal COLLECT
  const missalCollectPart = missalFeast
    ? getMissalFeastPrayers(missalFeast).find((p) => p.partType === 'COLLECT')
    : null;
  const missalCollectParas = normalizeMissalCollectParagraphs(
    missalCollectPart?.paragraphs ?? missalCollectPart?.lines
  );
  const missalCollectBlocks: StructuredLiturgyBlock[] | null =
    missalCollectParas.length > 0
      ? missalCollectParas.map((text) => ({ type: 'paragraph', text }))
      : null;

  const vincentianProperEn = lang === 'en' ? getVincentianProperEnBySlug(celebrationSlug) : undefined;
  const enProperCollectBlocks: StructuredLiturgyBlock[] | null =
    vincentianProperEn?.concludingPrayerEn
      ? vincentianProperEn.concludingPrayerEn
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean)
          .map((text) => ({ type: 'paragraph' as const, text }))
      : null;

  let collectBlocks: StructuredLiturgyBlock[] | null = null;
  let collectSource: VincentianMemorialAssemblyResult['collectSource'];

  const slotCollect = slotTextToBlocks(slotHour?.slot_prayer, lang);
  const cmsHourCollect =
    lang === 'en'
      ? cmsPrayerSec?.blocksByLang?.en ?? null
      : cmsPrayerSec?.blocksByLang?.[lang] ?? cmsPrayerSec?.blocksByLang?.vi ?? null;

  if (slotCollect && slotCollect.length > 0) {
    collectBlocks = slotCollect;
    collectSource = 'CMS_SLOT';
  } else if (cmsHourCollect && cmsHourCollect.length > 0) {
    collectBlocks = cmsHourCollect;
    collectSource = 'CMS_HOUR';
  } else if (enProperCollectBlocks && enProperCollectBlocks.length > 0) {
    collectBlocks = enProperCollectBlocks;
    collectSource = 'MISSAL';
  } else if (missalCollectBlocks && missalCollectBlocks.length > 0) {
    collectBlocks = missalCollectBlocks;
    collectSource = 'MISSAL';
  }

  // 2. Resolve Office of Readings Reading II (Biography of the Saint / Blessed)
  let reading2Blocks: StructuredLiturgyBlock[] | null = null;
  let reading2Citation: string | undefined;
  let reading2Source: VincentianMemorialAssemblyResult['reading2Source'];

  if (activeHour === 'OFFICE_OF_READINGS') {
    const slotR2 = slotTextToBlocks(oorSlots?.slot_reading_2, lang);
    const cmsHourR2 =
      lang === 'en'
        ? cmsReading2Sec?.blocksByLang?.en ?? null
        : cmsReading2Sec?.blocksByLang?.[lang] ?? cmsReading2Sec?.blocksByLang?.vi ?? null;

    if (slotR2 && slotR2.length > 0) {
      reading2Blocks = slotR2;
      reading2Source = 'CMS_SLOT';
    } else if (cmsHourR2 && cmsHourR2.length > 0) {
      reading2Blocks = cmsHourR2;
      reading2Citation = cmsReading2Sec?.citation;
      reading2Source = 'CMS_HOUR';
    } else if (lang === 'en' && vincentianProperEn?.biographyEn) {
      const enBioParas = splitBiographyParagraphs(vincentianProperEn.biographyEn);
      if (enBioParas.length > 0) {
        reading2Blocks = enBioParas.map((text) => ({ type: 'paragraph', text }));
        reading2Citation = 'Propers of the Liturgy of the Hours (CM & DC)';
        reading2Source = 'SAINT_BIO';
      }
    } else if (
      missalFeast &&
      Array.isArray(missalFeast.biographyParagraphs) &&
      missalFeast.biographyParagraphs.length > 0
    ) {
      const bioParas = missalFeast.biographyParagraphs
        .map((p) => (p ?? '').trim())
        .filter(Boolean);
      if (bioParas.length > 0) {
        reading2Blocks = bioParas.map((text) => ({ type: 'paragraph', text }));
        reading2Citation =
          lang === 'vi'
            ? 'Sách Lễ Riêng Gia Đình Vinh Sơn'
            : 'Proper Missal of the Vincentian Family';
        reading2Source = 'MISSAL';
      }
    } else if (linkedSaints.length > 0) {
      const primarySaint = linkedSaints[0];
      const loc =
        primarySaint.translations[lang] ??
        primarySaint.translations.vi ??
        primarySaint.translations.en;
      const plainBio = richHtmlToPlainText(loc?.fullBiography ?? loc?.shortBio ?? '').trim();
      const paras = splitBiographyParagraphs(plainBio);
      if (paras.length > 0) {
        reading2Blocks = paras.map((text) => ({ type: 'paragraph', text }));
        reading2Citation =
          lang === 'vi' ? 'Tiểu sử Gia Đình Vinh Sơn' : 'Vincentian Family Biography';
        reading2Source = 'SAINT_BIO';
      }
    }
  }

  const resp2Blocks =
    slotTextToBlocks(oorSlots?.slot_responsory_2, lang) ??
    cmsResp2Sec?.blocksByLang?.[lang] ??
    cmsResp2Sec?.blocksByLang?.vi ??
    null;

  const out = [...sections];
  let usedProperReading2 = false;
  let usedProperCollect = false;

  // MODE A: Commemoration (Lent weekdays & Dec 17–24 Late Advent) — append non-destructively
  if (isCommemoration) {
    if (
      activeHour === 'OFFICE_OF_READINGS' &&
      reading2Blocks &&
      reading2Blocks.length > 0 &&
      !out.some((s) => s.id.startsWith('comm-reading2-'))
    ) {
      const r2Note: StructuredLiturgyBlock = {
        type: 'rubric',
        label: 'NOTE',
        text:
          lang === 'vi'
            ? `(Kỷ niệm ${safeTitle}: có thể đọc thêm Bài đọc II tiểu sử vị Thánh sau Bài đọc II của ngày trong mùa)`
            : `(Commemoration of ${safeTitle}: optional hagiographical Second Reading after the seasonal reading)`,
      };
      const r2Sec: HourSectionItem = {
        id: `comm-reading2-${celebrationSlug}`,
        titleByLang: {
          vi: `Bài đọc II · Kỷ niệm ${safeTitle}`,
          en: `Second Reading · Commemoration of ${safeTitle}`,
          [lang]:
            lang === 'vi'
              ? `Bài đọc II · Kỷ niệm ${safeTitle}`
              : `Second Reading · Commemoration of ${safeTitle}`,
        },
        citation: reading2Citation,
        blocksByLang: {
          vi: [r2Note, ...reading2Blocks],
          [lang]: [r2Note, ...reading2Blocks],
        },
      };
      const toInsert: HourSectionItem[] = [r2Sec];
      if (resp2Blocks && resp2Blocks.length > 0) {
        toInsert.push({
          id: `comm-resp2-${celebrationSlug}`,
          titleByLang: {
            vi: `Xướng đáp · Kỷ niệm ${safeTitle}`,
            en: `Responsory · Commemoration of ${safeTitle}`,
            [lang]:
              lang === 'vi'
                ? `Xướng đáp · Kỷ niệm ${safeTitle}`
                : `Responsory · Commemoration of ${safeTitle}`,
          },
          blocksByLang: {
            vi: resp2Blocks,
            [lang]: resp2Blocks,
          },
        });
      }
      const collectIdx = out.findIndex((s) =>
        COLLECT_TITLE_RE.test((s.titleByLang[lang] ?? s.titleByLang.vi ?? '').trim())
      );
      if (collectIdx >= 0) {
        out.splice(collectIdx, 0, ...toInsert);
      } else {
        out.push(...toInsert);
      }
      usedProperReading2 = true;
    }

    if (collectBlocks && collectBlocks.length > 0) {
      const noteBlock: StructuredLiturgyBlock = {
        type: 'rubric',
        label: 'NOTE',
        text:
          lang === 'vi'
            ? `(Chế độ Kỷ niệm: giữ nguyên toàn bộ giờ kinh ngày thường trong mùa, đọc thêm lời nguyện kính ${safeTitle} ở phần kết thúc)`
            : `(Commemoration mode: keep the full seasonal weekday hour and add the Collect of ${safeTitle} at the conclusion)`,
      };
      const commCollectSec: HourSectionItem = {
        id: `comm-collect-${celebrationSlug}`,
        titleByLang: {
          vi: `Lời nguyện Kỷ niệm · ${safeTitle}`,
          en: `Commemoration Collect · ${safeTitle}`,
          [lang]:
            lang === 'vi'
              ? `Lời nguyện Kỷ niệm · ${safeTitle}`
              : `Commemoration Collect · ${safeTitle}`,
        },
        blocksByLang: {
          vi: [noteBlock, ...collectBlocks],
          [lang]: [noteBlock, ...collectBlocks],
        },
      };
      const existingCommIdx = out.findIndex(
        (s) =>
          s.id.includes('comm-collect-') ||
          /^lời\s+nguyện\s+kỷ\s+niệm/i.test((s.titleByLang.vi ?? '').trim())
      );
      if (existingCommIdx >= 0) {
        out[existingCommIdx] = commCollectSec;
      } else {
        const ketThucIdx = out.findIndex((s) =>
          KET_THUC_TITLE_RE.test((s.titleByLang[lang] ?? s.titleByLang.vi ?? '').trim())
        );
        if (ketThucIdx >= 0) {
          out.splice(ketThucIdx, 0, commCollectSec);
        } else {
          out.push(commCollectSec);
        }
      }
      usedProperCollect = true;
    }

    return {
      sections: out,
      usedProperCollect,
      usedProperReading2,
      collectSource: usedProperCollect ? collectSource : undefined,
      reading2Source: usedProperReading2 ? reading2Source : undefined,
    };
  }

  // MODE B: Full Vincentian Memorial / Feast (Early Advent Dec 1-16, Ordinary Time, Easter, Christmas)
  // 1. Inject Proper Reading II (Biography of the Saint) in Office of Readings
  if (
    activeHour === 'OFFICE_OF_READINGS' &&
    reading2Blocks &&
    reading2Blocks.length > 0 &&
    !out.some((s) => s.id === `vf-reading2-${celebrationSlug}`)
  ) {
    const r2Rubric: StructuredLiturgyBlock = {
      type: 'rubric',
      label: 'NOTE',
      text:
        lang === 'vi'
          ? `Tiểu sử ${safeTitle}${reading2Citation ? ` (${reading2Citation})` : ''}`
          : `Biography of ${safeTitle}${reading2Citation ? ` (${reading2Citation})` : ''}`,
    };
    const properR2Sec: HourSectionItem = {
      id: `vf-reading2-${celebrationSlug}`,
      titleByLang: {
        vi: `Bài đọc II · ${safeTitle}`,
        en: `Second Reading · ${safeTitle}`,
        [lang]:
          lang === 'vi' ? `Bài đọc II · ${safeTitle}` : `Second Reading · ${safeTitle}`,
      },
      citation: reading2Citation,
      blocksByLang: {
        vi: [r2Rubric, ...reading2Blocks],
        [lang]: [r2Rubric, ...reading2Blocks],
      },
    };

    const existingR2Idx = out.findIndex((s) =>
      READING_2_TITLE_RE.test((s.titleByLang[lang] ?? s.titleByLang.vi ?? '').trim())
    );
    const isCmsExplicitR2 = reading2Source === 'CMS_SLOT' || reading2Source === 'CMS_HOUR';
    if (existingR2Idx >= 0) {
      if (isCmsExplicitR2) {
        out[existingR2Idx] = properR2Sec;
        usedProperReading2 = true;
      }
    } else {
      const collectIdx = out.findIndex((s) =>
        COLLECT_TITLE_RE.test((s.titleByLang[lang] ?? s.titleByLang.vi ?? '').trim())
      );
      const ketThucIdx = out.findIndex((s) =>
        KET_THUC_TITLE_RE.test((s.titleByLang[lang] ?? s.titleByLang.vi ?? '').trim())
      );
      const insertAt = collectIdx >= 0 ? collectIdx : ketThucIdx >= 0 ? ketThucIdx : out.length;
      out.splice(insertAt, 0, properR2Sec);
      usedProperReading2 = true;
    }
  }

  // 2. Replace/insert Proper Collect ("Lời nguyện riêng") in Office of Readings, Morning, Midday, Evening
  if (collectBlocks && collectBlocks.length > 0) {
    const rubricNote: StructuredLiturgyBlock = {
      type: 'rubric',
      label: 'NOTE',
      text:
        lang === 'vi'
          ? `(Lời nguyện riêng lễ ${safeTitle}${collectSource === 'MISSAL' ? ' — Sách Lễ Gia Đình Vinh Sơn' : ''})`
          : `(Proper Collect of ${safeTitle}${collectSource === 'MISSAL' ? ' — Vincentian Family Missal' : ''})`,
    };
    const properCollectSec: HourSectionItem = {
      id: `vf-collect-${celebrationSlug}`,
      titleByLang: {
        vi: `Lời nguyện · ${safeTitle}`,
        en: `Collect · ${safeTitle}`,
        [lang]:
          lang === 'vi' ? `Lời nguyện · ${safeTitle}` : `Collect · ${safeTitle}`,
      },
      blocksByLang: {
        vi: [rubricNote, ...collectBlocks],
        [lang]: [rubricNote, ...collectBlocks],
      },
    };

    const existingCollectIdx = out.findIndex((s) =>
      COLLECT_TITLE_RE.test((s.titleByLang[lang] ?? s.titleByLang.vi ?? '').trim())
    );
    if (existingCollectIdx >= 0) {
      out[existingCollectIdx] = properCollectSec;
    } else {
      const ketThucIdx = out.findIndex((s) =>
        KET_THUC_TITLE_RE.test((s.titleByLang[lang] ?? s.titleByLang.vi ?? '').trim())
      );
      if (ketThucIdx >= 0) {
        out.splice(ketThucIdx, 0, properCollectSec);
      } else {
        out.push(properCollectSec);
      }
    }
    usedProperCollect = true;
  }

  return {
    sections: out,
    usedProperCollect,
    usedProperReading2,
    collectSource: usedProperCollect ? collectSource : undefined,
    reading2Source: usedProperReading2 ? reading2Source : undefined,
  };
}

export interface VincentianFeastConnectionAudit {
  celebration: CelebrationRecord;
  month: number;
  day: number;
  ddmm: string;
  previewDateISO: string;
  isConnectedToHours: boolean;
  hasLinkedSaint: boolean;
  hasMissalProper: boolean;
  hasProperCollect: boolean;
  hasReading2Bio: boolean;
  adventMode: 'EARLY_ADVENT_MEMORIAL' | 'PRIVILEGED_COMMEMORATION' | 'STANDARD';
  statusLabelVi: string;
  statusLabelEn: string;
}

/**
 * Audits all fixed-date Vincentian Family celebrations in chronological order (Jan 1 -> Dec 31),
 * reporting bidirectional Heritage/Missal/Hours connection status for the Admin Calendar Inspector.
 */
export function auditVincentianFeastConnections(params: {
  celebrations: CelebrationRecord[];
  saints: SaintProfile[];
  hoursContent?: HoursContentBundle;
  hourSlotOverrides?: HourSlotOverridesBundle;
  missalArchive?: VincentianMissalArchive | null;
  referenceYear?: number;
}): VincentianFeastConnectionAudit[] {
  const {
    celebrations,
    saints,
    hoursContent,
    hourSlotOverrides,
    missalArchive,
    referenceYear = new Date().getFullYear(),
  } = params;

  const saintById = new Map(saints.map((s) => [s.id, s]));

  return celebrations
    .filter((c) => isVincentianProperCelebration(c))
    .map((cel) => {
      const parsed = parseFlexibleDayMonth({
        fixedMonth: cel.fixedMonth,
        fixedDay: cel.fixedDay,
      });
      const month = parsed?.month ?? 0;
      const day = parsed?.day ?? 0;
      const ddmm = parsed?.ddmm ?? '--/--';
      const maxDay = month >= 1 && month <= 12 ? new Date(Date.UTC(referenceYear, month, 0)).getUTCDate() : 1;
      const safeDay = Math.min(Math.max(1, day || 1), maxDay);
      const previewDateISO =
        month >= 1 && month <= 12
          ? `${referenceYear}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`
          : '';

      const linkedSaints = (cel.linkedSaintIds ?? [])
        .map((id) => saintById.get(id))
        .filter((s): s is SaintProfile => Boolean(s));
      const hasLinkedSaint = linkedSaints.length > 0;

      const missalFeast = previewDateISO
        ? findMissalFeastForCelebration(missalArchive, previewDateISO, cel.linkedSaintIds)
        : null;
      const hasMissalProper = Boolean(missalFeast);

      const vSlots = hourSlotOverrides?.[makeVincentianLayerKey(cel.slug)];
      const hasSlotCollect = Boolean(
        vSlots?.MORNING_PRAYER?.slot_prayer?.textByLang?.vi?.trim() ||
          vSlots?.EVENING_PRAYER_2?.slot_prayer?.textByLang?.vi?.trim() ||
          vSlots?.OFFICE_OF_READINGS?.slot_prayer?.textByLang?.vi?.trim()
      );
      const hasCmsHourCollect = Boolean(
        hoursContent?.[cel.slug]?.MORNING_PRAYER?.some((s) =>
          COLLECT_TITLE_RE.test((s.titleByLang.vi ?? s.titleByLang.en ?? '').trim())
        )
      );
      const hasMissalCollect = Boolean(
        missalFeast &&
          getMissalFeastPrayers(missalFeast).some(
            (p) => p.partType === 'COLLECT' && ((p.paragraphs?.length ?? 0) > 0 || (p.lines?.length ?? 0) > 0)
          )
      );
      const hasProperCollect = hasSlotCollect || hasCmsHourCollect || hasMissalCollect;

      const hasReading2Bio = Boolean(
        vSlots?.OFFICE_OF_READINGS?.slot_reading_2?.textByLang?.vi?.trim() ||
          (missalFeast && (missalFeast.biographyParagraphs?.length ?? 0) > 0) ||
          linkedSaints.some((s) => Boolean((s.translations.vi?.fullBiography ?? s.translations.vi?.shortBio ?? '').trim()))
      );

      const isConnectedToHours = Boolean(parsed && cel.slug);
      const adventMode: VincentianFeastConnectionAudit['adventMode'] =
        month === 12 && day >= 17 && day <= 24
          ? 'PRIVILEGED_COMMEMORATION'
          : month === 12 && day >= 1 && day <= 16
            ? 'EARLY_ADVENT_MEMORIAL'
            : 'STANDARD';

      return {
        celebration: cel,
        month,
        day,
        ddmm,
        previewDateISO,
        isConnectedToHours,
        hasLinkedSaint,
        hasMissalProper,
        hasProperCollect,
        hasReading2Bio,
        adventMode,
        statusLabelVi: isConnectedToHours ? 'Đã kết nối Giờ Kinh' : 'Chưa gắn ngày lễ',
        statusLabelEn: isConnectedToHours ? 'Connected to Hours' : 'Missing feast date',
      };
    })
    .sort((a, b) => {
      const am = a.month || 13;
      const bm = b.month || 13;
      if (am !== bm) return am - bm;
      if (a.day !== b.day) return (a.day || 32) - (b.day || 32);
      return (a.celebration.translations.vi?.title ?? a.celebration.slug).localeCompare(
        b.celebration.translations.vi?.title ?? b.celebration.slug,
        'vi'
      );
    });
}
