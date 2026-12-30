import type {
  CelebrationRecord,
  CommonOfSaintsCode,
  HourSectionItem,
  HourSlotOverridesBundle,
  HourSlotsOverrideMap,
  LiturgicalHourType,
  LiturgicalLayerKind,
  LiturgicalSeasonCode,
  LiturgicalSlotId,
  SlotContentOverride,
  StructuredLiturgyBlock,
} from '../types/liturgy';
import type { SaintProfile } from '../types/heritage';
import {
  astNodesToPlainText,
  isRichHtmlContent,
  parseSanitizedHtmlToAst,
  serializeRichTextAst,
  type RichTextAstNode,
} from '../lib/rich-text-sanitizer';
import {
  blocksToEditorText,
  parseEditorTextToBlocks,
} from './liturgical-smart-formatter';
import {
  calculateEasterSundayUTC,
  computeSeasonalContext,
  diffDaysUTC,
  parseISODateUTC,
} from '../engine/easter-calendar';

export type SeasonalLayerCode =
  | 'ADVENT'
  | 'CHRISTMAS'
  | 'LENT'
  | 'TRIDUUM'
  | 'EASTER'
  | 'ORDINARY';

export interface LiturgicalSlotDefinition {
  id: LiturgicalSlotId;
  order: number;
  labelVi: string;
  labelEn: string;
  descriptionVi: string;
  placeholderVi: string;
  supportsCitation?: boolean;
  isInvitatory?: boolean;
  isTeDeumToggle?: boolean;
  applicableHours: LiturgicalHourType[];
}

export const ALL_LITURGICAL_SLOT_IDS: readonly LiturgicalSlotId[] = [
  'slot_invitatory',
  'slot_hymn',
  'slot_psalmody',
  'slot_reading_1',
  'slot_responsory_1',
  'slot_reading_2',
  'slot_responsory_2',
  'slot_te_deum',
  'slot_gospel_canticle',
  'slot_intercessions',
  'slot_prayer',
] as const;

export const LITURGICAL_SLOT_DEFINITIONS: Record<LiturgicalSlotId, LiturgicalSlotDefinition> = {
  slot_invitatory: {
    id: 'slot_invitatory',
    order: 1,
    labelVi: 'Giáo đầu & Điệp ca Mời gọi',
    labelEn: 'Invitatory Antiphon & Psalm',
    descriptionVi: 'Điệp ca Giáo đầu và chọn Thánh vịnh giáo đầu mặc định (Tv 94, 99, 66, 23).',
    placeholderVi: 'ĐC: Hãy đến, ta cùng suy tôn Chúa là Vua các Thánh...',
    isInvitatory: true,
    applicableHours: ['OFFICE_OF_READINGS', 'MORNING_PRAYER'],
  },
  slot_hymn: {
    id: 'slot_hymn',
    order: 2,
    labelVi: 'Thánh thi',
    labelEn: 'Hymn',
    descriptionVi: 'Bài Thánh thi mở đầu giờ kinh (ngắt khổ bằng một dòng trống).',
    placeholderVi: 'Lạy Chúa là nguồn ánh sáng muôn đời...',
    applicableHours: [
      'OFFICE_OF_READINGS',
      'MORNING_PRAYER',
      'MIDDAY_TERCE',
      'MIDDAY_SEXT',
      'MIDDAY_NONE',
      'EVENING_PRAYER_1',
      'EVENING_PRAYER_2',
      'NIGHT_PRAYER',
    ],
  },
  slot_psalmody: {
    id: 'slot_psalmody',
    order: 3,
    labelVi: 'Thánh vịnh & Thánh ca (Bộ 3 TV + Điệp ca)',
    labelEn: 'Psalmody (Psalms, Canticles & Antiphons)',
    descriptionVi: 'Điệp ca 1–3 và các Thánh vịnh / Thánh ca Cựu Ước – Tân Ước. Có thể phân tách từng Thánh vịnh bằng dòng tiêu đề "### Tv ..."',
    placeholderVi: '### Thánh vịnh 62\nĐC 1: Lạy Thiên Chúa, Ngài là Chúa con thờ...\n...',
    applicableHours: [
      'OFFICE_OF_READINGS',
      'MORNING_PRAYER',
      'MIDDAY_TERCE',
      'MIDDAY_SEXT',
      'MIDDAY_NONE',
      'EVENING_PRAYER_1',
      'EVENING_PRAYER_2',
      'NIGHT_PRAYER',
    ],
  },
  slot_reading_1: {
    id: 'slot_reading_1',
    order: 4,
    labelVi: 'Bài đọc ngắn (hoặc Bài đọc I Kinh Sách)',
    labelEn: 'Short Reading / First Reading',
    descriptionVi: 'Trích đoạn Lời Chúa của giờ kinh (Kinh Sách là Bài đọc I Thánh Kinh).',
    placeholderVi: 'Anh em hãy có cùng một tâm tình như Đức Giêsu Kitô...',
    supportsCitation: true,
    applicableHours: [
      'OFFICE_OF_READINGS',
      'MORNING_PRAYER',
      'MIDDAY_TERCE',
      'MIDDAY_SEXT',
      'MIDDAY_NONE',
      'EVENING_PRAYER_1',
      'EVENING_PRAYER_2',
      'NIGHT_PRAYER',
    ],
  },
  slot_responsory_1: {
    id: 'slot_responsory_1',
    order: 5,
    labelVi: 'Xướng đáp ngắn (hoặc Xướng đáp I Kinh Sách)',
    labelEn: 'Short Responsory / First Responsory',
    descriptionVi: 'Câu Xướng – Đáp ngay sau Bài đọc Lời Chúa.',
    placeholderVi: 'XĐ: Chúa sẽ giải thoát anh em...\nX: Người yêu thương kẻ khó nghèo...\nĐ: Chúa sẽ giải thoát anh em.',
    applicableHours: [
      'OFFICE_OF_READINGS',
      'MORNING_PRAYER',
      'MIDDAY_TERCE',
      'MIDDAY_SEXT',
      'MIDDAY_NONE',
      'EVENING_PRAYER_1',
      'EVENING_PRAYER_2',
      'NIGHT_PRAYER',
    ],
  },
  slot_reading_2: {
    id: 'slot_reading_2',
    order: 6,
    labelVi: 'Bài đọc II (Giáo phụ / Hạnh các Thánh)',
    labelEn: 'Second Reading (Patristic / Hagiographical)',
    descriptionVi: 'Trích tác phẩm Giáo phụ, thư mục vụ thánh Vinh Sơn hoặc tiểu sử các Thánh (chỉ dùng cho Kinh Sách).',
    placeholderVi: 'Trích thư của thánh Vinh Sơn Phaolô gửi anh em Truyền Giáo...',
    supportsCitation: true,
    applicableHours: ['OFFICE_OF_READINGS'],
  },
  slot_responsory_2: {
    id: 'slot_responsory_2',
    order: 7,
    labelVi: 'Xướng đáp II (Kinh Sách)',
    labelEn: 'Second Responsory (Office of Readings)',
    descriptionVi: 'Câu Xướng – Đáp ngay sau Bài đọc II (chỉ dùng cho Kinh Sách).',
    placeholderVi: 'XĐ: Người đã yêu thương người nghèo khó...\nX: Xin cho chúng con biết noi gương Người...',
    applicableHours: ['OFFICE_OF_READINGS'],
  },
  slot_te_deum: {
    id: 'slot_te_deum',
    order: 8,
    labelVi: 'Thánh thi Te Deum (Kinh Sách)',
    labelEn: 'Te Deum Hymn (Office of Readings)',
    descriptionVi: 'Bật/tắt Thánh thi Tạ ơn Te Deum (hát vào Chúa Nhật ngoài Mùa Chay, Lễ Trọng và Lễ Kính).',
    placeholderVi: '',
    isTeDeumToggle: true,
    applicableHours: ['OFFICE_OF_READINGS'],
  },
  slot_gospel_canticle: {
    id: 'slot_gospel_canticle',
    order: 9,
    labelVi: 'Điệp ca Thánh ca Tin Mừng',
    labelEn: 'Gospel Canticle Antiphon',
    descriptionVi: 'Điệp ca Benedictus (Kinh Sáng), Magnificat (Kinh Chiều I & II), hoặc Nunc Dimittis (Kinh Tối).',
    placeholderVi: 'ĐC: Chính Chúa đã sai tôi đi loan báo Tin Mừng cho kẻ nghèo hèn...',
    applicableHours: ['MORNING_PRAYER', 'EVENING_PRAYER_1', 'EVENING_PRAYER_2', 'NIGHT_PRAYER'],
  },
  slot_intercessions: {
    id: 'slot_intercessions',
    order: 10,
    labelVi: 'Lời cầu',
    labelEn: 'Intercessions',
    descriptionVi: 'Lời cầu nguyện cộng đoàn và câu đáp chung (Kinh Sáng & Kinh Chiều I/II).',
    placeholderVi: 'Chủ sự: Anh chị em thân mến, ta cùng dâng lời khẩn nguyện...\nCộng đoàn: Xin Chúa nhậm lời chúng con.',
    applicableHours: ['MORNING_PRAYER', 'EVENING_PRAYER_1', 'EVENING_PRAYER_2'],
  },
  slot_prayer: {
    id: 'slot_prayer',
    order: 11,
    labelVi: 'Lời nguyện kết thúc',
    labelEn: 'Concluding Prayer',
    descriptionVi: 'Lời nguyện riêng của ngày lễ / mùa phụng vụ kết thúc giờ kinh.',
    placeholderVi: 'Lạy Chúa, Chúa đã ban cho thánh Vinh Sơn lòng bác ái nồng nàn...',
    applicableHours: [
      'OFFICE_OF_READINGS',
      'MORNING_PRAYER',
      'MIDDAY_TERCE',
      'MIDDAY_SEXT',
      'MIDDAY_NONE',
      'EVENING_PRAYER_1',
      'EVENING_PRAYER_2',
      'NIGHT_PRAYER',
    ],
  },
};

export interface CommonOfSaintsOption {
  code: CommonOfSaintsCode;
  labelVi: string;
  labelEn: string;
  shortHintVi: string;
}

export const COMMON_OF_SAINTS_OPTIONS: readonly CommonOfSaintsOption[] = [
  {
    code: 'THANH_MUC_TU',
    labelVi: 'Chung Các Thánh Mục Tử',
    labelEn: 'Common of Pastors',
    shortHintVi: 'Giám mục, Linh mục, Nhà truyền giáo',
  },
  {
    code: 'THANH_TU_DAO',
    labelVi: 'Chung Các Thánh Tử Đạo',
    labelEn: 'Common of Martyrs',
    shortHintVi: 'Một hay nhiều vị Tử đạo',
  },
  {
    code: 'THANH_TRINH_NU',
    labelVi: 'Chung Các Thánh Đồng Trinh',
    labelEn: 'Common of Virgins',
    shortHintVi: 'Các thánh Nữ tu, Trinh nữ',
  },
  {
    code: 'THANH_TIEN_SI',
    labelVi: 'Chung Các Thánh Tiến Sĩ Hội Thánh',
    labelEn: 'Common of Doctors of the Church',
    shortHintVi: 'Các Tiến sĩ Hội Thánh',
  },
  {
    code: 'THANH_NAM',
    labelVi: 'Chung Các Thánh Nam',
    labelEn: 'Common of Holy Men',
    shortHintVi: 'Tu sĩ, Nhà bác ái, Giáo dân nam',
  },
  {
    code: 'THANH_NU',
    labelVi: 'Chung Các Thánh Nữ',
    labelEn: 'Common of Holy Women',
    shortHintVi: 'Thánh nữ, Người phục vụ bác ái',
  },
  {
    code: 'DUC_MARIA',
    labelVi: 'Chung Đức Trinh Nữ Maria',
    labelEn: 'Common of the Blessed Virgin Mary',
    shortHintVi: 'Các lễ kính Đức Mẹ (Ảnh Phép Lạ...)',
  },
  {
    code: 'THANH_TONG_DO',
    labelVi: 'Chung Các Thánh Tông Đồ',
    labelEn: 'Common of Apostles',
    shortHintVi: 'Các Thánh Tông đồ & Thánh sử',
  },
  {
    code: 'CUNG_HIEN',
    labelVi: 'Chung Cung Hiến Thánh Đường',
    labelEn: 'Common of the Dedication of a Church',
    shortHintVi: 'Kỷ niệm cung hiến nhà thờ',
  },
] as const;

export const COMMON_OF_SAINTS_LABEL_MAP: Record<CommonOfSaintsCode, string> =
  COMMON_OF_SAINTS_OPTIONS.reduce(
    (acc, item) => {
      acc[item.code] = item.labelVi;
      return acc;
    },
    {} as Record<CommonOfSaintsCode, string>
  );

export const SEASON_LAYER_OPTIONS: readonly {
  code: SeasonalLayerCode;
  labelVi: string;
  labelEn: string;
}[] = [
  { code: 'ADVENT', labelVi: 'Mùa Vọng', labelEn: 'Advent' },
  { code: 'CHRISTMAS', labelVi: 'Mùa Giáng Sinh', labelEn: 'Christmas' },
  { code: 'LENT', labelVi: 'Mùa Chay', labelEn: 'Lent' },
  { code: 'TRIDUUM', labelVi: 'Tam Nhật Vượt Qua', labelEn: 'Paschal Triduum' },
  { code: 'EASTER', labelVi: 'Mùa Phục Sinh', labelEn: 'Easter' },
  { code: 'ORDINARY', labelVi: 'Mùa Thường Niên', labelEn: 'Ordinary Time' },
] as const;

export const DAY_OF_WEEK_LABELS_VI: Record<number, string> = {
  0: 'Chúa Nhật',
  1: 'Thứ Hai',
  2: 'Thứ Ba',
  3: 'Thứ Tư',
  4: 'Thứ Năm',
  5: 'Thứ Sáu',
  6: 'Thứ Bảy',
};

export const PSALTER_WEEK_ROMAN: Record<1 | 2 | 3 | 4, string> = {
  1: 'Tuần I',
  2: 'Tuần II',
  3: 'Tuần III',
  4: 'Tuần IV',
};

export function normalizeSeasonLayerCode(season: LiturgicalSeasonCode | string): SeasonalLayerCode {
  if (season === 'ADVENT') return 'ADVENT';
  if (season === 'CHRISTMAS') return 'CHRISTMAS';
  if (season === 'LENT') return 'LENT';
  if (season === 'TRIDUUM') return 'TRIDUUM';
  if (season === 'EASTER') return 'EASTER';
  return 'ORDINARY';
}

export function getSeasonLayerLabelVi(code: SeasonalLayerCode): string {
  return SEASON_LAYER_OPTIONS.find((s) => s.code === code)?.labelVi ?? 'Mùa Thường Niên';
}

export function makePsalterLayerKey(psalterWeek: 1 | 2 | 3 | 4, dayOfWeek: number): string {
  const safeDow = ((Math.floor(dayOfWeek) % 7) + 7) % 7;
  return `psalter:w${psalterWeek}-d${safeDow}`;
}

export function makeSeasonLayerKey(season: LiturgicalSeasonCode | SeasonalLayerCode): string {
  return `season:${normalizeSeasonLayerCode(season)}`;
}

export function makeCommonLayerKey(commonCode: CommonOfSaintsCode): string {
  return `common:${commonCode}`;
}

export function makeFeastLayerKey(slug: string): string {
  return `feast:${slug.trim()}`;
}

export function makeVincentianLayerKey(slug: string): string {
  return `vincentian:${slug.trim()}`;
}

export function getApplicableSlotsForHour(hourType: LiturgicalHourType): LiturgicalSlotDefinition[] {
  return ALL_LITURGICAL_SLOT_IDS.map((id) => LITURGICAL_SLOT_DEFINITIONS[id])
    .filter((def) => def.applicableHours.includes(hourType))
    .sort((a, b) => a.order - b.order);
}

export function getSlotDisplayLabel(
  slotId: LiturgicalSlotId,
  hourType: LiturgicalHourType,
  lang: string = 'vi'
): string {
  if (lang === 'vi') {
    if (slotId === 'slot_reading_1') {
      return hourType === 'OFFICE_OF_READINGS' ? 'Bài đọc I (Thánh Kinh)' : 'Bài đọc ngắn (Lời Chúa)';
    }
    if (slotId === 'slot_responsory_1') {
      return hourType === 'OFFICE_OF_READINGS' ? 'Xướng đáp I' : 'Xướng đáp ngắn';
    }
    if (slotId === 'slot_gospel_canticle') {
      if (hourType === 'MORNING_PRAYER') return 'Điệp ca Thánh ca Tin Mừng (Benedictus)';
      if (hourType === 'NIGHT_PRAYER') return 'Điệp ca Thánh ca Tin Mừng (Nunc Dimittis)';
      return 'Điệp ca Thánh ca Tin Mừng (Magnificat)';
    }
    return LITURGICAL_SLOT_DEFINITIONS[slotId].labelVi;
  }
  return LITURGICAL_SLOT_DEFINITIONS[slotId].labelEn;
}

/**
 * Infers a sensible default Common of Saints for a Saint celebration when Admin
 * has not explicitly picked one yet. Returns undefined for feasts of the Lord / seasonal days.
 */
export function inferDefaultCommonOfSaints(
  celebration?: Pick<CelebrationRecord, 'slug' | 'translations' | 'linkedSaintIds'> | null,
  saints?: SaintProfile[]
): CommonOfSaintsCode | undefined {
  if (!celebration) return undefined;
  const slug = celebration.slug.toLowerCase();
  const titleVi = (celebration.translations?.vi?.title ?? '').toLowerCase();
  const subtitleVi = (celebration.translations?.vi?.subtitle ?? '').toLowerCase();
  const haystack = `${slug} ${titleVi} ${subtitleVi}`;

  // Feasts of the Lord / Trinity / Holy Spirit / Sacred Heart do not use Common of Saints
  if (
    /(chúa ba ngôi|mình máu thánh|thánh tâm|chúa kitô vua|hiển dung|thăng thiên|hiện xuống|giáng sinh|phục sinh|hiển linh|chịu phép rửa|dâng chúa|truyền tin|suy tôn thánh giá|lễ lá|tro|thứ năm tuần thánh|thứ sáu tuần thánh|chúa nhật)/.test(
      haystack
    )
  ) {
    return undefined;
  }

  if (/(đức mẹ|đức trinh nữ|maria|mân côi|mẹ thiên chúa|mẹ hội thánh|mother-of-the-church|hồn xác lên trời|vô nhiễm|ảnh phép lạ|miraculous)/.test(haystack)) {
    return 'DUC_MARIA';
  }
  if (/(cung hiến|thánh đường|đền thờ)/.test(haystack)) {
    return 'CUNG_HIEN';
  }
  if (/(tử đạo|martyr|perboyre|clet|planchat|mayr-nusser|tôma trần|anrê dũng lạc)/.test(haystack)) {
    return 'THANH_TU_DAO';
  }
  if (/(tông đồ|thánh sử|apostle|evangelist)/.test(haystack)) {
    return 'THANH_TONG_DO';
  }
  if (/(tiến sĩ|tsĩ|doctor|gioan thánh giá|john-of-the-cross|ambrôsiô|ambrose|tôma aquinô|augustinô|gioan đamascênô|gioan kim khẩu|bênađô|anphongsô|giêrônimô)/.test(haystack)) {
    return 'THANH_TIEN_SI';
  }
  if (/(trinh nữ|đồng trinh|nữ tu|catherine|labouré|rosalie|louise|marillac|seton|bosatta|janer|cirer|robles|uffing|gamelin|isabel)/.test(haystack)) {
    if (/(bà quả phụ|quả phụ|marillac|seton|gamelin|elizabeth)/.test(haystack)) {
      return 'THANH_NU';
    }
    return 'THANH_TRINH_NU';
  }
  if (/(giám mục|linh mục|mục tử|giáo hoàng|bishop|priest|pastor|pope|vinh sơn|vincent|durando|jacobis|cottolengo|orione|guanella|cusmano|paleari|jamet|vigne|albert|faa-di-bruno|phanxicô xaviê|francis-xavier|nicôla)/.test(haystack)) {
    return 'THANH_MUC_TU';
  }
  if (/(ozanam|pampuri|marvelli|toniolo|ferrini|bordino|giuse|thánh nam|chân phước)/.test(haystack)) {
    return 'THANH_NAM';
  }

  // Fallback inspect linked saint profile bio/title if present
  if (saints && celebration.linkedSaintIds?.length) {
    const saint = saints.find((s) => celebration.linkedSaintIds.includes(s.id));
    if (saint) {
      const sText = `${saint.translations?.vi?.fullName ?? ''} ${saint.translations?.vi?.religiousTitle ?? ''}`.toLowerCase();
      if (/tử đạo/.test(sText)) return 'THANH_TU_DAO';
      if (/linh mục|giám mục/.test(sText)) return 'THANH_MUC_TU';
      if (/nữ tu|trinh nữ/.test(sText)) return 'THANH_TRINH_NU';
      if (/nữ|bà/.test(sText)) return 'THANH_NU';
      return 'THANH_NAM';
    }
  }

  return undefined;
}

/**
 * Checks whether a SlotContentOverride holds any meaningful data (for sparse storage & fallback).
 */
export function hasSlotOverrideData(
  override: SlotContentOverride | undefined | null,
  lang?: string
): boolean {
  if (!override || typeof override !== 'object') return false;
  if (typeof override.teDeumEnabled === 'boolean') return true;
  if (override.invitatoryPsalmId) return true;
  if (override.citation && override.citation.trim().length > 0) return true;
  if (override.textByLang && typeof override.textByLang === 'object') {
    if (lang) {
      const direct = override.textByLang[lang];
      if (typeof direct === 'string' && direct.trim().length > 0) return true;
      // Fallback check: if editing in another language, only count exact lang for text override
      return false;
    }
    return Object.values(override.textByLang).some(
      (val) => typeof val === 'string' && val.trim().length > 0
    );
  }
  return false;
}

/**
 * Returns cleaned sparse SlotContentOverride or null if empty (so caller prunes it).
 */
export function normalizeSlotOverride(
  raw: SlotContentOverride | undefined | null
): SlotContentOverride | null {
  if (!raw || typeof raw !== 'object') return null;

  const cleanedTextByLang: Record<string, string> = {};
  if (raw.textByLang && typeof raw.textByLang === 'object') {
    for (const [k, v] of Object.entries(raw.textByLang)) {
      if (typeof v === 'string') {
        const trimmed = v.replace(/\r\n?/g, '\n').trim();
        if (trimmed.length > 0) {
          cleanedTextByLang[k] = trimmed;
        }
      }
    }
  }

  const citation =
    typeof raw.citation === 'string' && raw.citation.trim().length > 0
      ? raw.citation.trim()
      : undefined;

  const invitatoryPsalmId =
    raw.invitatoryPsalmId === '94' ||
    raw.invitatoryPsalmId === '99' ||
    raw.invitatoryPsalmId === '66' ||
    raw.invitatoryPsalmId === '23'
      ? raw.invitatoryPsalmId
      : undefined;

  const teDeumEnabled = typeof raw.teDeumEnabled === 'boolean' ? raw.teDeumEnabled : undefined;

  const hasText = Object.keys(cleanedTextByLang).length > 0;
  if (!hasText && !citation && !invitatoryPsalmId && teDeumEnabled === undefined) {
    return null;
  }

  const out: SlotContentOverride = {};
  if (hasText) out.textByLang = cleanedTextByLang;
  if (citation) out.citation = citation;
  if (invitatoryPsalmId) out.invitatoryPsalmId = invitatoryPsalmId;
  if (teDeumEnabled !== undefined) out.teDeumEnabled = teDeumEnabled;
  return out;
}

/**
 * Sparsely sets or updates a single slot override in HourSlotOverridesBundle.
 * Automatically prunes empty slot / hour / layer entries so Firestore payloads stay compact.
 */
export function setSlotOverrideSparse(
  bundle: HourSlotOverridesBundle | undefined,
  layerKey: string,
  hourType: LiturgicalHourType,
  slotId: LiturgicalSlotId,
  value: SlotContentOverride | null | undefined
): HourSlotOverridesBundle {
  const normalized = normalizeSlotOverride(value);
  if (!normalized) {
    return clearSlotOverrideSparse(bundle, layerKey, hourType, slotId);
  }

  const current = bundle ?? {};
  const existingLayer = current[layerKey] ?? {};
  const existingHour = existingLayer[hourType] ?? {};

  return {
    ...current,
    [layerKey]: {
      ...existingLayer,
      [hourType]: {
        ...existingHour,
        [slotId]: normalized,
      },
    },
  };
}

/**
 * Clears a single slot override (or a single language text inside a slot override)
 * and automatically prunes empty hour/layer containers.
 */
export function clearSlotOverrideSparse(
  bundle: HourSlotOverridesBundle | undefined,
  layerKey: string,
  hourType: LiturgicalHourType,
  slotId: LiturgicalSlotId,
  langOnly?: string
): HourSlotOverridesBundle {
  if (!bundle || !bundle[layerKey]?.[hourType]?.[slotId]) {
    return bundle ?? {};
  }

  const nextBundle: HourSlotOverridesBundle = { ...bundle };
  const nextLayer = { ...nextBundle[layerKey] };
  const nextHour: HourSlotsOverrideMap = { ...nextLayer[hourType] };

  if (langOnly) {
    const existing = nextHour[slotId];
    if (existing?.textByLang) {
      const nextTextByLang = { ...existing.textByLang };
      delete nextTextByLang[langOnly];
      const cleaned = normalizeSlotOverride({
        ...existing,
        textByLang: nextTextByLang,
        ...(Object.keys(nextTextByLang).length === 0 ? { citation: undefined } : {}),
      });
      if (cleaned) {
        nextHour[slotId] = cleaned;
      } else {
        delete nextHour[slotId];
      }
    } else {
      delete nextHour[slotId];
    }
  } else {
    delete nextHour[slotId];
  }

  if (Object.keys(nextHour).length === 0) {
    delete nextLayer[hourType];
  } else {
    nextLayer[hourType] = nextHour;
  }

  if (Object.keys(nextLayer).length === 0) {
    delete nextBundle[layerKey];
  } else {
    nextBundle[layerKey] = nextLayer;
  }

  return nextBundle;
}

/**
 * Clones all or selected slots from one layer/hour into another layer/hour
 * ("Lấy mẫu từ một lễ khác"), preserving sparse structure.
 */
export function cloneHourSlotsBetweenLayers(params: {
  bundle: HourSlotOverridesBundle | undefined;
  sourceLayerKey: string;
  targetLayerKey: string;
  hourType: LiturgicalHourType;
  slotIds?: LiturgicalSlotId[];
  /** Optional resolved fallback slots from source if source has KPV/inherited text user also wants to copy */
  sourceFallbackSlots?: Partial<Record<LiturgicalSlotId, SlotContentOverride>>;
}): { nextBundle: HourSlotOverridesBundle; copiedCount: number } {
  const { bundle, sourceLayerKey, targetLayerKey, hourType, slotIds, sourceFallbackSlots } = params;
  const sourceCustom = bundle?.[sourceLayerKey]?.[hourType] ?? {};
  const allowedSet = slotIds && slotIds.length > 0 ? new Set(slotIds) : null;

  const candidateIds = allowedSet
    ? Array.from(allowedSet)
    : (Array.from(
        new Set([
          ...Object.keys(sourceCustom),
          ...Object.keys(sourceFallbackSlots ?? {}),
        ])
      ) as LiturgicalSlotId[]);

  let nextBundle = bundle ? { ...bundle } : {};
  let copiedCount = 0;

  for (const slotId of candidateIds) {
    const val = sourceCustom[slotId] ?? sourceFallbackSlots?.[slotId];
    const cloned = normalizeSlotOverride(
      val
        ? {
            ...(val.textByLang ? { textByLang: { ...val.textByLang } } : {}),
            ...(val.citation ? { citation: val.citation } : {}),
            ...(val.invitatoryPsalmId ? { invitatoryPsalmId: val.invitatoryPsalmId } : {}),
            ...(typeof val.teDeumEnabled === 'boolean' ? { teDeumEnabled: val.teDeumEnabled } : {}),
          }
        : null
    );
    if (cloned) {
      nextBundle = setSlotOverrideSparse(nextBundle, targetLayerKey, hourType, slotId, cloned);
      copiedCount += 1;
    }
  }

  return { nextBundle, copiedCount };
}

/**
 * Defensive sanitizer for IndexedDB / Firestore Cloud hydration.
 */
export function sanitizeHourSlotOverrides(raw: unknown): HourSlotOverridesBundle {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const validSlotSet = new Set<string>(ALL_LITURGICAL_SLOT_IDS);
  const out: HourSlotOverridesBundle = {};

  for (const [layerKey, layerVal] of Object.entries(raw as Record<string, unknown>)) {
    if (!layerKey.trim() || !layerVal || typeof layerVal !== 'object' || Array.isArray(layerVal)) {
      continue;
    }
    const cleanLayer: Record<string, HourSlotsOverrideMap> = {};
    for (const [hourKey, hourVal] of Object.entries(layerVal as Record<string, unknown>)) {
      if (!hourVal || typeof hourVal !== 'object' || Array.isArray(hourVal)) continue;
      const cleanHour: HourSlotsOverrideMap = {};
      for (const [slotKey, slotVal] of Object.entries(hourVal as Record<string, unknown>)) {
        if (!validSlotSet.has(slotKey)) continue;
        const normalized = normalizeSlotOverride(slotVal as SlotContentOverride);
        if (normalized) {
          cleanHour[slotKey as LiturgicalSlotId] = normalized;
        }
      }
      if (Object.keys(cleanHour).length > 0) {
        cleanLayer[hourKey] = cleanHour;
      }
    }
    if (Object.keys(cleanLayer).length > 0) {
      out[layerKey.trim()] = cleanLayer;
    }
  }

  return out;
}

export function sanitizeCelebrationCommonRefs(
  raw: unknown
): Record<string, CommonOfSaintsCode> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const validCodes = new Set<string>(COMMON_OF_SAINTS_OPTIONS.map((c) => c.code));
  const out: Record<string, CommonOfSaintsCode> = {};
  for (const [slug, code] of Object.entries(raw as Record<string, unknown>)) {
    if (slug.trim() && typeof code === 'string' && validCodes.has(code)) {
      out[slug.trim()] = code as CommonOfSaintsCode;
    }
  }
  return out;
}

/**
 * Classifies an existing HourSectionItem (from KPV book JSON or legacy CMS hoursContent)
 * into one of the 11 canonical liturgical slots.
 */
export function classifyHourSectionToSlot(
  section: HourSectionItem,
  hourType: LiturgicalHourType,
  counters: { readings: number; responsories: number }
): LiturgicalSlotId | null {
  const title = (
    section.titleByLang?.vi ??
    section.titleByLang?.en ??
    section.id ??
    ''
  )
    .trim()
    .toLowerCase();
  const id = (section.id ?? '').toLowerCase();

  if (/te\s*deum|tạ ơn thiên chúa|ca tụng thiên chúa/.test(title) || /te-deum|tedeum/.test(id)) {
    return 'slot_te_deum';
  }
  if (/giáo\s*đầu|invitatory|thánh\s*vịnh\s*giáo\s*đầu|thánh\s*vịnh\s*mời\s*gọi|kinh\s*mời\s*gọi|mở\s*đầu/.test(title) || /invitatory/.test(id)) {
    // Only map invitatory antiphon/psalm (skip generic opening versicle if Morning/Readings has separate invitatory)
    if (
      hourType === 'OFFICE_OF_READINGS' ||
      hourType === 'MORNING_PRAYER'
    ) {
      return 'slot_invitatory';
    }
    return null;
  }
  if (/thánh\s*thi|^hymn\b/.test(title) || /\bhymn\b/.test(id)) {
    return 'slot_hymn';
  }
  if (
    /thánh\s*ca\s*tin\s*mừng|benedictus|magnificat|nunc\s*dimittis|ca\s*vãn|gospel\s*canticle/.test(
      title
    ) ||
    /benedictus|magnificat|nunc-dimittis|gospel-canticle/.test(id)
  ) {
    return 'slot_gospel_canticle';
  }
  if (
    /^(?:ca\s*vịnh|thánh\s*vịnh|thánh\s*ca|tv\b|tc\b|psalm\b|canticle\b)/.test(title) ||
    /psalm|canticle/.test(id)
  ) {
    return 'slot_psalmody';
  }
  if (
    /bài\s*đọc\s*(?:ii|2)|giáo\s*phụ|hạnh\s*các\s*thánh|second\s*reading/.test(title) ||
    /reading-2|reading_2/.test(id)
  ) {
    counters.readings = Math.max(counters.readings, 2);
    return 'slot_reading_2';
  }
  if (
    /lời\s*chúa|đọc\s*sách|bài\s*đọc|short\s*reading|scripture\s*reading|first\s*reading/.test(
      title
    ) ||
    /reading/.test(id)
  ) {
    counters.readings += 1;
    if (hourType === 'OFFICE_OF_READINGS' && counters.readings >= 2) {
      return 'slot_reading_2';
    }
    return 'slot_reading_1';
  }
  if (/xướng\s*đáp|responsory/.test(title) || /responsory/.test(id)) {
    counters.responsories += 1;
    if (hourType === 'OFFICE_OF_READINGS' && counters.responsories >= 2) {
      return 'slot_responsory_2';
    }
    return 'slot_responsory_1';
  }
  if (/lời\s*cầu|intercession/.test(title) || /intercession/.test(id)) {
    return 'slot_intercessions';
  }
  if (
    /lời\s*nguyện|concluding\s*prayer|collect/.test(title) ||
    /prayer|collect/.test(id)
  ) {
    return 'slot_prayer';
  }
  return null;
}

/**
 * Extracts a map of canonical slots from an array of HourSectionItem[] (e.g. from KPV book JSON)
 * so the Inheritance Engine and Admin UI can display exact inherited preview texts.
 */
export function extractSlotsFromHourSections(
  sections: HourSectionItem[] | undefined | null,
  hourType: LiturgicalHourType,
  lang: string = 'vi'
): Partial<Record<LiturgicalSlotId, SlotContentOverride>> {
  if (!sections || sections.length === 0) return {};

  const result: Partial<Record<LiturgicalSlotId, SlotContentOverride>> = {};
  const psalmChunks: string[] = [];
  const counters = { readings: 0, responsories: 0 };

  for (const sec of sections) {
    const slotId = classifyHourSectionToSlot(sec, hourType, counters);
    if (!slotId) continue;

    const blocks = sec.blocksByLang?.[lang] ?? sec.blocksByLang?.vi ?? [];
    const title = sec.titleByLang?.[lang] ?? sec.titleByLang?.vi ?? '';
    const text = blocksToEditorText(blocks).trim();

    if (slotId === 'slot_te_deum') {
      result.slot_te_deum = { teDeumEnabled: true };
      continue;
    }

    if (slotId === 'slot_psalmody') {
      if (text) {
        const heading = title ? `### ${title}\n` : '';
        psalmChunks.push(`${heading}${text}`);
      }
      continue;
    }

    if (!text) continue;

    // For slot_invitatory, extract the antiphon line if present (keeps editor focused on the antiphon)
    if (slotId === 'slot_invitatory') {
      if (!result.slot_invitatory) {
        const antiphonBlocks = blocks.filter((b) => b.type === 'antiphon');
        const invitText =
          antiphonBlocks.length > 0 ? blocksToEditorText(antiphonBlocks).trim() : text;
        result.slot_invitatory = {
          textByLang: { [lang]: invitText },
          invitatoryPsalmId: '94',
        };
      }
      continue;
    }

    if (!result[slotId]) {
      result[slotId] = {
        textByLang: { [lang]: text },
        ...(sec.citation ? { citation: sec.citation } : {}),
      };
    } else if (slotId === 'slot_reading_1' || slotId === 'slot_reading_2') {
      const prev = result[slotId]!.textByLang?.[lang] ?? '';
      result[slotId] = {
        ...result[slotId],
        textByLang: { [lang]: `${prev}\n\n${text}`.trim() },
      };
    }
  }

  if (psalmChunks.length > 0) {
    result.slot_psalmody = {
      textByLang: { [lang]: psalmChunks.join('\n\n') },
    };
  }

  return result;
}

export interface InheritanceLayerInput {
  kind: LiturgicalLayerKind;
  layerKey: string;
  labelVi: string;
  /** Sparse overrides saved in CMS for this layer + hour */
  cmsSlots?: HourSlotsOverrideMap;
  /** Built-in KPV book / default slots for this layer + hour (read-only base fallback) */
  builtInSlots?: Partial<Record<LiturgicalSlotId, SlotContentOverride>>;
}

export interface ResolvedSlotEntry {
  slotId: LiturgicalSlotId;
  /** Effective resolved value after 4-layer waterfall */
  effectiveValue: SlotContentOverride | null;
  /** Which layer supplied effectiveValue */
  sourceLayerKind: LiturgicalLayerKind | 'BUILTIN_DEFAULT' | null;
  /** Exact human-readable Vietnamese label of the winning layer (e.g. "Ca vịnh Tuần I · Thứ Ba") */
  sourceLabelVi: string;
  /** Whether the currently inspected (topmost) layer explicitly overrides this slot */
  isOverriddenAtCurrentLayer: boolean;
  /** What this slot WOULD inherit if the topmost layer's override were cleared */
  inheritedFallbackValue: SlotContentOverride | null;
  /** Exact label of the lower layer that would supply the inherited fallback */
  inheritedFallbackLabelVi: string;
}

/**
 * Resolves all applicable slots for a given hour across an ordered list of layers
 * (ordered from HIGHEST priority at index 0 to LOWEST base layer at the end).
 *
 * Waterfall rule (Strict Partial Override):
 * - For each slot independently, scan layers from top (index 0) to bottom.
 * - First non-empty override (CMS custom override at that layer, or built-in KPV data at that layer) wins!
 * - Also computes `inheritedFallbackValue` and `inheritedFallbackLabelVi` from layers [1..N]
 *   so the Admin CMS can display the exact inherited text and source provenance for every slot.
 */
export function resolveHourSlotsWithInheritance(params: {
  hourType: LiturgicalHourType;
  lang: string;
  /** Layers ordered from HIGHEST priority (index 0 = active target) to LOWEST (Psalter Base) */
  layersTopToBottom: InheritanceLayerInput[];
  /** Optional default Te Deum boolean when no layer sets teDeumEnabled (e.g. Sunday outside Lent / Solemnity / Feast) */
  defaultTeDeumEnabled?: boolean;
}): Record<LiturgicalSlotId, ResolvedSlotEntry> {
  const { hourType, lang, layersTopToBottom, defaultTeDeumEnabled = false } = params;
  const applicable = getApplicableSlotsForHour(hourType);
  const resolved = {} as Record<LiturgicalSlotId, ResolvedSlotEntry>;

  const pickLayerSlot = (
    layer: InheritanceLayerInput,
    slotId: LiturgicalSlotId,
    allowBuiltIn: boolean
  ): { value: SlotContentOverride; fromCms: boolean } | null => {
    const cmsVal = layer.cmsSlots?.[slotId];
    if (slotId === 'slot_te_deum') {
      if (typeof cmsVal?.teDeumEnabled === 'boolean') {
        return { value: cmsVal, fromCms: true };
      }
      if (allowBuiltIn && typeof layer.builtInSlots?.[slotId]?.teDeumEnabled === 'boolean') {
        return { value: layer.builtInSlots[slotId]!, fromCms: false };
      }
      return null;
    }

    if (hasSlotOverrideData(cmsVal, lang)) {
      return { value: cmsVal!, fromCms: true };
    }
    if (allowBuiltIn && hasSlotOverrideData(layer.builtInSlots?.[slotId], lang)) {
      return { value: layer.builtInSlots![slotId]!, fromCms: false };
    }
    return null;
  };

  for (const def of applicable) {
    const slotId = def.id;
    const topLayer = layersTopToBottom[0];

    // Check if the current (top) layer has an explicit CMS override
    const topCmsMatch = topLayer ? pickLayerSlot(topLayer, slotId, false) : null;
    const isOverriddenAtCurrentLayer = Boolean(topCmsMatch);

    // Find fallback from lower layers (or top layer's own built-in book text if editing a base/common/season layer)
    let inheritedFallbackValue: SlotContentOverride | null = null;
    let inheritedFallbackLabelVi = 'Mặc định Sách KPV';
    let fallbackKind: LiturgicalLayerKind | 'BUILTIN_DEFAULT' | null = null;

    // If top layer itself has built-in KPV data (e.g. editing Layer 1 Psalter or Layer 5 Common), that is its immediate built-in fallback
    if (topLayer) {
      const topBuiltIn = topLayer.builtInSlots?.[slotId];
      if (
        (slotId === 'slot_te_deum' && typeof topBuiltIn?.teDeumEnabled === 'boolean') ||
        (slotId !== 'slot_te_deum' && hasSlotOverrideData(topBuiltIn, lang))
      ) {
        inheritedFallbackValue = topBuiltIn!;
        inheritedFallbackLabelVi = `${topLayer.labelVi} (Sách KPV gốc)`;
        fallbackKind = topLayer.kind;
      }
    }

    if (!inheritedFallbackValue) {
      for (let i = 1; i < layersTopToBottom.length; i++) {
        const layer = layersTopToBottom[i];
        const hit = pickLayerSlot(layer, slotId, true);
        if (hit) {
          inheritedFallbackValue = hit.value;
          inheritedFallbackLabelVi = hit.fromCms
            ? layer.labelVi
            : `${layer.labelVi}`;
          fallbackKind = layer.kind;
          break;
        }
      }
    }

    // Special default for Te Deum when no layer specified it
    if (slotId === 'slot_te_deum' && !inheritedFallbackValue) {
      inheritedFallbackValue = { teDeumEnabled: defaultTeDeumEnabled };
      inheritedFallbackLabelVi = defaultTeDeumEnabled
        ? 'Quy tắc Phụng vụ (Bật cho Chúa Nhật / Lễ Trọng / Lễ Kính)'
        : 'Quy tắc Phụng vụ (Tắt vào ngày thường / Lễ Nhớ)';
      fallbackKind = 'BUILTIN_DEFAULT';
    }

    if (topCmsMatch && topLayer) {
      resolved[slotId] = {
        slotId,
        effectiveValue: topCmsMatch.value,
        sourceLayerKind: topLayer.kind,
        sourceLabelVi: topLayer.labelVi,
        isOverriddenAtCurrentLayer: true,
        inheritedFallbackValue,
        inheritedFallbackLabelVi,
      };
    } else {
      resolved[slotId] = {
        slotId,
        effectiveValue: inheritedFallbackValue,
        sourceLayerKind: fallbackKind,
        sourceLabelVi: inheritedFallbackLabelVi,
        isOverriddenAtCurrentLayer: false,
        inheritedFallbackValue,
        inheritedFallbackLabelVi,
      };
    }
  }

  return resolved;
}

/**
 * Official liturgical rubric rule for singing/reciting the Te Deum in Office of Readings (GILH #68):
 * - SHOW on:
 *   1. Solemnities (`SOLEMNITY*`) and Feasts (`FEAST*`)
 *   2. All days within the Octave of Christmas (Dec 25 – Jan 1)
 *   3. All days within the Octave of Easter (Easter Sunday through 2nd Sunday of Easter)
 *   4. All Sundays OUTSIDE Advent and Lent/Triduum
 * - HIDE on:
 *   - All days of Advent (including Advent Sundays and Dec 17–24) unless a Solemnity/Feast occurs
 *   - All days of Lent (including Lent Sundays) and Triduum unless a Solemnity/Feast occurs
 *   - All weekdays and memorials outside the Christmas/Easter Octaves (e.g., Jan 2, Jan 4, Jan 5)
 */
export function shouldEnableTeDeumByRubric(params: {
  dateISO?: string;
  rankCode?: string;
  season?: string;
  dayOfWeek?: number;
  christmasSubPeriod?: 'OCTAVE' | 'BEFORE_EPIPHANY' | 'AFTER_EPIPHANY';
}): boolean {
  const rank = (params.rankCode ?? '').toUpperCase();
  const isSolemnityOrFeast =
    rank.includes('SOLEMNITY') ||
    (rank.includes('FEAST') && !rank.includes('MEMORIAL'));

  if (isSolemnityOrFeast) {
    return true;
  }

  let effectiveSeason = params.season;
  let dow = params.dayOfWeek;
  let isChristmasOctave = params.christmasSubPeriod === 'OCTAVE';
  let isEasterOctave = rank === 'EASTER_OCTAVE';

  if (params.dateISO && /^\d{4}-\d{2}-\d{2}$/.test(params.dateISO)) {
    const dt = parseISODateUTC(params.dateISO);
    const year = dt.getUTCFullYear();
    const month = dt.getUTCMonth() + 1;
    const day = dt.getUTCDate();
    if (dow === undefined) {
      dow = dt.getUTCDay();
    }
    if (!effectiveSeason) {
      effectiveSeason = computeSeasonalContext(params.dateISO).season;
    }
    if ((month === 12 && day >= 25 && day <= 31) || (month === 1 && day === 1)) {
      isChristmasOctave = true;
    }
    const easter = calculateEasterSundayUTC(year);
    const daysFromEaster = diffDaysUTC(dt, easter);
    if (daysFromEaster >= 0 && daysFromEaster <= 7) {
      isEasterOctave = true;
    }
  }

  if (isChristmasOctave || isEasterOctave) {
    return true;
  }

  const isSunday = dow === 0;
  if (
    isSunday &&
    effectiveSeason !== 'LENT' &&
    effectiveSeason !== 'TRIDUUM'
  ) {
    return true;
  }

  return false;
}

/**
 * Official 14 paragraphs of the Vietnamese Te Deum (HĐGMVN - Các Giờ Kinh Phụng Vụ / kpv.vn).
 */
export const CANONICAL_TE_DEUM_PARAGRAPHS_VI: readonly string[] = [
  'Lạy Thiên Chúa,\nChúng con xin ca ngợi hát mừng,\nTuyên xưng Ngài là Đức Chúa.',
  'Chúa là Cha, Đấng trường tồn vạn đại,\nHoàn vũ này kính cẩn suy tôn.',
  'Trước nhan Chúa, các tổng thần phủ phục, *\nMọi thiên thần và đạo binh thiên quốc\nĐều cảm tạ và cung chúc tôn thờ,\nChẳng khi ngừng vang dậy tiếng tung hô:',
  'Thánh! Thánh! Chí Thánh!\nChúa Tể càn khôn là Đấng Thánh! *\nTrời đất rạng ngời vinh quang Chúa uy linh.',
  'Bậc Tông Đồ đồng thanh ca ngợi Chúa,\nBao vị ngôn sứ tán tụng Ngài.',
  'Đoàn tử đạo quang huy hùng dũng,\nMáu đào đổ ra minh chứng về Ngài,',
  'Và trải rộng khắp nơi trần thế,\nHội Thánh Ngài hoan hỷ tuyên xưng:',
  'Chúa là Cha lẫm liệt uy hùng,\nVà Con Một Ngài chí tôn chí ái,\nCùng Thánh Thần, Đấng an ủi yêu thương.',
  'Lạy Đức Ki-tô, Con Chúa Trời hằng sống,\nNgài là Chúa hiển vinh',
  'Đã chẳng nề mặc lấy xác phàm\nNơi cung lòng Trinh Nữ\nHầu giải phóng nhân loại lầm than.',
  'Ngài đã ra tay chiến thắng tử thần,\nMở cửa trời cho những ai tin tưởng.',
  'Ngài hiển trị bên hữu Chúa Cha,\nNgày cuối cùng sẽ giáng lâm thẩm phán.',
  'Cúi lạy Chúa, xin phù hộ bề tôi,\nNgài cứu chuộc bằng bửu huyết tuôn tràn.',
  'Xin được hợp đoàn cùng muôn thần thánh,\nPhúc miên trường vui hưởng ánh vinh quang.',
];

/**
 * Canonical Vietnamese Te Deum hymn blocks for Office of Readings (Kinh Sách).
 */
export const CANONICAL_TE_DEUM_SECTION: HourSectionItem = {
  id: 'canonical-te-deum',
  titleByLang: {
    vi: 'Thánh thi “Lạy Thiên Chúa” (Te Deum)',
    en: 'Te Deum',
    la: 'Te Deum',
  },
  blocksByLang: {
    vi: CANONICAL_TE_DEUM_PARAGRAPHS_VI.map((text, idx) => ({
      type: 'verse' as const,
      role: idx % 2 === 0 ? ('CHOIR_1' as const) : ('CHOIR_2' as const),
      stanza: idx + 1,
      lines: text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    })),
    en: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'You are God: we praise you;',
          'You are the Lord: we acclaim you;',
          'You are the eternal Father:',
          'All creation worships you.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'To you all angels, all the powers of heaven,',
          'Cherubim and Seraphim, sing in endless praise:',
          'Holy, holy, holy Lord, God of power and might,',
          'heaven and earth are full of your glory.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'The glorious company of apostles praise you.',
          'The noble fellowship of prophets praise you.',
          'The white-robed army of martyrs praise you.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'Throughout the world the holy Church acclaims you:',
          'Father, of majesty unbounded,',
          'your true and only Son, worthy of all worship,',
          'and the Holy Spirit, advocate and guide.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 5,
        lines: [
          'You, Christ, are the king of glory,',
          'the eternal Son of the Father.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 6,
        lines: [
          'When you became man to set us free',
          'you did not spurn the Virgin’s womb.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 7,
        lines: [
          'You overcame the sting of death,',
          'and opened the kingdom of heaven to all believers.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 8,
        lines: [
          'You are seated at God’s right hand in glory.',
          'We believe that you will come, and be our judge.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 9,
        lines: [
          'Come then, Lord, and help your people,',
          'bought with the price of your own blood,',
          'and bring us with your saints',
          'to glory everlasting.',
        ],
      },
      {
        type: 'rubric',
        label: 'NOTE',
        text: 'The concluding part of the hymn may be omitted.',
      },
      {
        type: 'response',
        label: 'RESPONSORY',
        role: 'ALL',
        leader: 'Save your people, Lord, and bless your inheritance.',
        people: 'Govern and uphold them now and always.',
      },
      {
        type: 'response',
        label: 'RESPONSORY',
        role: 'ALL',
        leader: 'Day by day we bless you.',
        people: 'We praise your name for ever.',
      },
      {
        type: 'response',
        label: 'RESPONSORY',
        role: 'ALL',
        leader: 'Keep us today, Lord, from all sin.',
        people: 'Have mercy on us, Lord, have mercy.',
      },
      {
        type: 'response',
        label: 'RESPONSORY',
        role: 'ALL',
        leader: 'Lord, show us your love and mercy;',
        people: 'for we put our trust in you.',
      },
      {
        type: 'response',
        label: 'RESPONSORY',
        role: 'ALL',
        leader: 'In you, Lord, is our hope:',
        people: 'and we shall never hope in vain.',
      },
    ],
  },
};

function buildSlotSectionsFromOverride(
  slotId: LiturgicalSlotId,
  override: SlotContentOverride,
  hourType: LiturgicalHourType,
  lang: string
): HourSectionItem[] {
  if (slotId === 'slot_te_deum') {
    return override.teDeumEnabled ? [CANONICAL_TE_DEUM_SECTION] : [];
  }

  const text = (override.textByLang?.[lang] ?? override.textByLang?.vi ?? '').trim();
  if (!text) return [];

  // Special support for multi-psalm psalmody separated by "### Title" headings (plain text or rich HTML)
  if (slotId === 'slot_psalmody') {
    if (isRichHtmlContent(text)) {
      const ast = parseSanitizedHtmlToAst(text);
      const hasHeadingMarker = ast.some((node) =>
        /^###\s+/.test(astNodesToPlainText([node]).trim())
      );
      if (hasHeadingMarker) {
        const groups: { heading: string; nodes: RichTextAstNode[] }[] = [];
        for (const node of ast) {
          const plain = astNodesToPlainText([node]).trim();
          const m = plain.match(/^###\s+(.+)$/);
          if (m) {
            groups.push({ heading: m[1].trim(), nodes: [] });
          } else {
            if (groups.length === 0) {
              groups.push({ heading: `Thánh vịnh 1`, nodes: [] });
            }
            groups[groups.length - 1].nodes.push(node);
          }
        }
        return groups.map((grp, idx) => {
          const bodyHtml = serializeRichTextAst(grp.nodes);
          const blocks = parseEditorTextToBlocks(bodyHtml || grp.heading);
          return {
            id: `slot-${slotId}-${idx + 1}`,
            titleByLang: {
              [lang]: grp.heading || `Thánh vịnh ${idx + 1}`,
              vi: grp.heading || `Thánh vịnh ${idx + 1}`,
            },
            blocksByLang: { [lang]: blocks },
          };
        });
      }
    } else if (/^###\s+/m.test(text)) {
      const chunks = text.split(/^###\s+/m).filter((c) => c.trim().length > 0);
      return chunks.map((chunk, idx) => {
        const lines = chunk.split('\n');
        const heading = lines[0].trim();
        const body = lines.slice(1).join('\n').trim();
        const blocks = parseEditorTextToBlocks(body || heading);
        return {
          id: `slot-${slotId}-${idx + 1}`,
          titleByLang: { [lang]: heading || `Thánh vịnh ${idx + 1}`, vi: heading || `Thánh vịnh ${idx + 1}` },
          blocksByLang: { [lang]: blocks },
        };
      });
    }
  }

  const blocks: StructuredLiturgyBlock[] = parseEditorTextToBlocks(text);
  const titleVi = getSlotDisplayLabel(slotId, hourType, 'vi');
  const titleEn = getSlotDisplayLabel(slotId, hourType, 'en');

  return [
    {
      id: `slot-${slotId}`,
      titleByLang: {
        vi: titleVi,
        en: titleEn,
        [lang]: lang === 'vi' ? titleVi : titleEn,
      },
      ...(override.citation ? { citation: override.citation } : {}),
      blocksByLang: { [lang]: blocks },
    },
  ];
}

/**
 * Merges resolved 4-layer slot overrides onto base HourSectionItem[] cleanly.
 * Preserves non-overridden sections verbatim (including exact KPV book formatting & unique IDs)
 * while replacing or inserting any slot that was customized at ANY active inheritance layer.
 */
export function applyResolvedSlotsToHourSections(params: {
  baseSections: HourSectionItem[];
  resolvedSlots: Record<LiturgicalSlotId, ResolvedSlotEntry>;
  /** Slots that actually have a CMS override in at least one active layer (top-to-bottom) */
  cmsActiveSlotIds: ReadonlySet<LiturgicalSlotId>;
  hourType: LiturgicalHourType;
  lang: string;
}): {
  sections: HourSectionItem[];
  preferredInvitatoryPsalmId?: '94' | '99' | '66' | '23';
} {
  const { baseSections, resolvedSlots, cmsActiveSlotIds, hourType, lang } = params;

  const preferredInvitatoryPsalmId =
    resolvedSlots.slot_invitatory?.effectiveValue?.invitatoryPsalmId;

  const teDeumValue =
    hourType === 'OFFICE_OF_READINGS'
      ? resolvedSlots.slot_te_deum?.effectiveValue?.teDeumEnabled
      : undefined;
  const shouldEvaluateTeDeum =
    hourType === 'OFFICE_OF_READINGS' && typeof teDeumValue === 'boolean';

  if (cmsActiveSlotIds.size === 0 && !shouldEvaluateTeDeum && baseSections.length > 0) {
    return { sections: baseSections, preferredInvitatoryPsalmId };
  }

  // If baseSections is empty (e.g., building preview purely from slots), assemble directly in canonical order
  if (baseSections.length === 0) {
    const assembled: HourSectionItem[] = [];
    for (const def of getApplicableSlotsForHour(hourType)) {
      const entry = resolvedSlots[def.id];
      if (!entry?.effectiveValue) continue;
      assembled.push(...buildSlotSectionsFromOverride(def.id, entry.effectiveValue, hourType, lang));
    }
    return { sections: assembled, preferredInvitatoryPsalmId };
  }

  const counters = { readings: 0, responsories: 0 };
  const replacedSlots = new Set<LiturgicalSlotId>();
  const out: HourSectionItem[] = [];

  for (const sec of baseSections) {
    const slotId = classifyHourSectionToSlot(sec, hourType, counters);
    const isSlotActive =
      slotId !== null &&
      (cmsActiveSlotIds.has(slotId) || (slotId === 'slot_te_deum' && shouldEvaluateTeDeum));

    if (slotId && isSlotActive) {
      const entry = resolvedSlots[slotId];
      if (slotId === 'slot_te_deum') {
        replacedSlots.add(slotId);
        if (entry?.effectiveValue?.teDeumEnabled) {
          out.push(sec);
        }
        continue;
      }

      if (slotId === 'slot_invitatory') {
        replacedSlots.add(slotId);
        const customText = (
          entry?.effectiveValue?.textByLang?.[lang] ??
          entry?.effectiveValue?.textByLang?.vi ??
          ''
        ).trim();
        if (customText) {
          const existingBlocks = sec.blocksByLang?.[lang] ?? sec.blocksByLang?.vi ?? [];
          const parsedCustom = parseEditorTextToBlocks(customText);
          // Replace only antiphon blocks if the base section already contains the Invitatory Psalm verses
          const hasPsalmVerses = existingBlocks.some((b) => b.type === 'verse');
          if (hasPsalmVerses) {
            const cleanedAntiphonText = customText.replace(/^(?:ĐC|Điệp\s+ca)\s*[:.]?\s*/i, '').trim();
            const updatedBlocks = existingBlocks.map((b) =>
              b.type === 'antiphon' ? { ...b, text: cleanedAntiphonText } : b
            );
            const hasAntiphon = existingBlocks.some((b) => b.type === 'antiphon');
            out.push({
              ...sec,
              blocksByLang: {
                ...sec.blocksByLang,
                [lang]: hasAntiphon
                  ? updatedBlocks
                  : [{ type: 'antiphon', label: 'ĐC', text: cleanedAntiphonText }, ...existingBlocks],
              },
            });
          } else {
            out.push({
              ...sec,
              blocksByLang: {
                ...sec.blocksByLang,
                [lang]: parsedCustom,
              },
            });
          }
        } else {
          out.push(sec);
        }
        continue;
      }

      // For multi-section slots like psalmody, insert replacement once and skip subsequent base psalm sections
      if (replacedSlots.has(slotId)) {
        continue;
      }
      replacedSlots.add(slotId);
      if (entry?.effectiveValue) {
        const built = buildSlotSectionsFromOverride(slotId, entry.effectiveValue, hourType, lang);
        if (built.length > 0) {
          out.push(...built);
        } else {
          out.push(sec);
        }
      } else {
        out.push(sec);
      }
    } else {
      out.push(sec);
    }
  }

  // Insert any active slots (CMS-overridden OR rubric-enabled Te Deum in Office of Readings)
  // that were NOT present in baseSections in canonical liturgical order
  const applicable = getApplicableSlotsForHour(hourType);
  for (const def of applicable) {
    const isSlotActive =
      cmsActiveSlotIds.has(def.id) || (def.id === 'slot_te_deum' && shouldEvaluateTeDeum);
    if (!isSlotActive || replacedSlots.has(def.id)) continue;
    const entry = resolvedSlots[def.id];
    if (!entry?.effectiveValue) continue;
    if (def.id === 'slot_te_deum' && !entry.effectiveValue.teDeumEnabled) continue;

    const built = buildSlotSectionsFromOverride(def.id, entry.effectiveValue, hourType, lang);
    if (built.length === 0) continue;

    // Insert right before closing prayer (immediately after Responsory II for Te Deum)
    const prayerIdx = out.findIndex((s) =>
      /lời\s*nguyện|concluding\s*prayer|kết\s*thúc/i.test(s.titleByLang?.vi ?? s.titleByLang?.en ?? '')
    );
    if (def.id !== 'slot_prayer' && prayerIdx >= 0) {
      out.splice(prayerIdx, 0, ...built);
    } else {
      out.push(...built);
    }
  }

  // Guarantee unique React keys across all assembled sections
  const seenIds = new Map<string, number>();
  const deduped = out.map((sec, idx) => {
    const rawId = sec.id || `sec-${idx}`;
    const count = (seenIds.get(rawId) ?? 0) + 1;
    seenIds.set(rawId, count);
    return count === 1 ? sec : { ...sec, id: `${rawId}-v${count}` };
  });

  return { sections: deduped, preferredInvitatoryPsalmId };
}
