import type { HourSectionItem, StructuredLiturgyBlock } from '../types/liturgy';

export type InvitatoryPsalmId = '94' | '99' | '66' | '23';

export interface InvitatoryPsalmDef {
  id: InvitatoryPsalmId;
  shortLabelByLang: Record<string, string>;
  titleByLang: Record<string, string>;
  citation: string;
  epigraphVi: string[];
  versesVi: StructuredLiturgyBlock[];
}

/**
 * Four official Invitatory Psalms permitted for Morning Prayer / Office of Readings
 * under the General Instruction of the Liturgy of the Hours (GILH #34).
 * All Vietnamese psalm texts are 100% verbatim from the official Vietnamese
 * 'Các Giờ Kinh Phụng Vụ' PDF archive.
 */
export const INVITATORY_PSALMS: Record<InvitatoryPsalmId, InvitatoryPsalmDef> = {
  '94': {
    id: '94',
    shortLabelByLang: {
      vi: 'Tv 94 (95)',
      en: 'Ps 95 (94)',
      fr: 'Ps 94 (95)',
      es: 'Sal 94 (95)',
      it: 'Sal 94 (95)',
    },
    titleByLang: {
      vi: 'Thánh vịnh 94 (95)',
      en: 'Psalm 95 (94)',
      fr: 'Psaume 94 (95)',
      es: 'Salmo 94 (95)',
      it: 'Salmo 94 (95)',
    },
    citation: 'Tv 94 (95)',
    epigraphVi: ['Kêu mời ca tụng Thiên Chúa'],
    versesVi: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Hãy đến đây ta reo hò mừng Chúa,',
          'tung hô Người là núi đá độ trì ta. *',
          'Vào trước Thánh Nhan dâng lời cảm tạ,',
          'cùng tung hô theo điệu hát cung đàn.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Bởi Đức Chúa là Chúa Trời cao cả,',
          'là đại vương trổi vượt chư thần,',
          'nắm trong tay bao vực sâu lòng đất,',
          'giữ chủ quyền muôn ngọn núi vút cao.*',
          'Đại dương Chúa đã tạo thành là của Chúa,',
          'lục địa do tay Người nhào nắn cũng thuộc về Người.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Hãy vào đây ta cúi mình phủ phục,',
          'quỳ trước tôn nhan Chúa là Đấng dựng nên ta. *',
          'Bởi chính Người là Thiên Chúa ta thờ,',
          'còn ta là dân Người lãnh đạo,',
          'là đoàn chiên tay Người dẫn dắt.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'Ngày hôm nay, ước gì anh em nghe tiếng Chúa! *',
          'Người phán: "Các ngươi chớ cứng lòng',
          'như tại Mê-ri-ba,',
          'như ngày ở Ma-xa trong sa mạc,',
          'nơi tổ phụ các ngươi đã từng thách thức',
          'và dám thử thách Ta',
          'dù đã thấy những việc Ta làm.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 5,
        lines: [
          '"Suốt bốn mươi năm,',
          'dòng giống này làm Ta chán ngán,',
          'Ta đã nói:',
          'Đây là dân tâm hồn lầm lạc,',
          'chúng nào biết đến đường lối của Ta!',
          'Nên Ta mới thịnh nộ thề rằng:',
          'Chúng sẽ không được vào chốn yên nghỉ của Ta."',
        ],
      },
    ],
  },
  '99': {
    id: '99',
    shortLabelByLang: {
      vi: 'Tv 99 (100)',
      en: 'Ps 100 (99)',
      fr: 'Ps 99 (100)',
      es: 'Sal 99 (100)',
      it: 'Sal 99 (100)',
    },
    titleByLang: {
      vi: 'Thánh vịnh 99 (100)',
      en: 'Psalm 100 (99)',
      fr: 'Psaume 99 (100)',
      es: 'Salmo 99 (100)',
      it: 'Salmo 99 (100)',
    },
    citation: 'Tv 99 (100)',
    epigraphVi: ['Niềm vui của người tiến vào đền thánh'],
    versesVi: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Hãy tung hô Chúa, hỡi toàn thể địa cầu, *',
          'phụng thờ Chúa với niềm hoan hỷ,',
          'vào trước thánh nhan Người giữa tiếng hò reo.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Hãy nhìn nhận Chúa là Thượng Đế,',
          'chính Người dựng nên ta, ta thuộc về Người, *',
          'ta là dân Người, là đoàn chiên Người dẫn dắt.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Hãy vào cửa thánh điện cất tiếng tạ ơn,',
          'tới khuôn viên đền vàng dâng lời ca ngợi, *',
          'tạ ơn Chúa và chúc tụng danh Người.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'Bởi vì Chúa nhân hậu,',
          'muôn ngàn đời Chúa vẫn trọn tình thương, *',
          'qua bao thế hệ, vẫn một niềm thành tín.',
        ],
      },
    ],
  },
  '66': {
    id: '66',
    shortLabelByLang: {
      vi: 'Tv 66 (67)',
      en: 'Ps 67 (66)',
      fr: 'Ps 66 (67)',
      es: 'Sal 66 (67)',
      it: 'Sal 66 (67)',
    },
    titleByLang: {
      vi: 'Thánh vịnh 66 (67)',
      en: 'Psalm 67 (66)',
      fr: 'Psaume 66 (67)',
      es: 'Salmo 66 (67)',
      it: 'Salmo 66 (67)',
    },
    citation: 'Tv 66 (67)',
    epigraphVi: ['Chư dân ca ngợi Thiên Chúa'],
    versesVi: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Nguyện Chúa Trời dủ thương và chúc phúc,',
          'xin tỏa ánh tôn nhan rạng ngời trên chúng con, *',
          'cho cả hoàn cầu biết đường lối Chúa,',
          'và muôn nước biết ơn cứu độ của Ngài.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Ước gì chư dân cảm tạ Ngài, lạy Thiên Chúa,',
          'chư dân phải đồng thanh cảm tạ Ngài!',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Ước gì muôn nước reo hò mừng rỡ,',
          'vì Chúa cai trị cả hoàn cầu theo lẽ công minh, *',
          'Người cai trị muôn nước theo đường chính trực',
          'và lãnh đạo muôn dân trên mặt đất này.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'Ước gì chư dân cảm tạ Ngài, lạy Thiên Chúa,',
          'chư dân phải đồng thanh cảm tạ Ngài.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 5,
        lines: [
          'Đất đã sinh ra mùa màng hoa trái:',
          'Chúa Trời, Chúa chúng ta, đã ban phúc lộc. *',
          'Nguyện Chúa Trời ban phúc lộc cho ta',
          'ước chi toàn cõi đất kính sợ Người!',
        ],
      },
    ],
  },
  '23': {
    id: '23',
    shortLabelByLang: {
      vi: 'Tv 23 (24)',
      en: 'Ps 24 (23)',
      fr: 'Ps 23 (24)',
      es: 'Sal 23 (24)',
      it: 'Sal 23 (24)',
    },
    titleByLang: {
      vi: 'Thánh vịnh 23 (24)',
      en: 'Psalm 24 (23)',
      fr: 'Psaume 23 (24)',
      es: 'Salmo 23 (24)',
      it: 'Salmo 23 (24)',
    },
    citation: 'Tv 23 (24)',
    epigraphVi: ['Đức Vua vinh hiển tiến vào đền thánh'],
    versesVi: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Chúa làm chủ trái đất cùng muôn vật muôn loài,',
          'làm chủ hoàn cầu với toàn thể dân cư. *',
          'Nền trái đất cùng muôn vật muôn loài,',
          'đặt vững vàng trên làn nước mênh mông.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Ai được lên núi Chúa?',
          'Ai được ở trong đền thánh của Người?',
          'Đó là kẻ tay sạch lòng thanh,',
          'chẳng mê theo ngẫu tượng,',
          'không thề gian thề dối.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Người ấy sẽ được Chúa ban phúc lành,',
          'được Thiên Chúa cứu độ thưởng công xứng đáng. *',
          'Đây chính là dòng dõi những kẻ kiếm tìm Người,',
          'tìm thánh nhan Thiên Chúa nhà Giacóp.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'Hỡi cửa đền, hãy cất cao lên, *',
          'cao lên nữa, hỡi cửa đền cổ kính,',
          'để Đức Vua vinh hiển ngự vào.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 5,
        lines: [
          'Đức Vua vinh hiển đó là ai? *',
          'Là Đức Chúa mạnh mẽ oai hùng,',
          'Đức Chúa oai hùng khi xuất trận.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 6,
        lines: [
          'Hỡi cửa đền, hãy cất cao lên, *',
          'cao lên nữa, hỡi cửa đền cổ kính,',
          'để Đức Vua vinh hiển ngự vào.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 7,
        lines: [
          'Đức Vua vinh hiển đó là ai? *',
          'Là Chúa Tể càn khôn:',
          'chính Người là Đức Vua vinh hiển.',
        ],
      },
    ],
  },
};

export const INVITATORY_PSALM_ORDER: InvitatoryPsalmId[] = ['94', '99', '66', '23'];

const GIAO_DAU_RE = /^giáo\s+đầu\b|^invitatory\b/i;
const INVITATORY_PSALM_TITLE_RE = /^(?:tv|thánh\s+vịnh|ps|psalm)\s*(?:94|95|99|100|66|67|23|24)\b/i;
const HYMN_TITLE_RE = /^thánh\s+thi\b|^hymn\b/i;

/**
 * Returns the index of the Giáo đầu / Invitatory section if present near the start of an hour.
 */
export function findGiaoDauIndex(sections: Array<{ title?: string; titleByLang?: Record<string, string> }>): number {
  const limit = Math.min(sections.length, 3);
  for (let i = 0; i < limit; i++) {
    const item = sections[i];
    if (!item || typeof item !== 'object') continue;
    const title = item.title ?? item.titleByLang?.vi ?? item.titleByLang?.en ?? '';
    if (GIAO_DAU_RE.test(title.trim())) return i;
  }
  return -1;
}

/**
 * Returns the index of the Invitatory Psalm section (Tv 94 / 99 / 66 / 23) immediately following Giáo đầu
 * (and always before Thánh thi / Hymn), or -1 if none is present.
 */
export function findInvitatoryPsalmIndex(
  sections: Array<{ title?: string; titleByLang?: Record<string, string> }>
): number {
  const gdIdx = findGiaoDauIndex(sections);
  if (gdIdx >= 0) {
    const nextIdx = gdIdx + 1;
    if (nextIdx >= sections.length) return -1;
    const item = sections[nextIdx];
    if (!item || typeof item !== 'object') return -1;
    const title =
      item.title ??
      item.titleByLang?.vi ??
      item.titleByLang?.en ??
      '';
    if (HYMN_TITLE_RE.test(title.trim())) return -1;
    return INVITATORY_PSALM_TITLE_RE.test(title.trim()) ? nextIdx : -1;
  }
  const end = Math.min(sections.length, 2);
  for (let i = 0; i < end; i++) {
    const item = sections[i];
    if (!item || typeof item !== 'object') continue;
    const title = item.title ?? item.titleByLang?.vi ?? item.titleByLang?.en ?? '';
    if (HYMN_TITLE_RE.test(title.trim())) return -1;
    if (INVITATORY_PSALM_TITLE_RE.test(title.trim())) return i;
  }
  return -1;
}

/**
 * Cleans an inline Tv 94 body that was merged into Sunday Week 1 Giáo đầu's antiphon/paragraphs,
 * keeping only the opening response and the clean Invitatory Antiphon.
 */
function sanitizeInlineInvitatoryGiaoDauBlocks(
  blocks: StructuredLiturgyBlock[]
): StructuredLiturgyBlock[] {
  const out: StructuredLiturgyBlock[] = [];
  for (const b of blocks) {
    if (b.type === 'paragraph' && /Bởi Đức Chúa là Chúa Trời cao cả|Hãy vào đây ta cúi mình|Suốt bốn mươi năm/i.test(b.text ?? '')) {
      continue;
    }
    if (b.type === 'antiphon' && (b.text ?? '').includes('Hãy đến đây ta reo hò mừng Chúa')) {
      // Split duplicated psalm stanza 1 off the Sunday Week 1 antiphon
      const m = (b.text ?? '').match(/^(.*?(?:Halêluia|Alleluia)\.)\s+Hãy đến đây/i);
      if (m) {
        out.push({ ...b, text: m[1].trim() });
        continue;
      }
    }
    out.push(b);
  }
  return out;
}

/**
 * Applies the user's chosen Invitatory Psalm (Tv 94, Tv 99, Tv 66, or Tv 23) to a Morning Prayer
 * or Office of Readings hour section list, preserving the day's verbatim Giáo đầu antiphon.
 */
export function applyInvitatoryPsalmSelectionToHourItems(
  sections: HourSectionItem[],
  selectedId: InvitatoryPsalmId,
  isMorningOrReadings: boolean
): { sections: HourSectionItem[]; invitatoryPsalmSectionId: string | null } {
  if (!isMorningOrReadings || sections.length === 0) {
    return { sections, invitatoryPsalmSectionId: null };
  }

  const cloned = sections
    .filter((s): s is HourSectionItem => Boolean(s && typeof s === 'object'))
    .map((s) => ({
      ...s,
      titleByLang: s.titleByLang ?? {},
      blocksByLang: s.blocksByLang ?? {},
    }));

  const gdIdx = findGiaoDauIndex(cloned);
  const psalmIdx = findInvitatoryPsalmIndex(cloned);

  if (gdIdx < 0 && psalmIdx < 0) {
    return { sections: cloned, invitatoryPsalmSectionId: null };
  }

  const def = INVITATORY_PSALMS[selectedId];
  const psalmBlocks: StructuredLiturgyBlock[] = [
    { type: 'rubric', label: 'EPIGRAPH', lines: def.epigraphVi },
    ...def.versesVi,
  ];

  if (psalmIdx >= 0 && cloned[psalmIdx]) {
    const existing = cloned[psalmIdx];
    const id = existing.id || `invitatory-tv-${def.id}`;
    cloned[psalmIdx] = {
      ...existing,
      id,
      titleByLang: {
        ...(existing.titleByLang ?? {}),
        vi: def.titleByLang.vi,
        en: def.titleByLang.en,
        fr: def.titleByLang.fr,
        es: def.titleByLang.es,
        it: def.titleByLang.it,
      },
      citation: def.citation,
      blocksByLang: {
        ...(existing.blocksByLang ?? {}),
        vi: psalmBlocks,
      },
    };
    return { sections: cloned, invitatoryPsalmSectionId: id };
  }

  // Case: Giáo đầu exists without a separate Invitatory Psalm section (e.g., Sunday Week 1 Morning Prayer)
  const gdSec = cloned[gdIdx];
  if (!gdSec) {
    return { sections: cloned, invitatoryPsalmSectionId: null };
  }
  const existingViBlocks = Array.isArray(gdSec.blocksByLang?.vi) ? gdSec.blocksByLang.vi : [];
  const cleanedVi = sanitizeInlineInvitatoryGiaoDauBlocks(existingViBlocks);
  cloned[gdIdx] = {
    ...gdSec,
    blocksByLang: {
      ...(gdSec.blocksByLang ?? {}),
      vi: cleanedVi,
    },
  };

  const insertedId = `${gdSec.id || 'gd'}-invitatory-tv-${def.id}`;
  const insertedSection: HourSectionItem = {
    id: insertedId,
    titleByLang: def.titleByLang,
    citation: def.citation,
    blocksByLang: {
      vi: psalmBlocks,
    },
  };

  cloned.splice(gdIdx + 1, 0, insertedSection);
  return { sections: cloned, invitatoryPsalmSectionId: insertedId };
}

export interface SimplePdfSection {
  id: string;
  title: string;
  citation?: string;
  blocks: StructuredLiturgyBlock[];
}

/**
 * Applies the user's chosen Invitatory Psalm (Tv 94, Tv 99, Tv 66, or Tv 23) to a
 * verbatim KPV PDF book section array (used in KpvBookBrowserModal).
 */
export function applyInvitatoryPsalmSelectionToPdfSections<T extends SimplePdfSection>(
  sections: T[],
  selectedId: InvitatoryPsalmId,
  isMorningOrReadings: boolean
): { sections: T[]; invitatoryPsalmSectionId: string | null } {
  if (!isMorningOrReadings || sections.length === 0) {
    return { sections, invitatoryPsalmSectionId: null };
  }

  const gdIdx = findGiaoDauIndex(sections);
  const psalmIdx = findInvitatoryPsalmIndex(sections);

  if (gdIdx < 0 && psalmIdx < 0) {
    return { sections, invitatoryPsalmSectionId: null };
  }

  const def = INVITATORY_PSALMS[selectedId];
  const psalmBlocks: StructuredLiturgyBlock[] = [
    { type: 'rubric', label: 'EPIGRAPH', lines: def.epigraphVi },
    ...def.versesVi,
  ];

  const cloned = sections.map((s) => ({ ...s }));

  if (psalmIdx >= 0) {
    const existing = cloned[psalmIdx];
    const id = existing.id || `invitatory-tv-${def.id}`;
    cloned[psalmIdx] = {
      ...existing,
      id,
      title: def.titleByLang.vi,
      citation: def.citation,
      blocks: psalmBlocks,
    };
    return { sections: cloned, invitatoryPsalmSectionId: id };
  }

  const gdSec = cloned[gdIdx];
  cloned[gdIdx] = {
    ...gdSec,
    blocks: sanitizeInlineInvitatoryGiaoDauBlocks(gdSec.blocks),
  };

  const insertedId = `${gdSec.id}-invitatory-tv-${def.id}`;
  const inserted = {
    id: insertedId,
    title: def.titleByLang.vi,
    citation: def.citation,
    blocks: psalmBlocks,
  } as T;

  cloned.splice(gdIdx + 1, 0, inserted);
  return { sections: cloned, invitatoryPsalmSectionId: insertedId };
}

