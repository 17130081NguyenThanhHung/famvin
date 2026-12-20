/**
 * Authoritative Vietnamese Christmas Time, Christmas Octave (Dec 24–Jan 1),
 * Holy Family, Mary Mother of God (Jan 1), and Epiphany (Jan 2–3) Proper Builders.
 *
 * All psalm/canticle bodies and verbatim liturgical sections are sourced directly
 * from the loaded HĐGMVN KPV JSON bundles (`season-advent-christmas.json`,
 * `sanctorale-01.json`, `psalter-w1..w4.json`, `commons.json`) without mutating
 * any raw JSON files or English (`en`) data.
 */

import type {
  LiturgicalHourType,
  StructuredLiturgyBlock,
} from '../types/liturgy';
import type {
  KpvNamedHoursItem,
  KpvPsalterWeekData,
  KpvSanctoraleEntry,
  KpvSeasonEntry,
  PdfHourSection,
} from '../lib/kpv-book-loader';
import { MIDDAY_HYMNS_BY_HOUR } from './hour-supplements';
import { getMiddaySeasonalAntiphon } from './midday-psalmody-rules';
import {
  getYearCycleGospelAntiphon,
  SPECIAL_TRANSITION_LITURGY,
  type LiturgicalYearCycle,
} from './liturgical-year-abc-antiphons';

type MiddayHourType = 'MIDDAY_TERCE' | 'MIDDAY_SEXT' | 'MIDDAY_NONE';

const KET_THUC_MIDDAY_SECTION: PdfHourSection = {
  id: 'christmas-midday-ket-thuc',
  title: 'Kết thúc',
  blocks: [
    {
      type: 'response',
      leader: 'Nào ta chúc tụng Chúa.',
      people: 'Tạ ơn Chúa.',
    },
  ],
};

const KET_THUC_MAJOR_SECTION: PdfHourSection = {
  id: 'christmas-major-ket-thuc',
  title: 'Kết thúc',
  blocks: [
    {
      type: 'paragraph',
      text: 'Xin Thiên Chúa toàn năng ban phúc lành cho tất cả chúng ta. Xin Người che chở chúng ta khỏi mọi sự dữ, và dẫn đưa chúng ta tới cõi sống muôn đời. – A-men.',
    },
  ],
};

const STANDARD_GIAO_DAU_EP: PdfHourSection = {
  id: 'christmas-ep-giao-dau',
  title: 'Giáo đầu',
  blocks: [
    {
      type: 'response',
      leader: 'Lạy Chúa Trời, xin mở miệng con,',
      people: 'cho con cất tiếng ngợi khen Ngài.',
    },
    {
      type: 'response',
      leader: 'Lạy Chúa Trời, xin mau tới cứu giúp con.',
      people: 'Muôn lạy Chúa, xin vội vàng phù trợ.',
    },
    {
      type: 'doxology',
      text: 'Sáng danh Đức Chúa Cha và Đức Chúa Con và Đức Chúa Thánh Thần. Như đã có trước vô cùng và bây giờ và hằng có và đời đời chẳng cùng. A-men. Ha-lê-lui-a.',
    },
  ],
};

const STANDARD_GIAO_DAU_OOR: PdfHourSection = {
  id: 'christmas-oor-giao-dau',
  title: 'Giáo đầu',
  blocks: [
    {
      type: 'response',
      leader: 'Lạy Chúa Trời, xin mở miệng con,',
      people: 'cho con cất tiếng ngợi khen Ngài.',
    },
    {
      type: 'doxology',
      text: 'Sáng danh Đức Chúa Cha và Đức Chúa Con và Đức Chúa Thánh Thần. Như đã có trước vô cùng và bây giờ và hằng có và đời đời chẳng cùng. A-men. Ha-lê-lui-a.',
    },
  ],
};

function cloneSection(sec: PdfHourSection, idOverride?: string): PdfHourSection {
  return {
    ...sec,
    id: idOverride ?? sec.id,
    blocks: Array.isArray(sec.blocks)
      ? sec.blocks.map((b) => ({
          ...b,
          ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
        }))
      : [],
  };
}

function cloneSections(sections: PdfHourSection[]): PdfHourSection[] {
  return sections.map((s) => cloneSection(s));
}

function stripAntiphons(sec: PdfHourSection): PdfHourSection {
  const cloned = cloneSection(sec);
  cloned.blocks = cloned.blocks.filter(
    (b) =>
      b.type !== 'antiphon' &&
      !(b.type === 'paragraph' && /^(?:Giờ\s+(?:Ba|Sáu|Chín))$/i.test((b.text ?? '').trim()))
  );
  return cloned;
}

function withAntiphon(
  sec: PdfHourSection,
  antiphonText: string,
  label = 'ĐC:',
  titleOverride?: string
): PdfHourSection {
  const stripped = stripAntiphons(sec);
  return {
    ...stripped,
    title: titleOverride ?? stripped.title,
    blocks: [
      {
        type: 'antiphon',
        role: 'ALL',
        label,
        text: antiphonText,
      },
      ...stripped.blocks,
    ],
  };
}

function buildStandardMiddayHymnSection(activeHour: MiddayHourType): PdfHourSection {
  const hymn = MIDDAY_HYMNS_BY_HOUR[activeHour];
  return {
    id: `christmas-std-midday-hymn-${activeHour.toLowerCase()}`,
    title: hymn.titleByLang.vi ?? 'Thánh thi',
    blocks: hymn.blocksVi.map((b) => ({
      ...b,
      ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
    })),
  };
}

function attachSingleMiddayAntiphon(
  psalmSections: PdfHourSection[],
  antiphonText: string
): PdfHourSection[] {
  return psalmSections.map((sec, idx) => {
    const cleaned = stripAntiphons(sec);
    const baseTitle = (cleaned.title ?? '').trim().replace(/^Ca\s+vịnh\s*·\s*/i, '');
    if (idx === 0) {
      return {
        ...cleaned,
        title: baseTitle ? `Ca vịnh · ${baseTitle}` : 'Ca vịnh',
        blocks: [
          {
            type: 'antiphon',
            role: 'ALL',
            label: 'ĐC:',
            text: antiphonText,
          },
          ...cleaned.blocks,
        ],
      };
    }
    return {
      ...cleaned,
      title: baseTitle || cleaned.title,
    };
  });
}

function extractInlineNumberedAntiphonFromEnd(
  sec: PdfHourSection,
  expectedNum: '2' | '3'
): { cleaned: PdfHourSection; antiphonText: string | null } {
  const cloned = cloneSection(sec);
  if (cloned.blocks.length === 0) {
    return { cleaned: cloned, antiphonText: null };
  }

  const numPrefixRe = new RegExp(`^${expectedNum}\\s+(.+)$`);
  const lastIdx = cloned.blocks.length - 1;
  const lastBlock = cloned.blocks[lastIdx];

  if (lastBlock.type === 'antiphon' && lastBlock.text?.trim()) {
    const text = lastBlock.text.trim().replace(new RegExp(`^${expectedNum}\\s+`), '').trim();
    cloned.blocks = cloned.blocks.slice(0, lastIdx);
    return { cleaned: cloned, antiphonText: text };
  }

  if (lastBlock.type === 'verse' && Array.isArray(lastBlock.lines) && lastBlock.lines.length > 0) {
    const splitIdx = lastBlock.lines.findIndex((line) => numPrefixRe.test(line.trim()));
    if (splitIdx >= 0) {
      const beforeLines = lastBlock.lines.slice(0, splitIdx);
      const antLines = lastBlock.lines.slice(splitIdx);
      const antText = antLines
        .map((l) => l.trim())
        .join(' ')
        .replace(new RegExp(`^${expectedNum}\\s+`), '')
        .replace(/\s+/g, ' ')
        .trim();

      // Separate any embedded "(Chú ý: không đọc kinh \"Vinh danh\"...)" rubric line cleanly
      const rubricStartIdx = beforeLines.findIndex((l) => /^\(?\s*Chú\s+ý\s*:/i.test(l.trim()));
      const keptBlocks = cloned.blocks.slice(0, lastIdx);
      if (rubricStartIdx >= 0) {
        const verseOnly = beforeLines.slice(0, rubricStartIdx);
        const rubricText = beforeLines
          .slice(rubricStartIdx)
          .map((l) => l.trim())
          .join(' ')
          .replace(/^\(/, '')
          .replace(/\)$/, '')
          .trim();
        if (verseOnly.length > 0) {
          keptBlocks.push({ ...lastBlock, lines: verseOnly });
        }
        if (rubricText) {
          keptBlocks.push({ type: 'rubric', label: 'NOTE', text: rubricText });
        }
      } else if (beforeLines.length > 0) {
        keptBlocks.push({ ...lastBlock, lines: beforeLines });
      }
      cloned.blocks = keptBlocks;
      return { cleaned: cloned, antiphonText: antText || null };
    }
  }

  return { cleaned: cloned, antiphonText: null };
}

/**
 * Normalizes KPV PDF Morning Prayer psalmody blocks where:
 * - A standalone `Ca vịnh` (or `Ca vịnh (tuần I Chúa nhật)`) section holds ĐC 1 (`"1 ..."`),
 * - `Tv 62 (63) 2-9` has ĐC 2 (`"2 ..."`) glued onto its final verse stanza, and
 * - `Tc Đn 3,57-88.56` has ĐC 3 (`"3 ..."`) glued onto its final verse stanza.
 *
 * Extracts ĐC 1, ĐC 2, ĐC 3 into canonical `{ type: 'antiphon' }` blocks on `Tv 62`,
 * `Tc Đn 3`, and `Tv 149`, and removes the empty/stub `Ca vịnh` section.
 */
export function normalizeKpvCaVinhMorningPsalms(sections: PdfHourSection[]): PdfHourSection[] {
  const out = cloneSections(sections);
  const caVinhIdx = out.findIndex((s) =>
    /^ca\s+vịnh(?:\s*\([^)]*\))?$/i.test((s.title ?? '').trim())
  );
  if (caVinhIdx < 0) return out;

  const tv62Idx = out.findIndex((s, i) => i > caVinhIdx && /^tv\s+62\b/i.test((s.title ?? '').trim()));
  if (tv62Idx !== caVinhIdx + 1) return out;

  // Extract ĐC 1 from the standalone Ca vịnh section
  const caVinhSec = out[caVinhIdx];
  const dc1Raw = (caVinhSec.blocks ?? [])
    .map((b) => (b.lines ? b.lines.join(' ') : b.text ?? ''))
    .join(' ')
    .replace(/^\s*(?:ĐC\s*1?\s*:?\s*|1\s+)/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!dc1Raw) return out;

  // Attach ĐC 1 onto Tv 62 and extract embedded ĐC 2 from Tv 62's tail
  const tv62Res = extractInlineNumberedAntiphonFromEnd(out[tv62Idx], '2');
  const tv62Title = (tv62Res.cleaned.title ?? '').trim().replace(/^Ca\s+vịnh\s*·\s*/i, '');
  out[tv62Idx] = withAntiphon(tv62Res.cleaned, dc1Raw, 'ĐC 1:', `Ca vịnh · ${tv62Title}`);

  // Attach ĐC 2 onto Tc Đn 3 (if present right after Tv 62) and extract embedded ĐC 3 from Tc Đn 3's tail
  const tcDnIdx = tv62Idx + 1;
  if (tcDnIdx < out.length && /^tc\s+đn\s+3\b/i.test((out[tcDnIdx].title ?? '').trim())) {
    const tcDnRes = extractInlineNumberedAntiphonFromEnd(out[tcDnIdx], '3');
    out[tcDnIdx] = tv62Res.antiphonText
      ? withAntiphon(tcDnRes.cleaned, tv62Res.antiphonText, 'ĐC 2:')
      : tcDnRes.cleaned;

    // Attach ĐC 3 onto Tv 149 (if present right after Tc Đn 3)
    const tv149Idx = tcDnIdx + 1;
    if (
      tv149Idx < out.length &&
      /^tv\s+149\b/i.test((out[tv149Idx].title ?? '').trim()) &&
      tcDnRes.antiphonText
    ) {
      out[tv149Idx] = withAntiphon(out[tv149Idx], tcDnRes.antiphonText, 'ĐC 3:');
    }
  }

  // Remove the standalone Ca vịnh stub section
  out.splice(caVinhIdx, 1);

  // Also normalize any broken ":" Invitatory block in Giao dau (e.g. Dec 30 MP[65])
  if (out[0] && /^giáo\s+đầu$/i.test((out[0].title ?? '').trim())) {
    const onlyColon =
      out[0].blocks.length === 1 &&
      /^:?\s*$/.test((out[0].blocks[0].text ?? '').trim()) &&
      !out[0].blocks[0].leader;
    if (onlyColon) {
      out[0] = {
        ...out[0],
        blocks: [
          {
            type: 'antiphon',
            role: 'ALL',
            label: 'ĐC:',
            text: 'Đức Ki-tô đã giáng trần cứu độ chúng ta, nào ta hãy đến bái thờ Người!',
          },
        ],
      };
    }
  }

  return out;
}

/**
 * Extracts clean `Tv 134, I`, `Tv 134, II`, and `Tc 1 Tm 3,16` verbatim sections
 * from `advent-46.hours.EVENING_PRAYER_1` (`[1]` and `[2]`).
 */
function extractTv134AndTc1Tm316(advent46: KpvSeasonEntry): {
  tv134Part1: PdfHourSection;
  tv134Part2: PdfHourSection;
  tc1Tm316: PdfHourSection;
} | null {
  const ep1 = advent46.hours.EVENING_PRAYER_1 ?? [];
  const raw1 = ep1[1];
  const raw2 = ep1[2];
  if (!raw1 || !raw2) return null;

  const tcMarkerIdx = raw2.blocks.findIndex(
    (b) => b.type === 'paragraph' && /^Tc\s*1\s*Tm\s*3,\s*16/i.test((b.text ?? '').trim())
  );
  if (tcMarkerIdx < 0) return null;

  const tv134Part1: PdfHourSection = {
    ...cloneSection(raw1, 'epiphany-ep1-tv134-1'),
    title: 'Ca vịnh · Tv 134 (135), I',
  };
  const tv134Part2: PdfHourSection = {
    id: 'epiphany-ep1-tv134-2',
    title: 'Tv 134 (135), II',
    blocks: raw2.blocks.slice(0, tcMarkerIdx).map((b) => ({
      ...b,
      ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
    })),
  };
  const tc1Tm316: PdfHourSection = {
    id: 'epiphany-ep1-tc-1tm-3-16',
    title: 'Tc 1 Tm 3,16',
    blocks: raw2.blocks
      .slice(tcMarkerIdx + 1)
      .filter((b) => b.type !== 'antiphon')
      .map((b) => ({
        ...b,
        ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
      })),
  };
  return { tv134Part1, tv134Part2, tc1Tm316 };
}

/**
 * Formats the 7-stanza Epiphany OOR hymn ("Ba hiền sĩ thoạt nhìn Con Trẻ...")
 * verbatim from the tail of `advent-46.hours.EVENING_PRAYER_2[24]` into verse blocks.
 */
function extractEpiphanyOorHymn(advent46: KpvSeasonEntry): PdfHourSection {
  const tailSec = advent46.hours.EVENING_PRAYER_2?.[24];
  const blocks = tailSec?.blocks ?? [];
  const thiIdx = blocks.findIndex((b) => /^thi$/i.test((b.text ?? '').trim()));
  const stanzaParagraphs =
    thiIdx >= 0
      ? blocks
          .slice(thiIdx + 1)
          .map((b) => (b.text ?? '').trim())
          .filter(Boolean)
      : [];

  if (stanzaParagraphs.length >= 7) {
    return {
      id: 'epiphany-oor-hymn',
      title: 'Thánh thi',
      blocks: stanzaParagraphs.map((text, idx) => ({
        type: 'verse' as const,
        role: idx % 2 === 0 ? ('CHOIR_1' as const) : ('CHOIR_2' as const),
        stanza: idx + 1,
        lines: [text],
      })),
    };
  }

  return {
    id: 'epiphany-oor-hymn',
    title: 'Thánh thi',
    blocks: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Ba hiền sĩ thoạt nhìn Con Trẻ,',
          'Vội cúi mình thi lễ tiến dâng:',
          'Này đây phẩm vật đông phương,',
          'Vàng ròng mộc dược nhũ hương kính chầu.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Như biểu tượng Vua cao Chúa cả,',
          'Nắm uy quyền nhiệm lạ vô song,',
          'Chúa Cha tiền định cho Con',
          'Thể theo tiến vật mà tuân ý trời.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Vàng rực rỡ soi ngời ngôi vị,',
          'Ngát hương trầm nhủ ý Thiên Vương,',
          'Ra đời gieo vãi tình thương',
          'Liệm thân mộc dược dọn đường mai sau.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'Bê-lem hỡi, ta nào ngờ tới,',
          'Ngươi trở nên vĩ đại đâu bằng!',
          'Nơi Ngôi Thiên Tử cao sang,',
          'Giáng trần cứu thế ngang hàng lê dân.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 5,
        lines: [
          'Đoàn ngôn sứ bao lần tường thuật',
          'Nhiều cớ bằng sự thật hiển nhiên,',
          'Vua Trời kêu gọi chăm chuyên,',
          'Ngõ hầu đạt tới cơ duyên Nước Người.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 6,
        lines: [
          'Nước Trời ấy trải dài muôn vật,',
          'Phủ trăng sao biển đất thinh không,',
          'Cả bình minh lẫn hoàng hôn,',
          'Thiên nhai vời vợi âm cung mịt mù.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 7,
        lines: [
          'Muôn lạy Đức Giê-su trìu mến,',
          'Đã dủ thương tỏ hiện rỡ rang,',
          'Dâng Ngài hai chữ vinh quang,',
          'Muôn đời hiển trị thiên đàng uy linh.',
        ],
      },
    ],
  };
}

// ============================================================================
// 1. CHRISTMAS VIGIL FIRST VESPERS (24/12 EVENING_PRAYER_1)
// ============================================================================

export function buildChristmasFirstVespersSections(params: {
  advent44: KpvSeasonEntry;
  sanc0101: KpvSanctoraleEntry;
  psalterW1: KpvPsalterWeekData;
}): PdfHourSection[] {
  const { advent44, sanc0101, psalterW1 } = params;
  const vigil = SPECIAL_TRANSITION_LITURGY.CHRISTMAS_VIGIL_EVENING_1;

  const ep2Hymn = advent44.hours.EVENING_PRAYER_2?.[1];
  const tv112 = sanc0101.hours.EVENING_PRAYER_1?.[2];
  const tv147 = sanc0101.hours.EVENING_PRAYER_1?.[3];
  const tcPl2 = psalterW1.days['0']?.hours.EVENING_PRAYER_1?.[4];
  const magnificat =
    advent44.hours.EVENING_PRAYER_2?.[8] ?? sanc0101.hours.EVENING_PRAYER_1?.[8];

  const sections: PdfHourSection[] = [cloneSection(STANDARD_GIAO_DAU_EP, 'xmas-ep1-giao-dau')];

  if (ep2Hymn) {
    sections.push(cloneSection(ep2Hymn, 'xmas-ep1-hymn'));
  }
  if (tv112) {
    sections.push(
      withAntiphon(
        tv112,
        'Vua hoà bình được thiên hạ tán dương, khắp hoàn cầu mong được chiêm ngưỡng Nhan Người.',
        'ĐC 1:',
        'Ca vịnh · Tv 112 (113)'
      )
    );
  }
  if (tv147) {
    sections.push(
      withAntiphon(
        tv147,
        'Chúa tống đạt lệnh truyền xuống đất, lời Chúa phán chạy đi rất nhanh.',
        'ĐC 2:',
        'Tv 147 (147B)'
      )
    );
  }
  if (tcPl2) {
    sections.push(
      withAntiphon(
        tcPl2,
        'Từ trước muôn thuở Ngôi Lời sinh bởi Đức Chúa Cha, nay vì thương cứu chuộc nhân loại, Người sinh làm con loài người.',
        'ĐC 3:',
        'Tc Pl 2,6-11'
      )
    );
  }

  sections.push(
    {
      id: 'xmas-ep1-reading',
      title: `Lời Chúa (${vigil.readingCitation})`,
      citation: vigil.readingCitation,
      blocks: [{ type: 'paragraph', text: vigil.readingText }],
    },
    {
      id: 'xmas-ep1-responsory',
      title: 'Xướng đáp',
      blocks: [
        {
          type: 'paragraph',
          text: 'XĐ Nội hôm nay anh em sẽ biết * Chúa từ trời ngự xuống dương gian. X Và sáng mai sẽ thấy vinh quang Người. *',
        },
        { type: 'doxology', text: 'Sáng danh...' },
      ],
    },
    {
      id: 'xmas-ep1-gospel-ant',
      title: 'Tc Tin Mừng',
      blocks: [
        {
          type: 'antiphon',
          role: 'ALL',
          label: 'ĐC:',
          text: vigil.magnificatAntiphon,
        },
      ],
    }
  );

  if (magnificat) {
    sections.push(cloneSection(magnificat, 'xmas-ep1-magnificat'));
  }

  sections.push(
    {
      id: 'xmas-ep1-intercessions',
      title: 'Lời cầu',
      blocks: [
        {
          type: 'paragraph',
          text: 'Đức Ki-tô đã rời bỏ địa vị ngang hàng cùng Thiên Chúa, để nhận lấy thân phận tôi đòi hèn hạ. Ta hãy cùng nhau cảm tạ Chúa và tha thiết kêu lên rằng: Lạy Chúa, xin đến cứu độ chúng con.',
        },
        {
          type: 'paragraph',
          text: 'Lạy Chúa, Chúa đã dùng mầu nhiệm Nhập Thể để mặc khải tình yêu vô biên của Chúa Cha, – xin cho Hội Thánh luôn trở nên dấu chỉ tình yêu ấy giữa trần gian.',
        },
        {
          type: 'paragraph',
          text: 'Lạy Chúa là Vua hoà bình, Chúa đến xua tan bóng tối hận thù chia rẽ, – xin ban ơn hoà giải và bình an đích thực cho toàn thể nhân loại.',
        },
        {
          type: 'paragraph',
          text: 'Lạy Chúa, Chúa đã sinh ra trong cảnh nghèo hèn nơi hang đá Bê-lem, – xin ủi an nâng đỡ những người nghèo khổ, bệnh tật và bị bỏ rơi.',
        },
        {
          type: 'paragraph',
          text: 'Lạy Chúa là Đấng đã đem lại sự sống vĩnh cửu cho trần gian, – xin đón nhận các anh chị em đã qua đời vào hưởng ánh sáng tôn nhan Chúa.',
        },
      ],
    },
    {
      id: 'xmas-ep1-collect',
      title: 'Lời nguyện',
      blocks: [{ type: 'paragraph', text: vigil.collect }],
    },
    cloneSection(KET_THUC_MAJOR_SECTION, 'xmas-ep1-ket-thuc')
  );

  return sections;
}

// ============================================================================
// 2. CHRISTMAS DAY (25/12) — MIDDAY CLEAN SPLIT & MORNING NORMALIZATION
// ============================================================================

export function buildChristmasDayHourSections(params: {
  advent44: KpvSeasonEntry;
  activeHour: LiturgicalHourType;
}): PdfHourSection[] | null {
  const { advent44, activeHour } = params;

  if (activeHour === 'MORNING_PRAYER') {
    const raw = advent44.hours.MORNING_PRAYER ?? [];
    if (raw.length === 0) return null;
    return normalizeKpvCaVinhMorningPsalms(raw);
  }

  if (
    activeHour === 'MIDDAY_TERCE' ||
    activeHour === 'MIDDAY_SEXT' ||
    activeHour === 'MIDDAY_NONE'
  ) {
    const raw = advent44.hours[activeHour] ?? [];
    if (raw.length < 4) return null;

    const psalms = raw.slice(1, 4); // Tv 18B, Tv 46, Tv 47
    const antiphon = getMiddaySeasonalAntiphon('CHRISTMAS_GENERAL', activeHour);
    const collect = advent44.hours.MIDDAY_SEXT?.[8];

    let readingSec: PdfHourSection | undefined;
    let respSec: PdfHourSection | undefined;
    if (activeHour === 'MIDDAY_TERCE') {
      readingSec = raw[4]; // Tt 2,11-12
      respSec = raw[5];
    } else if (activeHour === 'MIDDAY_SEXT') {
      readingSec = raw[6]; // 1Ga 4,9 (skip duplicate [4],[5]!)
      respSec = raw[7];
    } else {
      readingSec = raw[6]; // Cv 10,36 (skip duplicate [4],[5]!)
      respSec = raw[7];
    }

    const sections: PdfHourSection[] = [
      buildStandardMiddayHymnSection(activeHour),
      ...attachSingleMiddayAntiphon(psalms, antiphon),
    ];
    if (readingSec) sections.push(cloneSection(readingSec, `xmas-${activeHour}-reading`));
    if (respSec) sections.push(cloneSection(respSec, `xmas-${activeHour}-resp`));
    if (collect) {
      sections.push({
        ...cloneSection(collect, `xmas-${activeHour}-collect`),
        title: 'Lời nguyện',
      });
    }
    sections.push(cloneSection(KET_THUC_MIDDAY_SECTION, `xmas-${activeHour}-ket-thuc`));
    return sections;
  }

  return null;
}

// ============================================================================
// 3. HOLY FAMILY (FIRST VESPERS, MORNING, MIDDAY, SECOND VESPERS)
// ============================================================================

const HOLY_FAMILY_MIDDAY_READINGS: Record<
  MiddayHourType,
  { citation: string; reading: string; responsory: string }
> = {
  MIDDAY_TERCE: {
    citation: 'Cl 3,12-13',
    reading:
      'Anh em là những người được Thiên Chúa tuyển chọn, hiến thánh và yêu thương. Vì thế, anh em hãy có lòng thương cảm, nhân hậu, khiêm nhu, hiền hoà và nhẫn nại. Hãy chịu đựng và tha thứ cho nhau, nếu trong anh em người này có điều gì phải trách móc người kia. Chúa đã tha thứ cho anh em, thì anh em cũng vậy, anh em phải tha thứ cho nhau.',
    responsory:
      'X Phúc thay ai kính sợ Chúa Trời. Đ Ăn ở theo đường lối của Người.',
  },
  MIDDAY_SEXT: {
    citation: 'Cl 3,14-15',
    reading:
      'Trên hết mọi đức tính, anh em phải có lòng bác ái: đó là mối dây liên kết tuyệt hảo. Ước gì ơn bình an của Đức Ki-tô điều khiển tâm hồn anh em, vì trong một thân thể duy nhất, anh em đã được kêu gọi đến hưởng ơn bình an đó. Bởi vậy, anh em hãy hết dạ tri ân.',
    responsory:
      'X Hiền thê bạn trong cửa trong nhà. Đ Khác nào cây nho sai trái.',
  },
  MIDDAY_NONE: {
    citation: 'Cl 3,17',
    reading:
      'Anh em có làm gì, nói gì, thì hãy làm, hãy nói nhân danh Chúa Giê-su và nhờ Người mà cảm tạ Thiên Chúa Cha.',
    responsory:
      'X Con cái bạn quây quần bên bàn ăn. Đ Như những chồi ô-liu mơn mởn.',
  },
};

export function buildHolyFamilyFirstVespersSections(params: {
  advent45: KpvSeasonEntry;
  sanc0101: KpvSanctoraleEntry;
  sundayCycle: LiturgicalYearCycle;
}): PdfHourSection[] {
  const { advent45, sanc0101, sundayCycle } = params;
  const hymn = advent45.hours.MORNING_PRAYER?.[2]; // "Muôn lạy Chúa Giêsu, Lạy Thánh Mẫu nhân từ..."
  const tv112 = sanc0101.hours.EVENING_PRAYER_1?.[2];
  const tv147 = sanc0101.hours.EVENING_PRAYER_1?.[3];
  const tcEp1 = sanc0101.hours.EVENING_PRAYER_1?.[4];
  const magnificat = advent45.hours.EVENING_PRAYER_2?.[8] ?? sanc0101.hours.EVENING_PRAYER_1?.[8];
  const intercessions = advent45.hours.EVENING_PRAYER_2?.[9];
  const collect = advent45.hours.EVENING_PRAYER_2?.[10];
  const magAntiphon =
    getYearCycleGospelAntiphon({
      key: 'HOLY_FAMILY',
      sundayCycle,
      activeHour: 'EVENING_PRAYER_1',
    }) ??
    'Thiên sứ Chúa hiện ra với ông Giu-se trong giấc mơ và bảo: "Này ông, hãy dậy đem Hài Nhi và mẹ Người trốn sang Ai-cập, và cứ ở đó cho đến khi tôi báo lại."';

  const sections: PdfHourSection[] = [cloneSection(STANDARD_GIAO_DAU_EP, 'holy-family-ep1-giao-dau')];

  if (hymn) sections.push(cloneSection(hymn, 'holy-family-ep1-hymn'));
  if (tv112) {
    sections.push(
      withAntiphon(
        tv112,
        'Gia-cóp là thân phụ Giu-se, chồng của Ma-ri-a; bà là mẹ Đức Giê-su cũng gọi là Đấng Ki-tô.',
        'ĐC 1:',
        'Ca vịnh · Tv 112 (113)'
      )
    );
  }
  if (tv147) {
    sections.push(
      withAntiphon(
        tv147,
        'Này Giu-se, thuộc hoàng tộc Đa-vít, đừng ngại đón bà Ma-ri-a vợ ông về, vì người con bà cưu mang là do quyền năng Chúa Thánh Thần.',
        'ĐC 2:',
        'Tv 147 (147B)'
      )
    );
  }
  if (tcEp1) {
    sections.push(
      withAntiphon(
        tcEp1,
        'Các mục đồng hối hả tới Bê-lem, và gặp bà Ma-ri-a, ông Giu-se cùng với Hài Nhi đặt nằm trong máng cỏ.',
        'ĐC 3:',
        'Tc Ep 1,3-10'
      )
    );
  }

  sections.push(
    {
      id: 'holy-family-ep1-reading',
      title: 'Lời Chúa (2 Cr 8,9)',
      citation: '2 Cr 8,9',
      blocks: [
        {
          type: 'paragraph',
          text: 'Anh em biết Đức Giê-su Ki-tô, Chúa chúng ta, đã có lòng quảng đại như thế nào: Người vốn giàu sang phú quý, nhưng đã tự ý trở nên nghèo khó vì anh em, để lấy cái nghèo của mình mà làm cho anh em trở nên giàu có.',
        },
      ],
    },
    {
      id: 'holy-family-ep1-responsory',
      title: 'Xướng đáp',
      blocks: [
        {
          type: 'paragraph',
          text: 'XĐ Ngôi Lời đã làm người, * Ha-lê-lui-a, Ha-lê-lui-a. X Và ở giữa chúng ta. *',
        },
        { type: 'doxology', text: 'Sáng danh...' },
      ],
    },
    {
      id: 'holy-family-ep1-gospel-ant',
      title: 'Tc Tin Mừng',
      blocks: [
        {
          type: 'antiphon',
          role: 'ALL',
          label: `ĐC (Năm ${sundayCycle}):`,
          text: magAntiphon,
        },
      ],
    }
  );

  if (magnificat) sections.push(cloneSection(magnificat, 'holy-family-ep1-magnificat'));
  if (intercessions) sections.push(cloneSection(intercessions, 'holy-family-ep1-intercessions'));
  if (collect) sections.push(cloneSection(collect, 'holy-family-ep1-collect'));
  sections.push(cloneSection(KET_THUC_MAJOR_SECTION, 'holy-family-ep1-ket-thuc'));
  return sections;
}

export function buildHolyFamilyDaySections(params: {
  advent45: KpvSeasonEntry;
  psalterW1: KpvPsalterWeekData;
  activeHour: LiturgicalHourType;
  sundayCycle: LiturgicalYearCycle;
}): PdfHourSection[] | null {
  const { advent45, psalterW1, activeHour, sundayCycle } = params;

  if (activeHour === 'MORNING_PRAYER') {
    const slice = (advent45.hours.MORNING_PRAYER ?? []).slice(0, 13);
    if (slice.length === 0) return null;
    const normalized = normalizeKpvCaVinhMorningPsalms(slice);
    const ant = getYearCycleGospelAntiphon({
      key: 'HOLY_FAMILY',
      sundayCycle,
      activeHour: 'MORNING_PRAYER',
    });
    return normalized.map((s): PdfHourSection =>
      ant && /^tc\s+tin\s+mừng/i.test((s.title ?? '').trim())
        ? {
            ...s,
            title: 'Tc Tin Mừng',
            blocks: [
              {
                type: 'antiphon',
                role: 'ALL',
                label: `ĐC (Năm ${sundayCycle}):`,
                text: ant,
              },
            ],
          }
        : s
    );
  }

  if (activeHour === 'EVENING_PRAYER_2') {
    const slice = (advent45.hours.EVENING_PRAYER_2 ?? []).slice(0, 11);
    if (slice.length === 0) return null;
    const ant = getYearCycleGospelAntiphon({
      key: 'HOLY_FAMILY',
      sundayCycle,
      activeHour: 'EVENING_PRAYER_2',
    });
    const out: PdfHourSection[] = cloneSections(slice).map((s): PdfHourSection =>
      ant && /^tc\s+tin\s+mừng/i.test((s.title ?? '').trim())
        ? {
            ...s,
            title: 'Tc Tin Mừng',
            blocks: [
              {
                type: 'antiphon',
                role: 'ALL',
                label: `ĐC (Năm ${sundayCycle}):`,
                text: ant,
              },
            ],
          }
        : s
    );
    out.push(cloneSection(KET_THUC_MAJOR_SECTION, 'holy-family-ep2-ket-thuc'));
    return out;
  }

  if (
    activeHour === 'MIDDAY_TERCE' ||
    activeHour === 'MIDDAY_SEXT' ||
    activeHour === 'MIDDAY_NONE'
  ) {
    const tv117Sec = psalterW1.days['0']?.hours[activeHour]?.[1];
    const collect = advent45.hours.EVENING_PRAYER_2?.[10];
    const antiphon = getMiddaySeasonalAntiphon('CHRISTMAS_HOLY_FAMILY', activeHour);
    const proper = HOLY_FAMILY_MIDDAY_READINGS[activeHour];

    const sections: PdfHourSection[] = [buildStandardMiddayHymnSection(activeHour)];
    if (tv117Sec) {
      sections.push(...attachSingleMiddayAntiphon([tv117Sec], antiphon));
    }
    sections.push(
      {
        id: `holy-family-${activeHour}-reading`,
        title: `Lời Chúa (${proper.citation})`,
        citation: proper.citation,
        blocks: [{ type: 'paragraph', text: proper.reading }],
      },
      {
        id: `holy-family-${activeHour}-resp`,
        title: 'Xướng đáp',
        blocks: [{ type: 'paragraph', text: proper.responsory }],
      }
    );
    if (collect) {
      sections.push({
        ...cloneSection(collect, `holy-family-${activeHour}-collect`),
        title: 'Lời nguyện',
      });
    }
    sections.push(cloneSection(KET_THUC_MIDDAY_SECTION, `holy-family-${activeHour}-ket-thuc`));
    return sections;
  }

  return null;
}

// ============================================================================
// 4. CHRISTMAS OCTAVE (DEC 26 ST. STEPHEN, DEC 27 ST. JOHN, DEC 28 HOLY INNOCENTS,
//    DEC 29, DEC 30, DEC 31)
// ============================================================================

interface OctaveMiddayProper {
  citation: string;
  reading: string;
  responsory: string;
}

const OCTAVE_MIDDAY_PROPER_BY_DAY: Record<number, Record<MiddayHourType, OctaveMiddayProper>> = {
  26: {
    MIDDAY_TERCE: {
      citation: 'Cv 6,8',
      reading:
        'Ông Tê-pha-nô được đầy ân sủng và quyền năng, đã làm những điềm thiêng dấu lạ lớn lao trong dân.',
      responsory:
        'X Các vị công chính sẽ sống muôn đời. Đ Và phần thưởng của các ngài ở nơi Chúa.',
    },
    MIDDAY_SEXT: {
      citation: 'Cv 6,10',
      reading:
        'Họ không địch nổi sự khôn ngoan và Thần Khí thúc đẩy ông Tê-pha-nô khi ông nói.',
      responsory:
        'X Họ bị đau khổ trước mặt người đời. Đ Nhưng niềm hy vọng của họ tràn đầy bất tử.',
    },
    MIDDAY_NONE: {
      citation: 'Cv 7,55',
      reading:
        'Được đầy ơn Thánh Thần, ông Tê-pha-nô đăm đăm nhìn trời, thấy vinh quang Thiên Chúa, và thấy Đức Giê-su đứng bên hữu Thiên Chúa.',
      responsory:
        'X Cái chết của những người hiếu trung thật quý giá. Đ Trước tôn nhan Đức Chúa.',
    },
  },
  27: {
    MIDDAY_TERCE: {
      citation: '1 Ga 1,1-2',
      reading:
        'Điều vẫn có ngay từ lúc khởi đầu, điều chúng tôi đã nghe, điều chúng tôi đã thấy tận mắt, điều chúng tôi đã chiêm ngưỡng, và tay chúng tôi đã chạm đến, đó là Lời sự sống.',
      responsory:
        'X Đích thân Chúa đã mở miệng người. Đ Và đổ đầy thần trí khôn ngoan thông suốt.',
    },
    MIDDAY_SEXT: {
      citation: '1 Ga 1,3',
      reading:
        'Điều chúng tôi đã thấy và đã nghe, chúng tôi loan báo cho cả anh em nữa, để chính anh em cũng được hiệp thông với chúng tôi, mà chúng tôi thì hiệp thông với Chúa Cha và với Đức Giê-su Ki-tô, Con của Người.',
      responsory:
        'X Tiếng các ngài vang dội khắp hoàn cầu. Đ Thông điệp loan đi tới chân trời góc biển.',
    },
    MIDDAY_NONE: {
      citation: '1 Ga 1,5',
      reading:
        'Đây là tin mừng mà chúng tôi đã nghe Người loan báo và nay chúng tôi truyền lại cho anh em: Thiên Chúa là ánh sáng, nơi Người không có một chút bóng tối nào.',
      responsory:
        'X Hãy loan truyền giữa muôn dân vinh quang của Chúa. Đ Kể cho mọi nước hay những kỳ công của Người.',
    },
  },
  28: {
    MIDDAY_TERCE: {
      citation: 'Gr 31,15',
      reading:
        'Đức Chúa phán như sau: Tại Ra-ma, vẳng nghe tiếng khóc than rên rỉ, tiếng bà Ra-khen khóc thương con cái, không chịu để cho ai an ủi, vì chúng không còn nữa.',
      responsory:
        'X Họ là những người đầu mùa được chuộc về. Đ Dâng lên Thiên Chúa và Con Chiên.',
    },
    MIDDAY_SEXT: {
      citation: 'Kh 14,4b-5',
      reading:
        'Họ là những người đã được chuộc từ giữa loài người làm trái đầu mùa dâng lên Thiên Chúa và Con Chiên. Miệng họ không hề nói dối; họ là những người không tì vết.',
      responsory:
        'X Lạy Chúa, Ngài cho miệng con thơ trẻ nhỏ. Đ Cất tiếng ngợi khen uy danh Ngài.',
    },
    MIDDAY_NONE: {
      citation: 'Kh 6,9-10',
      reading:
        'Tôi thấy dưới bàn thờ, linh hồn những người đã bị giết vì lời Thiên Chúa và vì lời chứng họ đã giữ. Họ lớn tiếng kêu rằng: Lạy Chúa chí thánh và chân thật, cho đến bao giờ Ngài mới xét xử?',
      responsory:
        'X Các thánh Anh Hài theo Con Chiên. Đ Bất cứ nơi nào Con Chiên đi tới.',
    },
  },
  29: {
    MIDDAY_TERCE: {
      citation: 'Tt 2,11-12',
      reading:
        'Ân sủng của Thiên Chúa đã được biểu lộ, đem ơn cứu độ đến cho mọi người. Ân sủng đó dạy chúng ta phải từ bỏ lối sống vô luân và những đam mê trần tục, mà sống chừng mực, công chính và đạo đức ở thế gian này.',
      responsory:
        'X Chúa nhớ lại ân tình và tín nghĩa. Ha-lê-lui-a. Đ Người dành cho nhà Ít-ra-en. Ha-lê-lui-a.',
    },
    MIDDAY_SEXT: {
      citation: '1 Ga 4,9',
      reading:
        'Tình yêu của Thiên Chúa đối với chúng ta được biểu lộ như thế này: Thiên Chúa đã sai Con Một đến thế gian, để nhờ Con Một của Người mà chúng ta được sống.',
      responsory:
        'X Toàn cõi đất này đã xem thấy. Ha-lê-lui-a. Đ Ơn cứu độ của Thiên Chúa chúng ta. Ha-lê-lui-a.',
    },
    MIDDAY_NONE: {
      citation: 'Cv 10,36',
      reading:
        'Thiên Chúa đã gửi đến cho con cái nhà Ít-ra-en lời loan báo Tin Mừng bình an, nhờ Đức Giê-su Ki-tô là Chúa của mọi người.',
      responsory:
        'X Tín nghĩa ân tình nay hội ngộ. Ha-lê-lui-a. Đ Hoà bình công lý đã giao duyên. Ha-lê-lui-a.',
    },
  },
  30: {
    MIDDAY_TERCE: {
      citation: 'Đnl 4,7',
      reading:
        'Có dân tộc vĩ đại nào được thần minh ở gần, như Đức Chúa, Thiên Chúa chúng ta, ở gần chúng ta, mỗi khi chúng ta kêu cầu Người?',
      responsory:
        'X Chúa nhớ lại ân tình và tín nghĩa. Ha-lê-lui-a. Đ Người dành cho nhà Ít-ra-en. Ha-lê-lui-a.',
    },
    MIDDAY_SEXT: {
      citation: 'Is 12,5-6',
      reading:
        'Hãy đàn ca mừng Đức Chúa, vì Người đã làm bao điều cao cả, điều ấy phải được biết đến trên khắp cõi đất này. Hỡi dân cư Xi-on, hãy reo hò mừng rỡ, vì Đấng Thánh của Ít-ra-en thật vĩ đại giữa lòng ngươi.',
      responsory:
        'X Toàn cõi đất này đã xem thấy. Ha-lê-lui-a. Đ Ơn cứu độ của Thiên Chúa chúng ta. Ha-lê-lui-a.',
    },
    MIDDAY_NONE: {
      citation: 'Tb 14,6-7',
      reading:
        'Mọi dân tộc trên khắp cõi đất sẽ quay về và hết lòng kính sợ Thiên Chúa. Hết thảy sẽ từ bỏ các ngẫu tượng đã từng làm cho chúng lầm lạc, và sẽ chúc tụng Thiên Chúa vĩnh cửu trong sự công chính.',
      responsory:
        'X Tín nghĩa ân tình nay hội ngộ. Ha-lê-lui-a. Đ Hoà bình công lý đã giao duyên. Ha-lê-lui-a.',
    },
  },
  31: {
    MIDDAY_TERCE: {
      citation: 'Is 45,13',
      reading:
        'Chính Ta đã khơi dậy người ấy trong sự công chính, và mọi nẻo đường của người, Ta sẽ san cho phẳng. Chính người sẽ xây lại thành của Ta và trả tự do cho những kẻ bị lưu đày.',
      responsory:
        'X Chúa nhớ lại ân tình và tín nghĩa. Ha-lê-lui-a. Đ Người dành cho nhà Ít-ra-en. Ha-lê-lui-a.',
    },
    MIDDAY_SEXT: {
      citation: 'Is 48,20',
      reading:
        'Hãy cất tiếng reo hò mà loan báo, hãy truyền rao điều này đến tận cùng cõi đất. Hãy nói lên rằng: Đức Chúa đã cứu chuộc Gia-cóp, tôi tớ của Người!',
      responsory:
        'X Toàn cõi đất này đã xem thấy. Ha-lê-lui-a. Đ Ơn cứu độ của Thiên Chúa chúng ta. Ha-lê-lui-a.',
    },
    MIDDAY_NONE: {
      citation: 'Is 65,1',
      reading:
        'Ta đã sẵn sàng để cho những kẻ không hỏi tìm được gặp thấy Ta; Ta đã nói: "Này Ta đây, này Ta đây!" với một dân tộc chưa từng kêu cầu danh Ta.',
      responsory:
        'X Tín nghĩa ân tình nay hội ngộ. Ha-lê-lui-a. Đ Hoà bình công lý đã giao duyên. Ha-lê-lui-a.',
    },
  },
};

const OCTAVE_SLICE_MAP: Record<
  number,
  {
    oorRange: [number, number];
    mpRange: [number, number];
    ep2Range: [number, number];
    collectIdxInEp2: number;
  }
> = {
  26: { oorRange: [11, 17], mpRange: [13, 26], ep2Range: [17, 27], collectIdxInEp2: 16 },
  27: { oorRange: [27, 34], mpRange: [26, 39], ep2Range: [34, 44], collectIdxInEp2: 33 },
  28: { oorRange: [44, 50], mpRange: [39, 52], ep2Range: [50, 60], collectIdxInEp2: 49 },
  29: { oorRange: [60, 66], mpRange: [52, 65], ep2Range: [66, 76], collectIdxInEp2: 65 },
  30: { oorRange: [76, 82], mpRange: [65, 78], ep2Range: [82, 92], collectIdxInEp2: 81 },
  31: { oorRange: [92, 98], mpRange: [78, 91], ep2Range: [92, 98], collectIdxInEp2: 97 },
};

export function buildChristmasOctaveDaySections(params: {
  day: number; // 26..31
  advent45: KpvSeasonEntry;
  activeHour: LiturgicalHourType;
  todayPsalterMiddayPsalms?: PdfHourSection[];
}): PdfHourSection[] | null {
  const { day, advent45, activeHour, todayPsalterMiddayPsalms = [] } = params;
  const spec = OCTAVE_SLICE_MAP[day];
  if (!spec) return null;

  if (activeHour === 'OFFICE_OF_READINGS') {
    const slice = (advent45.hours.EVENING_PRAYER_2 ?? []).slice(spec.oorRange[0], spec.oorRange[1]);
    if (slice.length === 0) return null;
    return [cloneSection(STANDARD_GIAO_DAU_OOR, `octave-${day}-oor-giao-dau`), ...cloneSections(slice)];
  }

  if (activeHour === 'MORNING_PRAYER') {
    const slice = (advent45.hours.MORNING_PRAYER ?? []).slice(spec.mpRange[0], spec.mpRange[1]);
    if (slice.length === 0) return null;
    return normalizeKpvCaVinhMorningPsalms(slice);
  }

  if (activeHour === 'EVENING_PRAYER_2' && day !== 31) {
    const slice = (advent45.hours.EVENING_PRAYER_2 ?? []).slice(spec.ep2Range[0], spec.ep2Range[1]);
    if (slice.length === 0) return null;
    return [
      cloneSection(STANDARD_GIAO_DAU_EP, `octave-${day}-ep2-giao-dau`),
      ...cloneSections(slice),
      cloneSection(KET_THUC_MAJOR_SECTION, `octave-${day}-ep2-ket-thuc`),
    ];
  }

  if (
    activeHour === 'MIDDAY_TERCE' ||
    activeHour === 'MIDDAY_SEXT' ||
    activeHour === 'MIDDAY_NONE'
  ) {
    const middayProper = OCTAVE_MIDDAY_PROPER_BY_DAY[day]?.[activeHour];
    if (!middayProper) return null;
    const collect = advent45.hours.EVENING_PRAYER_2?.[spec.collectIdxInEp2];
    const antiphon = getMiddaySeasonalAntiphon('CHRISTMAS_GENERAL', activeHour);

    const sections: PdfHourSection[] = [
      buildStandardMiddayHymnSection(activeHour),
      ...attachSingleMiddayAntiphon(todayPsalterMiddayPsalms, antiphon),
      {
        id: `octave-${day}-${activeHour}-reading`,
        title: `Lời Chúa (${middayProper.citation})`,
        citation: middayProper.citation,
        blocks: [{ type: 'paragraph', text: middayProper.reading }],
      },
      {
        id: `octave-${day}-${activeHour}-resp`,
        title: 'Xướng đáp',
        blocks: [{ type: 'paragraph', text: middayProper.responsory }],
      },
    ];
    if (collect) {
      sections.push({
        ...cloneSection(collect, `octave-${day}-${activeHour}-collect`),
        title: 'Lời nguyện',
      });
    }
    sections.push(cloneSection(KET_THUC_MIDDAY_SECTION, `octave-${day}-${activeHour}-ket-thuc`));
    return sections;
  }

  return null;
}

// ============================================================================
// 5. MARY, MOTHER OF GOD (JAN 1 — 01/01)
// ============================================================================

const MARY_MOTHER_MIDDAY_PROPER: Record<
  MiddayHourType,
  { citation: string; readingIdx: number; responsory: string }
> = {
  MIDDAY_TERCE: {
    citation: 'Xp 3,14.15b',
    readingIdx: 6,
    responsory:
      'X Chúa nhớ lại ân tình và tín nghĩa. Ha-lê-lui-a. Đ Dành cho nhà Ít-ra-en. Ha-lê-lui-a.',
  },
  MIDDAY_SEXT: {
    citation: 'Dcr 9,9a',
    readingIdx: 8,
    responsory:
      'X Toàn cõi đất này đã xem thấy, Ha-lê-lui-a. Đ ơn cứu độ của Thiên Chúa chúng ta. Ha-lê-lui-a.',
  },
  MIDDAY_NONE: {
    citation: 'Br 5,3-4',
    readingIdx: 10,
    responsory:
      'X Tín nghĩa ân tình nay hội ngộ, Ha-lê-lui-a. Đ hoà bình công lý đã giao duyên. Ha-lê-lui-a.',
  },
};

export function buildMaryMotherOfGodHourSections(params: {
  sanc0101: KpvSanctoraleEntry;
  ducMariaCommon: KpvNamedHoursItem;
  activeHour: LiturgicalHourType;
}): PdfHourSection[] | null {
  const { sanc0101, ducMariaCommon, activeHour } = params;
  const collect =
    sanc0101.hours.EVENING_PRAYER_2?.[10] ?? sanc0101.hours.EVENING_PRAYER_1?.[10];

  if (activeHour === 'OFFICE_OF_READINGS') {
    const raw = sanc0101.hours.OFFICE_OF_READINGS ?? [];
    if (raw.length === 0) return null;
    const out = [
      cloneSection(STANDARD_GIAO_DAU_OOR, 'sanc-01-01-oor-giao-dau'),
      ...cloneSections(raw),
    ];
    if (collect && !out.some((s) => /^lời\s+nguyện/i.test((s.title ?? '').trim()))) {
      out.push({ ...cloneSection(collect, 'sanc-01-01-oor-collect'), title: 'Lời nguyện' });
    }
    return out;
  }

  if (activeHour === 'MORNING_PRAYER') {
    const raw = sanc0101.hours.MORNING_PRAYER ?? [];
    if (raw.length === 0) return null;
    return normalizeKpvCaVinhMorningPsalms(raw);
  }

  if (
    activeHour === 'MIDDAY_TERCE' ||
    activeHour === 'MIDDAY_SEXT' ||
    activeHour === 'MIDDAY_NONE'
  ) {
    const commonMidday = ducMariaCommon.hours[activeHour] ?? [];
    const gradualPsalms = commonMidday.slice(1, 4); // Tv 119-121 / 122-124 / 125-127
    const spec = MARY_MOTHER_MIDDAY_PROPER[activeHour];
    const readingSec = sanc0101.hours.MIDDAY_TERCE?.[spec.readingIdx];
    const antiphon = getMiddaySeasonalAntiphon('CHRISTMAS_GENERAL', activeHour);

    const sections: PdfHourSection[] = [
      buildStandardMiddayHymnSection(activeHour),
      ...attachSingleMiddayAntiphon(gradualPsalms, antiphon),
    ];
    if (readingSec) {
      sections.push({
        ...cloneSection(readingSec, `sanc-01-01-${activeHour}-reading`),
        title: `Lời Chúa (${spec.citation})`,
        citation: spec.citation,
      });
    }
    sections.push({
      id: `sanc-01-01-${activeHour}-resp`,
      title: 'Xướng đáp',
      blocks: [{ type: 'paragraph', text: spec.responsory }],
    });
    if (collect) {
      sections.push({
        ...cloneSection(collect, `sanc-01-01-${activeHour}-collect`),
        title: 'Lời nguyện',
      });
    }
    sections.push(cloneSection(KET_THUC_MIDDAY_SECTION, `sanc-01-01-${activeHour}-ket-thuc`));
    return sections;
  }

  return null;
}

// ============================================================================
// 6. EPIPHANY OF THE LORD (FIRST VESPERS 02/01 EVE + DAY 03/01 ALL HOURS)
// ============================================================================

const EPIPHANY_MIDDAY_PROPER: Record<
  MiddayHourType,
  { citation: string; reading: string; responsory: string }
> = {
  MIDDAY_TERCE: {
    citation: 'Kh 15,4',
    reading:
      'Lạy Chúa, ai mà chẳng kính sợ, ai mà chẳng tôn vinh danh Ngài? Vì chỉ có Ngài là Đấng Thánh! Muôn dân sẽ tiến về phủ phục trước tôn nhan, vì những quyết định công minh của Ngài đã được tỏ hiện.',
    responsory:
      'X Các vua Thác-si và hải đảo. Đ Sẽ tiến dâng lễ vật triều cống.',
  },
  MIDDAY_SEXT: {
    citation: 'Is 49,6',
    reading:
      'Cắt cử ngươi làm tôi tớ lo việc phục hồi các chi tộc nhà Gia-cóp và đưa những người Ít-ra-en sống sót trở về, Ta thấy còn là quá ít. Vậy Ta sẽ đặt ngươi làm ánh sáng muôn dân, để ngươi đem ơn cứu độ của Ta đến tận cùng trái đất.',
    responsory:
      'X Các vua Ả-rập và Xê-ba. Đ Sẽ đem cống phẩm tới tiến dâng.',
  },
  MIDDAY_NONE: {
    citation: 'Dcr 2,15',
    reading:
      'Trong ngày ấy, nhiều dân tộc sẽ gắn bó với Đức Chúa và sẽ trở nên dân của Ta; Ta sẽ ngự giữa ngươi, và ngươi sẽ nhận biết rằng Đức Chúa các đạo binh đã sai Ta đến với ngươi.',
    responsory:
      'X Mọi quân vương phủ phục trước bệ rồng. Đ Muôn dân nước thảy đều phụng sự.',
  },
};

export function buildEpiphanyFirstVespersSections(params: {
  advent46: KpvSeasonEntry;
}): PdfHourSection[] | null {
  const { advent46 } = params;
  const hymn = advent46.hours.EVENING_PRAYER_2?.[28]; // "Hê-rô-đê hỡi, này bạo chúa..."
  const psalmSet = extractTv134AndTc1Tm316(advent46);
  const responsory = advent46.hours.EVENING_PRAYER_2?.[32]; // "Ước gì mọi sắc tộc trần gian..."
  const magnificat = advent46.hours.EVENING_PRAYER_2?.[21];
  const intercessions = advent46.hours.EVENING_PRAYER_2?.[22];

  const sections: PdfHourSection[] = [cloneSection(STANDARD_GIAO_DAU_EP, 'epiphany-ep1-giao-dau')];

  if (hymn) sections.push(cloneSection(hymn, 'epiphany-ep1-hymn'));
  if (psalmSet) {
    sections.push(
      withAntiphon(
        psalmSet.tv134Part1,
        'Chúa cứu độ chúng ta sinh bởi Đức Chúa Cha trước muôn đời, nay xuất hiện để tỏ mình cho muôn dân thiên hạ.',
        'ĐC 1:',
        'Ca vịnh · Tv 134 (135), I'
      ),
      withAntiphon(
        psalmSet.tv134Part2,
        'Giê-ru-sa-lem hỡi, ánh sáng ngươi đã tới, vinh quang Chúa bừng lên rực rỡ chiếu soi ngươi; muôn dân ngoại nương ánh sáng ngươi mà tiến bước. Ha-lê-lui-a.',
        'ĐC 2:',
        'Tv 134 (135), II'
      ),
      withAntiphon(
        psalmSet.tc1Tm316,
        'Các hiền sĩ mở kho báu ra, dâng lên Chúa những lễ vật: vàng, nhũ hương và mộc dược. Ha-lê-lui-a.',
        'ĐC 3:',
        'Tc 1 Tm 3,16'
      )
    );
  }

  sections.push({
    id: 'epiphany-ep1-reading',
    title: 'Lời Chúa (2 Tm 1,9-10)',
    citation: '2 Tm 1,9-10',
    blocks: [
      {
        type: 'paragraph',
        text: 'Ân sủng Thiên Chúa đã ban cho chúng ta trong Đức Ki-tô Giê-su từ trước muôn đời, nay đã được biểu lộ nhờ sự xuất hiện của Đức Ki-tô Giê-su, Đấng cứu độ chúng ta. Người đã tiêu diệt thần chết, và đã dùng Tin Mừng mà làm sáng tỏ phúc trường sinh bất tử.',
      },
    ],
  });

  if (responsory) {
    sections.push(cloneSection(responsory, 'epiphany-ep1-responsory'));
  }

  sections.push({
    id: 'epiphany-ep1-gospel-ant',
    title: 'Tc Tin Mừng',
    blocks: [
      {
        type: 'antiphon',
        role: 'ALL',
        label: 'ĐC:',
        text: 'Các hiền sĩ trông thấy vì sao, liền bảo nhau rằng: Đây là điềm báo Vua Cả giáng sinh; ta hãy đến dâng Người lễ vật: vàng, nhũ hương và mộc dược. Ha-lê-lui-a.',
      },
    ],
  });

  if (magnificat) sections.push(cloneSection(magnificat, 'epiphany-ep1-magnificat'));
  if (intercessions) sections.push(cloneSection(intercessions, 'epiphany-ep1-intercessions'));

  sections.push(
    {
      id: 'epiphany-ep1-collect',
      title: 'Lời nguyện',
      blocks: [
        {
          type: 'paragraph',
          text: 'Lạy Chúa, xin cho ánh vinh quang của Chúa toả sáng rực rỡ trên chúng con, để tâm hồn chúng con bừng cháy lửa mến yêu, bước đi vững vàng qua bóng tối cuộc đời này mà tiến về quê hương ánh sáng vĩnh cửu. Chúng con cầu xin nhờ Đức Ki-tô, Chúa chúng con.',
        },
      ],
    },
    cloneSection(KET_THUC_MAJOR_SECTION, 'epiphany-ep1-ket-thuc')
  );

  return sections;
}

export function buildEpiphanyDaySections(params: {
  advent46: KpvSeasonEntry;
  psalterW1: KpvPsalterWeekData;
  psalterW3: KpvPsalterWeekData;
  activeHour: LiturgicalHourType;
}): PdfHourSection[] | null {
  const { advent46, psalterW1, psalterW3, activeHour } = params;
  const epiphanyCollect = advent46.hours.MORNING_PRAYER?.[23];

  if (activeHour === 'OFFICE_OF_READINGS') {
    const raw = (advent46.hours.OFFICE_OF_READINGS ?? []).slice(0, 5);
    if (raw.length < 5) return null;
    const out: PdfHourSection[] = [
      cloneSection(STANDARD_GIAO_DAU_OOR, 'epiphany-oor-giao-dau'),
      extractEpiphanyOorHymn(advent46),
      ...cloneSections(raw.slice(1, 5)),
    ];
    if (epiphanyCollect) {
      out.push({ ...cloneSection(epiphanyCollect, 'epiphany-oor-collect'), title: 'Lời nguyện' });
    }
    return out;
  }

  if (activeHour === 'MORNING_PRAYER') {
    const raw = (advent46.hours.MORNING_PRAYER ?? []).slice(12, 25);
    if (raw.length < 12) return null;
    const properHymn = advent46.hours.MORNING_PRAYER?.[27]; // "Hỡi các bạn, người đi tìm Chúa..."
    const properResp = advent46.hours.MORNING_PRAYER?.[32]; // "XĐ Mọi quân vương * phủ phục trước bệ rồng..."

    const replaced = cloneSections(raw);
    if (properHymn && replaced[2]) {
      replaced[2] = cloneSection(properHymn, 'epiphany-mp-hymn');
    }

    const normalized = normalizeKpvCaVinhMorningPsalms(replaced);
    if (properResp) {
      const readingIdx = normalized.findIndex((s) => /^lời\s+chúa/i.test((s.title ?? '').trim()));
      const hasResp = normalized.some((s) => /^xướng\s+đáp/i.test((s.title ?? '').trim()));
      if (readingIdx >= 0 && !hasResp) {
        normalized.splice(readingIdx + 1, 0, cloneSection(properResp, 'epiphany-mp-responsory'));
      }
    }
    return normalized;
  }

  if (
    activeHour === 'MIDDAY_TERCE' ||
    activeHour === 'MIDDAY_SEXT' ||
    activeHour === 'MIDDAY_NONE'
  ) {
    const tv46 = psalterW1.days['3']?.hours.MORNING_PRAYER?.[5];
    const tv85 = psalterW3.days['3']?.hours.MORNING_PRAYER?.[3];
    const tv97 = psalterW3.days['3']?.hours.MORNING_PRAYER?.[5];
    const psalms = [tv46, tv85, tv97].filter((s): s is PdfHourSection => Boolean(s));
    const antiphon = getMiddaySeasonalAntiphon('CHRISTMAS_EPIPHANY', activeHour);
    const proper = EPIPHANY_MIDDAY_PROPER[activeHour];

    const sections: PdfHourSection[] = [
      buildStandardMiddayHymnSection(activeHour),
      ...attachSingleMiddayAntiphon(psalms, antiphon),
      {
        id: `epiphany-${activeHour}-reading`,
        title: `Lời Chúa (${proper.citation})`,
        citation: proper.citation,
        blocks: [{ type: 'paragraph', text: proper.reading }],
      },
      {
        id: `epiphany-${activeHour}-resp`,
        title: 'Xướng đáp',
        blocks: [{ type: 'paragraph', text: proper.responsory }],
      },
    ];
    if (epiphanyCollect) {
      sections.push({
        ...cloneSection(epiphanyCollect, `epiphany-${activeHour}-collect`),
        title: 'Lời nguyện',
      });
    }
    sections.push(cloneSection(KET_THUC_MIDDAY_SECTION, `epiphany-${activeHour}-ket-thuc`));
    return sections;
  }

  if (activeHour === 'EVENING_PRAYER_2') {
    const raw = (advent46.hours.EVENING_PRAYER_2 ?? []).slice(14, 25);
    if (raw.length < 10) return null;
    const properHymn = advent46.hours.EVENING_PRAYER_2?.[28]; // "Hê-rô-đê hỡi, này bạo chúa..."
    const properResp = advent46.hours.EVENING_PRAYER_2?.[32]; // "XĐ Ước gì mọi sắc tộc trần gian..."

    const out = cloneSections(raw);
    if (properHymn && out[1]) {
      out[1] = cloneSection(properHymn, 'epiphany-ep2-hymn');
    }

    // Fix malformed [23] ("Kinh Lạy Cha" with "i nguyện Lạy Chúa...") -> clean Lời nguyện
    for (let i = 0; i < out.length; i++) {
      const s = out[i];
      if (/^kinh\s+lạy\s+cha$/i.test((s.title ?? '').trim())) {
        const rawTxt = (s.blocks?.[0]?.text ?? '').trim();
        const cleanedTxt = rawTxt.replace(/^i\s+nguyện\s+/i, '').trim();
        out[i] = {
          id: 'epiphany-ep2-collect',
          title: 'Lời nguyện',
          blocks: [
            {
              type: 'paragraph',
              text:
                cleanedTxt ||
                (epiphanyCollect?.blocks?.[0]?.text ??
                  'Lạy Chúa, hôm nay Chúa đã khiến ngôi sao chỉ đường mà mặc khải Con Một Chúa cho muôn dân được biết; xin đưa dẫn chúng con là những kẻ đã nhờ đức tin mà nhận biết Chúa, tới tận cõi trời cao để chiêm ngưỡng vinh quang rạng ngời của Chúa.'),
            },
          ],
        };
      }
      // Clean trailing "T2Kinh Sách" / "Ba hiền sĩ..." leak from Kết thúc
      if (/^kết\s+thúc/i.test((s.title ?? '').trim())) {
        out[i] = cloneSection(KET_THUC_MAJOR_SECTION, 'epiphany-ep2-ket-thuc');
      }
    }

    if (properResp) {
      const readingIdx = out.findIndex((s) => /^lời\s+chúa/i.test((s.title ?? '').trim()));
      const hasResp = out.some((s) => /^xướng\s+đáp/i.test((s.title ?? '').trim()));
      if (readingIdx >= 0 && !hasResp) {
        out.splice(readingIdx + 1, 0, cloneSection(properResp, 'epiphany-ep2-responsory'));
      }
    }
    return out;
  }

  return null;
}

// ============================================================================
// 7. WEEKDAYS BEFORE EPIPHANY (JAN 2–7) — MIDDAY PRAYER
// ============================================================================

const BEFORE_EPIPHANY_MIDDAY_PROPER: Record<
  MiddayHourType,
  { citation: string; reading: string; responsory: string }
> = {
  MIDDAY_TERCE: {
    citation: 'Is 11,1-3a',
    reading:
      'Từ gốc tổ Giê-sê, sẽ đâm ra một nhánh nhỏ, từ cội rễ ấy, sẽ mọc lên một mầm non. Trên người này, Thần Trí Chúa sẽ ngự lại: Thần Trí khôn ngoan và minh mẫn, Thần Trí mưu lược và hùng dũng, Thần Trí hiểu biết và tôn sùng. Thần Trí sẽ làm cho Người đầy lòng kính sợ Chúa.',
    responsory:
      'X Chúa nhớ lại ân tình và tín nghĩa. Ha-lê-lui-a. Đ Người dành cho nhà Ít-ra-en. Ha-lê-lui-a.',
  },
  MIDDAY_SEXT: {
    citation: 'Is 42,1',
    reading:
      'Đây là người Tôi Trung Ta nâng đỡ; đây là người Ta tuyển chọn, Ta hết lòng quý mến. Ta cho Thần Trí Ta ngự trên Người. Người sẽ làm sáng tỏ công lý trước muôn dân.',
    responsory:
      'X Toàn cõi đất này đã xem thấy. Ha-lê-lui-a. Đ Ơn cứu độ của Thiên Chúa chúng ta. Ha-lê-lui-a.',
  },
  MIDDAY_NONE: {
    citation: 'Is 49,6',
    reading:
      'Chúa đã phán với Tôi Trung Người rằng: Cắt cử ngươi làm tôi tớ lo việc phục hồi các chi tộc nhà Gia-cóp và đưa những người Ít-ra-en sống sót trở về, Ta thấy còn là quá ít. Vậy Ta sẽ đặt ngươi làm ánh sáng muôn dân, để ngươi đem ơn cứu độ của Ta đến tận cùng trái đất.',
    responsory:
      'X Tín nghĩa ân tình nay hội ngộ. Ha-lê-lui-a. Đ Hoà bình công lý đã giao duyên. Ha-lê-lui-a.',
  },
};

export function buildBeforeEpiphanyMiddaySections(params: {
  day: number;
  advent45: KpvSeasonEntry;
  activeHour: MiddayHourType;
  todayPsalterMiddayPsalms: PdfHourSection[];
}): PdfHourSection[] {
  const { day, advent45, activeHour, todayPsalterMiddayPsalms } = params;
  const proper = BEFORE_EPIPHANY_MIDDAY_PROPER[activeHour];
  const antiphon = getMiddaySeasonalAntiphon('CHRISTMAS_GENERAL', activeHour);

  // Extract the matching Jan 2..6 seasonal Collect from advent-45 MP (indices 115, 128, 141, 153, 166)
  const collectIdxByDay: Record<number, number> = {
    2: 115,
    3: 128,
    4: 141,
    5: 153,
    6: 166,
  };
  const rawCollectBlock = advent45.hours.MORNING_PRAYER?.[collectIdxByDay[day] ?? 115]?.blocks?.[0]?.text ?? '';
  const cleanedCollect = rawCollectBlock
    .replace(/^Lời\s+nguyện\s+thay\s+đổi\s+mỗi\s+ngày\.\s*/i, '')
    .replace(/^Ngày\s+\d+\s*/i, '')
    .trim();

  const sections: PdfHourSection[] = [
    buildStandardMiddayHymnSection(activeHour),
    ...attachSingleMiddayAntiphon(todayPsalterMiddayPsalms, antiphon),
    {
      id: `before-epiphany-${day}-${activeHour}-reading`,
      title: `Lời Chúa (${proper.citation})`,
      citation: proper.citation,
      blocks: [{ type: 'paragraph', text: proper.reading }],
    },
    {
      id: `before-epiphany-${day}-${activeHour}-resp`,
      title: 'Xướng đáp',
      blocks: [{ type: 'paragraph', text: proper.responsory }],
    },
    {
      id: `before-epiphany-${day}-${activeHour}-collect`,
      title: 'Lời nguyện',
      blocks: [
        {
          type: 'paragraph',
          text:
            cleanedCollect ||
            'Lạy Chúa, xin trợ lực dân Chúa, hầu giữ vững niềm tin không hề lay chuyển. Chúng con tuyên xưng rằng: Đức Giê-su, cũng là Đấng đồng hàng vinh quang với Chúa, đã thực sự mặc lấy xác phàm trong lòng Đức Trinh Mẫu Ma-ri-a. Xin cứu chúng con khỏi những điều ác hại đời này, và đưa vào hưởng niềm vui bất tận đời sau. Chúng con cầu xin nhờ Đức Ki-tô, Chúa chúng con.',
        },
      ],
    },
    cloneSection(KET_THUC_MIDDAY_SECTION, `before-epiphany-${day}-${activeHour}-ket-thuc`),
  ];

  return sections;
}

