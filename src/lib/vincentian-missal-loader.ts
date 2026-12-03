import type { MassReadingItem, StructuredLiturgyBlock } from '../types/liturgy';

export const VINCENTIAN_MISSAL_PDF_URL =
  '/assets/aistudio/Sa_ch_le___Gia__i_nh_Vinh_So_n_501a2159.pdf';

export type MissalMassPartType =
  | 'ENTRANCE_ANTIPHON'
  | 'GLORIA_RUBRIC'
  | 'COLLECT'
  | 'FIRST_READING'
  | 'SECOND_READING'
  | 'RESPONSORIAL_PSALM'
  | 'GOSPEL_ACCLAMATION'
  | 'GOSPEL'
  | 'CREDO_RUBRIC'
  | 'PRAYER_OVER_OFFERINGS'
  | 'PREFACE'
  | 'COMMUNION_ANTIPHON'
  | 'PRAYER_AFTER_COMMUNION'
  | 'SOLEMN_BLESSING';

export interface VincentianMissalMassPart {
  partType: MissalMassPartType;
  label: string;
  citation?: string;
  subtitle?: string;
  intro?: string;
  psalmResponse?: string;
  stanzas?: string[][];
  lines?: string[];
  paragraphs?: string[];
}

export interface VincentianMissalAppendixGroup {
  heading: string;
  entries: string[];
}

export interface VincentianMissalAppendix {
  title: string;
  intro: string;
  groups: VincentianMissalAppendixGroup[];
}

export interface VincentianMissalFeast {
  id: string;
  mmdd: string; // e.g. '09-27'
  day: number;
  month: number;
  startPage: number;
  endPage: number;
  vietnameseTitle: string;
  internationalTitle: string;
  roleSubtitle: string;
  rankLabel: string;
  biographyHeading: string;
  biographyParagraphs: string[];
  massParts: VincentianMissalMassPart[];
  appendix?: VincentianMissalAppendix;
}

export interface VincentianMissalOrdinaryRite {
  id: string;
  title: string;
  pages: string;
  paragraphs: string[];
}

export interface VincentianMissalArchive {
  title: string;
  subtitle: string;
  sourcePdf: string;
  totalPages: number;
  ordinaryRites: VincentianMissalOrdinaryRite[];
  feasts: VincentianMissalFeast[];
}

let cachedMissalPromise: Promise<VincentianMissalArchive | null> | null = null;

export function loadVincentianMissal(): Promise<VincentianMissalArchive | null> {
  if (!cachedMissalPromise) {
    cachedMissalPromise = fetch('/data/vincentian-missal/missal.json')
      .then((res) => (res.ok ? (res.json() as Promise<VincentianMissalArchive>) : null))
      .catch(() => null);
  }
  return cachedMissalPromise;
}

export function clearVincentianMissalMemoryCache(): void {
  cachedMissalPromise = null;
}

export function extractMmddFromDateISO(localDateISO: string): string {
  const parts = localDateISO.split('-');
  if (parts.length !== 3) return '';
  const m = String(Number(parts[1])).padStart(2, '0');
  const d = String(Number(parts[2])).padStart(2, '0');
  return `${m}-${d}`;
}

export function findMissalFeastByDate(
  archive: VincentianMissalArchive | null | undefined,
  localDateISO: string
): VincentianMissalFeast | null {
  if (!archive) return null;
  const mmdd = extractMmddFromDateISO(localDateISO);
  if (!mmdd) return null;
  return archive.feasts.find((f) => f.mmdd === mmdd) ?? null;
}

/**
 * Explicit mapping for saints whose memorial date in the general catalog differs from
 * the Vincentian Missal date or who are commemorated inside a group feast.
 */
const SAINT_ID_TO_MISSAL_MMDD: Record<string, string> = {
  'saint-vincent-de-paul': '09-27',
  'saint-louise-de-marillac': '05-09',
  'saint-elizabeth-ann-seton': '01-04',
  'saint-catherine-laboure': '11-28',
  'saint-francis-regis-clet': '07-09',
  'saint-john-gabriel-perboyre': '09-11',
  'saint-justin-de-jacobis': '07-30',
  'saint-jeanne-antide-thouret': '05-23',
  'saint-pier-giorgio-frassati': '07-04',
  'saint-gianna-beretta-molla': '04-28',
  'saints-louis-zelie-martin': '07-12',
  'saint-agostina-pietrantoni': '11-13',
  'blessed-frederic-ozanam': '09-09',
  'blessed-rosalie-rendu': '02-07',
  'blessed-marco-antonio-durando': '12-10',
  'blessed-marta-wiecka': '05-30',
  'blessed-ghebre-michael': '08-30',
  'blessed-pierre-rene-rogue': '09-02',
  'blessed-louis-joseph-francois': '09-02',
  'blessed-jean-henri-gruyer': '09-02',
  'blessed-marie-anne-vaillot': '02-01',
  'blessed-odile-baumgarten': '02-01',
  'blessed-marguerite-rutan': '06-26',
  'blessed-marie-madeleine-fontaine': '06-26',
  'blessed-marie-francoise-lanel': '06-26',
  'blessed-therese-fantou': '06-26',
  'blessed-jeanne-gerard': '06-26',
  'blessed-lindalva-justo': '01-07',
  'blessed-giuseppina-nicoli': '02-03',
  'blessed-contardo-ferrini': '10-17',
  'blessed-zeferino-gimenez': '05-05',
  'blessed-miriam-teresa-demjanovich': '05-08',
  'blessed-enrichetta-alfieri': '11-23',
  'blessed-giulia-nemesia-valle': '12-12',
  'blessed-vicente-queralt-lloret': '11-06',
  'blessed-jose-maria-fernandez': '11-06',
  'blessed-fortunato-velasco': '11-06',
  'blessed-melchora-cortes': '11-06',
  'blessed-toribia-marticorena': '11-06',
  'blessed-dorinda-sotelo': '11-06',
  'blessed-juana-perez-abascal': '11-06',
  'blessed-maria-josefa-del-rio': '11-06',
  'blessed-maria-maravillas': '11-06',
};

const NON_BIO_EVENT_MMDD = new Set(['01-25', '04-26', '11-27', '11-29']);

export function findMissalFeastBySaint(
  archive: VincentianMissalArchive | null | undefined,
  saint: { id: string; feastMonth: number; feastDay: number }
): VincentianMissalFeast | null {
  if (!archive) return null;
  const mappedMmdd = SAINT_ID_TO_MISSAL_MMDD[saint.id];
  if (mappedMmdd) {
    return archive.feasts.find((f) => f.mmdd === mappedMmdd) ?? null;
  }
  const mmdd = `${String(saint.feastMonth).padStart(2, '0')}-${String(saint.feastDay).padStart(2, '0')}`;
  if (NON_BIO_EVENT_MMDD.has(mmdd)) return null;
  return archive.feasts.find((f) => f.mmdd === mmdd) ?? null;
}

const READING_PART_TYPES = new Set<MissalMassPartType>([
  'ENTRANCE_ANTIPHON',
  'FIRST_READING',
  'RESPONSORIAL_PSALM',
  'SECOND_READING',
  'GOSPEL_ACCLAMATION',
  'GOSPEL',
]);

/**
 * Converts verbatim readings from a Vincentian Missal feast into MassReadingItem[]
 * directly compatible with LiturgyWorkspace.tsx (zero voice labels).
 */
export function missalFeastToMassReadings(feast: VincentianMissalFeast): MassReadingItem[] {
  const results: MassReadingItem[] = [];
  let seq = 0;

  for (const part of feast.massParts) {
    if (!READING_PART_TYPES.has(part.partType)) continue;
    seq += 1;

    const blocks: StructuredLiturgyBlock[] = [];

    if (part.partType === 'ENTRANCE_ANTIPHON') {
      for (const p of part.paragraphs ?? []) {
        blocks.push({ type: 'antiphon', text: p });
      }
    } else if (part.partType === 'RESPONSORIAL_PSALM') {
      (part.stanzas ?? []).forEach((stanzaLines, idx) => {
        blocks.push({
          type: 'verse',
          stanza: idx + 1,
          lines: stanzaLines,
        });
      });
    } else if (part.partType === 'GOSPEL_ACCLAMATION') {
      // Rendered primarily via acclamationVerseByLang; keep secondary paragraphs if any
      const paras = part.paragraphs ?? [];
      if (paras.length > 1) {
        for (const extra of paras.slice(1)) {
          blocks.push({ type: 'paragraph', text: extra });
        }
      }
    } else {
      for (const p of part.paragraphs ?? []) {
        if (/^Đó là [Ll]ời Chúa\.?$/i.test(p.trim())) {
          blocks.push({ type: 'rubric', text: p });
        } else {
          blocks.push({ type: 'paragraph', text: p });
        }
      }
    }

    const item: MassReadingItem = {
      id: `${feast.id}-${part.partType.toLowerCase()}-${seq}`,
      partType: part.partType as MassReadingItem['partType'],
      labelByLang: { vi: part.label },
      citationByLang: { vi: part.citation ?? '' },
      blocksByLang: { vi: blocks },
    };

    if (part.intro) {
      item.rubricIntroByLang = { vi: part.intro };
    }
    if (part.partType === 'RESPONSORIAL_PSALM' && part.psalmResponse) {
      item.psalmResponseByLang = { vi: part.psalmResponse };
    }
    if (part.partType === 'GOSPEL_ACCLAMATION' && part.paragraphs && part.paragraphs.length > 0) {
      item.acclamationVerseByLang = { vi: part.paragraphs[0] };
    }

    results.push(item);
  }

  return results;
}

const PRAYER_PART_TYPES = new Set<MissalMassPartType>([
  'GLORIA_RUBRIC',
  'COLLECT',
  'CREDO_RUBRIC',
  'PRAYER_OVER_OFFERINGS',
  'PREFACE',
  'COMMUNION_ANTIPHON',
  'PRAYER_AFTER_COMMUNION',
  'SOLEMN_BLESSING',
]);

export function getMissalFeastPrayers(feast: VincentianMissalFeast): VincentianMissalMassPart[] {
  return feast.massParts.filter((p) => PRAYER_PART_TYPES.has(p.partType));
}

function foldVietnamese(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchMissalFeasts(
  archive: VincentianMissalArchive | null | undefined,
  query: string
): VincentianMissalFeast[] {
  if (!archive) return [];
  const q = foldVietnamese(query);
  if (!q) return archive.feasts;

  return archive.feasts.filter((feast) => {
    const dateVariants = `${feast.day}/${feast.month} ${String(feast.day).padStart(2, '0')}/${String(feast.month).padStart(2, '0')} ${feast.mmdd} ngay ${feast.day} thang ${feast.month}`;
    const haystack = foldVietnamese(
      [
        feast.vietnameseTitle,
        feast.internationalTitle,
        feast.roleSubtitle,
        feast.rankLabel,
        dateVariants,
        feast.biographyParagraphs.slice(0, 3).join(' '),
      ].join(' ')
    );
    return haystack.includes(q);
  });
}

export function formatMissalDateVi(feast: { day: number; month: number }): string {
  return `${String(feast.day).padStart(2, '0')}/${String(feast.month).padStart(2, '0')}`;
}
