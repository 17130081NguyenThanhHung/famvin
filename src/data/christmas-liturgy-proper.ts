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

const CANONICAL_VINH_DANH_VI =
  'Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa, tự muôn đời và chính hiện nay luôn mãi đến thiên thu vạn đại. A-men.';

const STANDARD_GIAO_DAU_EP: PdfHourSection = {
  id: 'christmas-ep-giao-dau',
  title: 'Giáo đầu',
  blocks: [
    {
      type: 'response',
      leader: 'Lạy Chúa Trời, xin tới giúp con.',
      people: 'Muôn lạy Chúa, xin mau phù trợ.',
    },
    {
      type: 'doxology',
      text: `${CANONICAL_VINH_DANH_VI} Ha-lê-lui-a.`,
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
      text: `${CANONICAL_VINH_DANH_VI} Ha-lê-lui-a.`,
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
 * Returns the 7-stanza Epiphany & After-Epiphany OOR hymn ("Ba hiền sĩ thoạt nhìn Con Trẻ...")
 * with clean 4-line poetic stanzas and standardized CGKPV spelling ("một dược", "rỡ ràng").
 */
function extractEpiphanyOorHymn(_advent46: KpvSeasonEntry): PdfHourSection {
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
          'Vàng ròng một dược nhũ hương kính chầu.',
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
          'Liệm thân một dược dọn đường mai sau.',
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
          'Đã dủ thương tỏ hiện rỡ ràng,',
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
        { type: 'doxology', text: CANONICAL_VINH_DANH_VI },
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
  const hymn = advent45.hours.EVENING_PRAYER_2?.[1] ?? advent45.hours.MORNING_PRAYER?.[2]; // "Ôi ánh hào quang cõi thiên đàng..."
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
        { type: 'doxology', text: CANONICAL_VINH_DANH_VI },
      ],
    },
    {
      id: 'holy-family-ep1-gospel-ant',
      title: 'Tc Tin Mừng',
      blocks: [
        {
          type: 'antiphon',
          role: 'ALL',
          label: 'ĐC:',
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
                label: 'ĐC:',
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
                label: 'ĐC:',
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
      citation: 'x. Ac 1,16',
      reading:
        'Tôi khóc ròng khóc rã, cặp mắt tôi suối lệ tuôn trào. Con cái tôi phải mồ côi cô độc, bởi chưng thù địch quá hung tàn.',
      responsory:
        'X: Chúa đã mặc cho các ngài áo choàng rực rỡ, Đ: và đội cho các ngài triều thiên vinh quang.',
    },
    MIDDAY_SEXT: {
      citation: 'Ac 2,11',
      reading:
        'Suối lệ tuôn trào đến mòn đôi mắt, ruột gan tôi đòi đoạn, tâm can tôi rối bời ; vì con gái dân tôi rã rời tan nát, còn lũ sơ sinh và bầy trẻ dại gục ngã khắp quảng trường.',
      responsory:
        'X: Người công chính được sống mãi muôn đời, Đ: vì Thiên Chúa là phần thưởng của họ.',
    },
    MIDDAY_NONE: {
      citation: 'Gr 31,16a.17a',
      reading:
        'Đức Chúa phán thế này : Thôi đừng than khóc nữa, hãy lau khô dòng lệ trên đôi mắt, vì công lao của ngươi sẽ được đền bù, tương lai ngươi sẽ tràn trề hy vọng.',
      responsory:
        'X: Kẻ hiếu trung hãy vui mừng rạng rỡ, Đ: nào phủ phục mà cất tiếng reo hò.',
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
      'X Chúa nhớ lại ân tình và tín nghĩa. Ha-lê-lui-a. Đ Người dành cho nhà Ít-ra-en. Ha-lê-lui-a.',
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
        'Các hiền sĩ mở kho báu ra, dâng lên Chúa những lễ vật: vàng, nhũ hương và một dược. Ha-lê-lui-a.',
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
        text: 'Các hiền sĩ trông thấy vì sao, liền bảo nhau rằng: Đây là điềm báo Vua Cả giáng sinh; ta hãy đến dâng Người lễ vật: vàng, nhũ hương và một dược. Ha-lê-lui-a.',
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
    citation: '1 Tm 1,15',
    reading:
      'Đây là lời đáng tin cậy và đáng mọi người đón nhận : Đức Ki-tô Giê-su đã đến thế gian để cứu những người tội lỗi.',
    responsory:
      'X Chúa nhớ lại ân tình và tín nghĩa, Ha-lê-lui-a. Đ Người dành cho nhà Ít-ra-en. Ha-lê-lui-a.',
  },
  MIDDAY_SEXT: {
    citation: 'Kh 21,23-24',
    reading:
      'Thành thánh chẳng cần mặt trời mặt trăng chiếu sáng, vì đã có vinh quang Thiên Chúa toả rạng, và Con Chiên là ngọn đèn chiếu soi. Các dân ngoại sẽ tiến bước theo ánh sáng của thành, và vua chúa trần gian đem kho tàng vinh quang tới đó.',
    responsory:
      'X Toàn cõi đất này đã xem thấy, Ha-lê-lui-a. Đ ơn cứu độ của Thiên Chúa chúng ta. Ha-lê-lui-a.',
  },
  MIDDAY_NONE: {
    citation: '1 Ga 1,5',
    reading:
      'Đây là lời loan báo của Đức Giê-su Ki-tô mà chúng tôi đã nghe, và nay chúng tôi loan báo cho anh em : Thiên Chúa là ánh sáng ; nơi Người không có một chút bóng tối nào.',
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

// ============================================================================
// 8. WEEKDAYS AFTER EPIPHANY (MON–SAT) & BAPTISM OF THE LORD (OOR)
// ============================================================================

const AFTER_EPIPHANY_MIDDAY_RESPONSORIES: Record<MiddayHourType, string> = {
  MIDDAY_TERCE: 'X Người đã xuất hiện trên mặt đất Đ và sống giữa loài người.',
  MIDDAY_SEXT:
    'X Này muôn dân sẽ được chiêm ngưỡng Đấng Công Chính của ngươi. Đ Mọi đế vương sẽ được ngắm nhìn Đấng vinh quang hiển hách.',
  MIDDAY_NONE:
    'X Nào chúc tụng Chúa Trời chúng ta, muôn dân hỡi, Đ trổi vang lên lời tán dương Người.',
};

const AFTER_EPIPHANY_MIDDAY_READINGS_BY_DOW: Record<
  number,
  Record<MiddayHourType, { citation: string; reading: string }>
> = {
  // Thứ Hai sau lễ Hiển Linh (Mon)
  1: {
    MIDDAY_TERCE: {
      citation: 'Đnl 4,7',
      reading:
        'Có dân tộc vĩ đại nào được thần minh ở gần, như Đức Chúa, Chúa chúng ta, ở gần chúng ta mỗi khi chúng ta kêu cầu Người ?',
    },
    MIDDAY_SEXT: {
      citation: 'Is 12,5-6',
      reading:
        'Đàn ca lên mừng Chúa, vì Chúa đã thực hiện bao kỳ công : điều đó, phải cho cả địa cầu được biết. Dân Xi-on, hãy mừng rỡ reo hò, vì giữa ngươi, Đức Thánh của Ít-ra-en quả thật là vĩ đại !',
    },
    MIDDAY_NONE: {
      citation: 'x. Tb 14,6-7',
      reading:
        'Mọi dân tộc trên toàn trái đất sẽ trở về với Thiên Chúa chân thật, và sẽ kính sợ Người. Chúng sẽ từ bỏ các ngẫu tượng của chúng. Với tấm lòng chính trực, chúng sẽ chúc tụng Thiên Chúa hằng hữu. Những người con cái Ít-ra-en được cứu thoát trong những ngày ấy và tưởng nhớ Thiên Chúa trong sự thật đều sẽ tập hợp tiến về Giê-ru-sa-lem. Những ai thành tâm yêu mến Thiên Chúa sẽ vui mừng hoan hỷ.',
    },
  },
  // Thứ Ba sau lễ Hiển Linh (Tue)
  2: {
    MIDDAY_TERCE: {
      citation: 'Is 45,13',
      reading:
        'Ta là Đấng Công Chính, Ta đã cho tôi trung của Ta xuất hiện, Ta sẽ uốn cho thẳng mọi đường nẻo Người đi. Thành trì của Ta, Người sẽ xây dựng lại, dân Ta bị lưu đày, Người sẽ phóng thích mà không đòi quà cáp hay tiền chuộc – Đức Chúa các đạo binh phán như thế.',
    },
    MIDDAY_SEXT: {
      citation: 'Is 48,20',
      reading:
        'Hãy cất tiếng reo hò, loan tin này cho mọi người nghe, đồn ra đến tận cùng cõi đất ! Hãy nói : Đức Chúa đã chuộc Gia-cóp tôi tớ Người.',
    },
    MIDDAY_NONE: {
      citation: 'Is 65,1',
      reading:
        'Những kẻ không hỏi Ta thì Ta đã cho gặp ; những kẻ không tìm Ta, Ta đã xuất hiện cho chúng thấy. Với chư dân chẳng kêu cầu danh Ta, Ta đã phán : “Ta đây, Ta đây này !”',
    },
  },
  // Thứ Tư sau lễ Hiển Linh (Wed)
  3: {
    MIDDAY_TERCE: {
      citation: '1 Tm 1,15',
      reading:
        'Đây là lời đáng tin cậy và đáng mọi người đón nhận : Đức Ki-tô Giê-su đã đến thế gian để cứu những người tội lỗi.',
    },
    MIDDAY_SEXT: {
      citation: 'Kh 21,23-24',
      reading:
        'Thành thánh chẳng cần mặt trời mặt trăng chiếu sáng, vì đã có vinh quang Thiên Chúa toả rạng, và Con Chiên là ngọn đèn chiếu soi. Các dân ngoại sẽ tiến bước theo ánh sáng của thành, và vua chúa trần gian đem kho tàng vinh quang tới đó.',
    },
    MIDDAY_NONE: {
      citation: '1 Ga 1,5',
      reading:
        'Đây là lời loan báo của Đức Giê-su Ki-tô mà chúng tôi đã nghe, và nay chúng tôi loan báo cho anh em : Thiên Chúa là ánh sáng ; nơi Người không có một chút bóng tối nào.',
    },
  },
  // Thứ Năm sau lễ Hiển Linh (Thu)
  4: {
    MIDDAY_TERCE: {
      citation: 'Is 2,3-4',
      reading:
        'Từ Xi-on, thánh luật ban xuống, từ Giê-ru-sa-lem, lời Đức Chúa phán truyền. Người sẽ đứng làm trọng tài giữa các quốc gia và phân xử cho muôn dân tộc. Họ sẽ đúc gươm đao thành cuốc thành cày, rèn giáo mác nên liềm nên hái. Dân này nước nọ sẽ không còn vung kiếm đánh nhau, và thiên hạ thôi học nghề chinh chiến.',
    },
    MIDDAY_SEXT: {
      citation: 'Is 9,1',
      reading:
        'Đoàn dân đang lần bước giữa tối tăm đã thấy một ánh sáng huy hoàng ; đám người sống trong vùng bóng tối, nay được ánh sáng bừng lên chiếu rọi.',
    },
    MIDDAY_NONE: {
      citation: 'Is 60,4-5',
      reading:
        'Con trai ngươi từ phương xa kéo đến, con gái ngươi được ẵm bên hông. Bấy giờ nhìn thấy thế, ngươi sẽ rạng rỡ tươi cười, lòng rộn ràng và tràn trề hoan hỷ, vì nguồn giàu sang của đại dương sẽ đổ về ngươi, của cải muôn dân sẽ tràn tới ngươi.',
    },
  },
  // Thứ Sáu sau lễ Hiển Linh (Fri)
  5: {
    MIDDAY_TERCE: {
      citation: 'Gr 31,7-8',
      reading:
        'Hãy reo hò mừng Gia-cóp, hãy vui sướng tung hô dân tộc đứng đầu chư dân ; hãy công bố, ngợi khen và nói rằng : “Lạy Đức Chúa, xin cứu độ dân Ngài là số người Ít-ra-en còn sót lại.” Này Ta dẫn chúng từ phương Bắc trở về, quy tụ chúng từ tận cùng cõi đất.',
    },
    MIDDAY_SEXT: {
      citation: 'Gr 31,11-12',
      reading:
        'Đức Chúa đã giải thoát Gia-cóp, đã chuộc nó khỏi tay kẻ mạnh hơn nó. Chúng sẽ kéo về, reo hò trên đỉnh Xi-on, lũ lượt tiến về hưởng ân huệ Đức Chúa ban.',
    },
    MIDDAY_NONE: {
      citation: 'Dcr 8,7-8',
      reading:
        'Này Ta cứu thoát dân Ta khỏi miền đất phương Đông cũng như miền đất phương Tây. Ta sẽ đưa chúng về cư ngụ giữa Giê-ru-sa-lem. Chúng sẽ là dân của Ta, còn Ta, Ta sẽ là Thiên Chúa của chúng, trong chân lý và công chính.',
    },
  },
  // Thứ Bảy sau lễ Hiển Linh (Sat)
  6: {
    MIDDAY_TERCE: {
      citation: 'Ed 20,41-42a',
      reading:
        'Ta sẽ vui lòng đón nhận các ngươi như hương thơm dịu ngọt, khi Ta đưa các ngươi ra khỏi chư dân và quy tụ các ngươi từ những xứ sở các ngươi bị phân tán ; nhờ các ngươi, Ta sẽ biểu dương sự thánh thiện của Ta trước mặt muôn dân. Và các ngươi sẽ nhận biết chính Ta là Đức Chúa.',
    },
    MIDDAY_SEXT: {
      citation: 'Ed 34,11-12',
      reading:
        'Chính Ta sẽ đi tìm chiên của Ta và sẽ chăm sóc chúng. Như mục tử chăm sóc đàn chiên của mình vào ngày chiên bị tản mác, Ta cũng sẽ chăm sóc chiên của Ta như vậy ; Ta sẽ giải thoát chúng khỏi mọi nơi chúng đã bị phân tán vào ngày mây mù tăm tối.',
    },
    MIDDAY_NONE: {
      citation: 'Mk 2,12',
      reading:
        'Hỡi Gia-cóp, Ta nhất định sẽ quy tụ toàn thể nhà ngươi, sẽ tập hợp số người Ít-ra-en còn sót lại. Ta sẽ gom chúng về một mối như đàn chiên trong ràn, như bầy súc vật giữa đồng cỏ.',
    },
  },
};

const AFTER_EPIPHANY_MON_VESPERS_INTERCESSIONS: PdfHourSection = {
  id: 'after-epiphany-mon-ep2-intercessions',
  title: 'Lời cầu',
  blocks: [
    {
      type: 'paragraph',
      text: [
        'Chúa Ki-tô đã chiếu toả hào quang sáng chói, soi những ai ngồi trong bóng tối tử thần. Ta hãy dâng Người lời chúc tụng và cầu xin :',
        'Chúa xuất hiện như vầng ô chính ngọ, xin soi dẫn mọi người chúng con.',
        'Lạy Chúa Ki-tô, Chúa đã đến làm cho Giáo Hội được phát sinh, - xin cho Giáo Hội là nhiệm thể của Chúa được lớn mạnh trong tình bác ái yêu thương.',
        'Chính tay Chúa điều khiển trời đất muôn loài, - xin cho mọi dân nước nhìn nhận quyền Chúa lãnh đạo.',
        'Khi làm người dương thế, Chúa đã trở nên Vị Thượng Tế muôn đời, - xin cho những người phục vụ dân thánh đem hết khả năng cộng tác với Chúa trong công trình cứu độ.',
        'Khi ngự xuống trong lòng Đức Mẹ Ma-ri-a, Chúa đã kết hợp bản tính loài người với bản tính Thiên Chúa, - xin giáng phúc cho các trinh nữ đã dâng mình cho Chúa trọn đời.',
        'Khi kết hợp với bản tính loài người chúng con là những kẻ phải chết, Chúa đã tiêu diệt tử thần, - xin cho những người đã chết được hưởng phúc trường sinh.',
      ].join('\n'),
    },
  ],
};

function cleanAfterEpiphanyCollectText(raw: string): string {
  return raw
    .replace(/^Lời\s+nguyện\s+thay\s+đổi\s+mỗi\s+ngày\.?\s*/i, '')
    .replace(/^Lời\s+nguyện\.?\s*/i, '')
    .replace(/\s*T[2-7]\s*Kinh\s+Sách\s*$/i, '')
    .trim();
}

function getAfterEpiphanyCollectText(advent46: KpvSeasonEntry, dayOfWeek: number): string {
  const mp = advent46.hours.MORNING_PRAYER ?? [];
  const ep2 = advent46.hours.EVENING_PRAYER_2 ?? [];
  const rawByDow: Record<number, string> = {
    1: ep2[27]?.blocks?.[0]?.text || mp[36]?.blocks?.[0]?.text || '',
    2: mp[48]?.blocks?.[0]?.text || ep2[39]?.blocks?.[0]?.text || '',
    3: mp[58]?.blocks?.[0]?.text || ep2[53]?.blocks?.[0]?.text || '',
    4: ep2[75]?.blocks?.[0]?.text || mp[69]?.blocks?.[0]?.text || '',
    5: mp[80]?.blocks?.[0]?.text || ep2[79]?.blocks?.[0]?.text || '',
    6: mp[92]?.blocks?.[0]?.text || ep2[93]?.blocks?.[0]?.text || '',
  };
  return (
    cleanAfterEpiphanyCollectText(rawByDow[dayOfWeek] ?? rawByDow[1]) ||
    'Lạy Chúa, xin chiếu giãi ánh sáng huy hoàng của Chúa vào tâm hồn chúng con. Nhờ đó, chúng con sẽ đủ sức vượt qua cuộc đời tăm tối này, mà đạt tới quê trời vĩnh cửu. Chúng con cầu xin nhờ Đức Ki-tô, Chúa chúng con.'
  );
}

function normalizeAfterEpiphanyCollectSection(sec: PdfHourSection, id: string): PdfHourSection {
  const rawText = (sec.blocks?.[0]?.text ?? '').trim();
  const cleaned = cleanAfterEpiphanyCollectText(rawText);
  return {
    id,
    title: 'Lời nguyện',
    blocks: [{ type: 'paragraph', text: cleaned || rawText }],
  };
}

export function buildAfterEpiphanyDaySections(params: {
  advent46: KpvSeasonEntry;
  dayOfWeek: number;
  activeHour: LiturgicalHourType;
  todayPsalterMiddayPsalms?: PdfHourSection[];
}): PdfHourSection[] | null {
  const { advent46, dayOfWeek, activeHour, todayPsalterMiddayPsalms = [] } = params;
  if (dayOfWeek < 1 || dayOfWeek > 6) return null;

  const collectText = getAfterEpiphanyCollectText(advent46, dayOfWeek);
  const collectSection = (suffix: string): PdfHourSection => ({
    id: `after-epiphany-d${dayOfWeek}-${suffix}-collect`,
    title: 'Lời nguyện',
    blocks: [{ type: 'paragraph', text: collectText }],
  });

  // 1. Midday Hours (Giờ Ba, Giờ Sáu, Giờ Chín)
  if (
    activeHour === 'MIDDAY_TERCE' ||
    activeHour === 'MIDDAY_SEXT' ||
    activeHour === 'MIDDAY_NONE'
  ) {
    const readingSpec = (
      AFTER_EPIPHANY_MIDDAY_READINGS_BY_DOW[dayOfWeek] ??
      AFTER_EPIPHANY_MIDDAY_READINGS_BY_DOW[1]
    )[activeHour];
    const antiphon = getMiddaySeasonalAntiphon('CHRISTMAS_AFTER_EPIPHANY', activeHour);
    const responsory = AFTER_EPIPHANY_MIDDAY_RESPONSORIES[activeHour];

    return [
      buildStandardMiddayHymnSection(activeHour),
      ...attachSingleMiddayAntiphon(todayPsalterMiddayPsalms, antiphon),
      {
        id: `after-epiphany-d${dayOfWeek}-${activeHour}-reading`,
        title: `Lời Chúa (${readingSpec.citation})`,
        citation: readingSpec.citation,
        blocks: [{ type: 'paragraph', text: readingSpec.reading }],
      },
      {
        id: `after-epiphany-d${dayOfWeek}-${activeHour}-resp`,
        title: 'Xướng đáp',
        blocks: [{ type: 'paragraph', text: responsory }],
      },
      collectSection(activeHour),
      cloneSection(KET_THUC_MIDDAY_SECTION, `after-epiphany-d${dayOfWeek}-${activeHour}-ket-thuc`),
    ];
  }

  // 2. Office of Readings (Kinh Sách) — Epiphany OOR Hymn + Post-Epiphany Psalms & Responsory + Day Collect
  if (activeHour === 'OFFICE_OF_READINGS') {
    const ep2 = advent46.hours.EVENING_PRAYER_2 ?? [];
    const psalmIndicesByDow: Record<number, number[]> = {
      1: [25],
      2: [37],
      3: [50, 51],
      4: [65],
      5: [77],
      6: [91],
    };
    const psalmSections = (psalmIndicesByDow[dayOfWeek] ?? [])
      .map((idx) => ep2[idx])
      .filter((s): s is PdfHourSection => Boolean(s))
      .map((s, idx) => cloneSection(s, `after-epiphany-d${dayOfWeek}-oor-ps-${idx + 1}`));

    if (psalmSections.length === 0) return null;

    let responsoryText = '';
    if (dayOfWeek === 1) {
      responsoryText =
        'X Vào thời sau hết này, Thiên Chúa đã phán dạy chúng ta qua Thánh Tử.\nĐ Thiên Chúa đã nhờ Người mà dựng nên vũ trụ.';
    } else if (dayOfWeek === 2) {
      responsoryText =
        'X Tôi đã thấy Thần Khí tựa chim câu từ trời xuống và ngự trên Người.\nĐ Tôi đã thấy nên xin chứng thực : chính Người là Con Thiên Chúa.';
    } else {
      const respIdxByDow: Record<number, number> = { 3: 52, 4: 66, 5: 78, 6: 92 };
      const respSec = ep2[respIdxByDow[dayOfWeek]];
      responsoryText = (respSec?.blocks?.[0]?.text ?? '').trim();
    }

    const sections: PdfHourSection[] = [
      cloneSection(STANDARD_GIAO_DAU_OOR, `after-epiphany-d${dayOfWeek}-oor-giao-dau`),
      extractEpiphanyOorHymn(advent46),
      ...psalmSections,
    ];
    if (responsoryText) {
      sections.push({
        id: `after-epiphany-d${dayOfWeek}-oor-resp`,
        title: 'Xướng đáp',
        blocks: [{ type: 'paragraph', text: responsoryText }],
      });
    }
    sections.push(collectSection('oor'));
    return sections;
  }

  // 3. Morning Prayer (Kinh Sáng) — Mon..Sat (dow 1..6)
  if (activeHour === 'MORNING_PRAYER') {
    const mp = advent46.hours.MORNING_PRAYER ?? [];
    const sliceByDow: Record<number, [number, number]> = {
      1: [25, 37],
      2: [37, 49],
      3: [49, 59],
      4: [59, 70],
      5: [70, 81],
      6: [81, 93],
    };
    const range = sliceByDow[dayOfWeek];
    if (!range) return null;
    const rawSlice = cloneSections(mp.slice(range[0], range[1]));
    if (rawSlice.length === 0) return null;

    const out: PdfHourSection[] = [];
    for (let i = 0; i < rawSlice.length; i++) {
      const sec = rawSlice[i];
      const title = (sec.title ?? '').trim();

      // Mon (dow=1): strip stray "2- " day-number prefix from Benedictus antiphon
      if (dayOfWeek === 1 && /^tc\s+tin\s+mừng/i.test(title) && sec.blocks[0]?.lines?.[0]) {
        sec.blocks[0] = {
          ...sec.blocks[0],
          lines: [
            sec.blocks[0].lines[0].replace(/^2\s*[-–.]\s*/, ''),
            ...sec.blocks[0].lines.slice(1),
          ],
        };
      }

      // Wed (dow=3): MP[52] Tv 76 (77) embeds "Tc 1Sm 2,1-10" + ĐC 2 + stanzas — split cleanly into 2nd psalmody section
      if (dayOfWeek === 3 && /Tv\s*76/i.test(title)) {
        const splitIdx = sec.blocks.findIndex(
          (b) => b.type === 'paragraph' && /Tc\s*1\s*Sm\s*2,1-10/i.test((b.text ?? '').trim())
        );
        if (splitIdx !== -1) {
          out.push({
            ...sec,
            blocks: sec.blocks.slice(0, splitIdx),
          });
          let stanzaNo = 1;
          const tcBlocks = sec.blocks.slice(splitIdx + 1).map((b) => {
            if (b.type === 'verse') {
              const role = stanzaNo % 2 === 1 ? ('CHOIR_1' as const) : ('CHOIR_2' as const);
              return { ...b, role, stanza: stanzaNo++ };
            }
            return b;
          });
          out.push({
            id: 'after-epiphany-d3-mp-tc-1sm',
            title: 'Tc 1 Sm 2,1-10',
            citation: '1 Sm 2,1-10',
            blocks: tcBlocks,
          });
          continue;
        }
      }

      // Wed (dow=3): MP[57] Benedictus has stanza 12 = Lời cầu and stanza 11 tail = "Lời cầu thay đổi mỗi ngày."
      if (
        dayOfWeek === 3 &&
        /thánh\s+ca\s+tin\s+mừng.*chúc\s+tụng/i.test(title) &&
        sec.blocks.length >= 13
      ) {
        const lastBlock = sec.blocks[sec.blocks.length - 1];
        const prevBlock = sec.blocks[sec.blocks.length - 2];
        const lastLines = Array.isArray(lastBlock?.lines) ? lastBlock.lines : [];
        if (lastLines.some((ln) => /Ngôi Lời hằng hữu/i.test(ln))) {
          const cleanPrev =
            prevBlock && Array.isArray(prevBlock.lines)
              ? {
                  ...prevBlock,
                  lines: prevBlock.lines.filter(
                    (ln) => !/^Lời\s+cầu\s+thay\s+đổi\s+mỗi\s+ngày\.?$/i.test(ln.trim())
                  ),
                }
              : prevBlock;
          out.push({
            ...sec,
            blocks: [...sec.blocks.slice(0, sec.blocks.length - 2), cleanPrev],
          });
          out.push({
            id: 'after-epiphany-d3-mp-intercessions',
            title: 'Lời cầu',
            blocks: [
              {
                type: 'paragraph',
                text: lastLines.join(' ').replace(/\s+/g, ' ').trim(),
              },
            ],
          });
          continue;
        }
      }

      // Thu (dow=4): MP[68] ("Thánh ca Benedictus") actually contains Lời cầu, omitting Benedictus body
      if (dayOfWeek === 4 && /^thánh\s+ca\s+benedictus$/i.test(title)) {
        const cleanBenedictus = mp[34] ? cloneSection(mp[34], 'after-epiphany-d4-mp-benedictus') : null;
        if (cleanBenedictus) {
          out.push(cleanBenedictus);
        }
        const intercLines = sec.blocks
          .flatMap((b) => (Array.isArray(b.lines) ? b.lines : b.text ? [b.text] : []))
          .filter((ln) => !/^Lời\s+cầu\s+thay\s+đổi\s+mỗi\s+ngày\.?$/i.test(ln.trim()));
        if (intercLines.length > 0) {
          out.push({
            id: 'after-epiphany-d4-mp-intercessions',
            title: 'Lời cầu',
            blocks: [{ type: 'paragraph', text: intercLines.join(' ').replace(/\s+/g, ' ').trim() }],
          });
        }
        continue;
      }

      // Fri (dow=5): MP[75] (Tv 147) has stanza 6 = "Lời Chúa thay đổi mỗi ngày.(Is 45,22-24)..."
      if (dayOfWeek === 5 && /^tv\s+147/i.test(title) && sec.blocks.length >= 2) {
        const lastBlock = sec.blocks[sec.blocks.length - 1];
        const lastLines = Array.isArray(lastBlock?.lines) ? lastBlock.lines : [];
        if (lastLines.length > 0 && /^Lời\s+Chúa\s+thay\s+đổi/i.test(lastLines[0].trim())) {
          const citMatch = lastLines[0].match(/\(([^)]+)\)/);
          const citation = citMatch ? citMatch[1].trim() : 'Is 45,22-24';
          out.push({
            ...sec,
            blocks: sec.blocks.slice(0, sec.blocks.length - 1),
          });
          out.push({
            id: 'after-epiphany-d5-mp-reading',
            title: `Lời Chúa (${citation})`,
            citation,
            blocks: [
              {
                type: 'paragraph',
                text: lastLines.slice(1).join(' ').replace(/\s+/g, ' ').trim(),
              },
            ],
          });
          continue;
        }
      }

      // Clean "Kinh Lạy Cha" collect wrappers -> clean "Lời nguyện"
      if (
        /^kinh\s+lạy\s+cha$/i.test(title) ||
        /^lời\s+nguyện/i.test(title)
      ) {
        out.push(normalizeAfterEpiphanyCollectSection(sec, `after-epiphany-d${dayOfWeek}-mp-collect`));
        continue;
      }

      out.push(sec);
    }

    if (!out.some((s) => /^kết\s+thúc/i.test((s.title ?? '').trim()))) {
      out.push(cloneSection(KET_THUC_MAJOR_SECTION, `after-epiphany-d${dayOfWeek}-mp-ket-thuc`));
    }
    return out;
  }

  // 4. Evening Prayer II (Kinh Chiều) — Mon..Sat (dow 1..6)
  //    On Saturday after Epiphany (dow 6), Evening Prayer is First Vespers of Baptism of the Lord.
  if (activeHour === 'EVENING_PRAYER_2' && dayOfWeek >= 1 && dayOfWeek <= 6) {
    if (dayOfWeek === 6) {
      return buildBaptismOfLordFirstVespersSections({ advent46 });
    }
    const ep2 = advent46.hours.EVENING_PRAYER_2 ?? [];
    const sliceByDow: Record<number, [number, number]> = {
      1: [28, 36],
      2: [40, 49],
      3: [54, 64],
      4: [67, 76],
      5: [80, 90],
    };
    const range = sliceByDow[dayOfWeek];
    if (!range) return null;
    const rawSlice = cloneSections(ep2.slice(range[0], range[1]));
    if (rawSlice.length === 0) return null;

    const out: PdfHourSection[] = [
      cloneSection(STANDARD_GIAO_DAU_EP, `after-epiphany-d${dayOfWeek}-ep2-giao-dau`),
    ];
    for (const sec of rawSlice) {
      const title = (sec.title ?? '').trim();
      if (/^kinh\s+lạy\s+cha$/i.test(title) || /^lời\s+nguyện/i.test(title)) {
        // Mon (dow=1) EP2 is missing Lời cầu in raw PDF JSON — inject canonical verbatim intercessions right before Collect
        if (dayOfWeek === 1 && !out.some((s) => /^lời\s+cầu/i.test((s.title ?? '').trim()))) {
          out.push(cloneSection(AFTER_EPIPHANY_MON_VESPERS_INTERCESSIONS));
        }
        out.push(normalizeAfterEpiphanyCollectSection(sec, `after-epiphany-d${dayOfWeek}-ep2-collect`));
        continue;
      }
      out.push(sec);
    }

    if (!out.some((s) => /^kết\s+thúc/i.test((s.title ?? '').trim()))) {
      out.push(cloneSection(KET_THUC_MAJOR_SECTION, `after-epiphany-d${dayOfWeek}-ep2-ket-thuc`));
    }
    return out;
  }

  return null;
}

/**
 * Builds clean First Vespers of the Baptism of the Lord (`advent-46.hours.EVENING_PRAYER_1`),
 * splitting the embedded `Tc 1Tm 3,16` canticle out of `Tv 134, II` into its own dedicated
 * 3rd psalmody section and applying the Year A / B / C Gospel Canticle antiphon when supplied.
 */
export function buildBaptismOfLordFirstVespersSections(params: {
  advent46: KpvSeasonEntry;
  sundayCycle?: 'A' | 'B' | 'C';
}): PdfHourSection[] | null {
  const { advent46, sundayCycle } = params;
  const rawEp1 = advent46.hours.EVENING_PRAYER_1 ?? [];
  if (rawEp1.length < 4) return null;

  const out: PdfHourSection[] = [
    cloneSection(STANDARD_GIAO_DAU_EP, 'baptism-ep1-giao-dau'),
  ];

  const cycleAntiphon = sundayCycle
    ? getYearCycleGospelAntiphon({
        key: 'BAPTISM_OF_LORD',
        sundayCycle,
        activeHour: 'EVENING_PRAYER_1',
      })
    : null;

  for (let i = 0; i < rawEp1.length; i++) {
    const sec = cloneSection(rawEp1[i], `baptism-ep1-s${i + 1}`);
    const title = (sec.title ?? '').trim();

    if (/^Ca\s+vịnh\s*·\s*Tv\s*134\s*,\s*I\b/i.test(title)) {
      out.push({
        ...sec,
        id: 'baptism-ep1-tv134-1',
        title: 'Ca vịnh · Tv 134 (135), I',
        citation: 'Tv 134 (135), I',
      });
      continue;
    }

    if (/^Tv\s*134\s*(?:\(135\))?\s*,\s*II\b/i.test(title)) {
      const tcMarkerIdx = sec.blocks.findIndex(
        (b) => b.type === 'paragraph' && /^Tc\s*1\s*Tm\s*3,\s*16/i.test((b.text ?? '').trim())
      );
      if (tcMarkerIdx >= 0) {
        out.push({
          id: 'baptism-ep1-tv134-2',
          title: 'Tv 134 (135), II',
          citation: 'Tv 134 (135), II',
          blocks: sec.blocks.slice(0, tcMarkerIdx).map((b) => ({
            ...b,
            ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
          })),
        });
        let stanzaNo = 1;
        const tcBlocks = sec.blocks.slice(tcMarkerIdx + 1).map((b) => {
          if (b.type === 'verse') {
            const role = stanzaNo % 2 === 1 ? ('CHOIR_1' as const) : ('CHOIR_2' as const);
            return {
              ...b,
              role,
              stanza: stanzaNo++,
              ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
            };
          }
          return {
            ...b,
            ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
          };
        });
        out.push({
          id: 'baptism-ep1-tc-1tm-3-16',
          title: 'Tc 1 Tm 3,16',
          citation: '1 Tm 3,16',
          blocks: tcBlocks,
        });
        continue;
      }
      out.push({
        ...sec,
        id: 'baptism-ep1-tv134-2',
        title: 'Tv 134 (135), II',
        citation: 'Tv 134 (135), II',
      });
      continue;
    }

    if (/^Tc\s+Tin\s+Mừng$/i.test(title) && cycleAntiphon) {
      out.push({
        ...sec,
        id: 'baptism-ep1-gospel-ant',
        title: 'Tc Tin Mừng',
        blocks: [
          {
            type: 'antiphon',
            role: 'ALL',
            label: 'ĐC:',
            text: cycleAntiphon,
          },
        ],
      });
      continue;
    }

    out.push(sec);
  }

  if (!out.some((s) => /^kết\s+thúc/i.test((s.title ?? '').trim()))) {
    out.push(cloneSection(KET_THUC_MAJOR_SECTION, 'baptism-ep1-ket-thuc'));
  }

  return out;
}

export function buildBaptismOfLordDaySections(params: {
  advent46: KpvSeasonEntry;
  activeHour: LiturgicalHourType;
  sundayCycle?: 'A' | 'B' | 'C';
}): PdfHourSection[] | null {
  const { advent46, activeHour, sundayCycle } = params;
  if (activeHour === 'EVENING_PRAYER_1') {
    return buildBaptismOfLordFirstVespersSections({ advent46, sundayCycle });
  }
  if (activeHour !== 'OFFICE_OF_READINGS') return null;

  const oor = advent46.hours.OFFICE_OF_READINGS ?? [];
  if (oor.length < 10) return null;

  const epiphanyHymn = extractEpiphanyOorHymn(advent46);
  const baptismAltHymn = oor[5];
  const hymnWithAlt: PdfHourSection =
    baptismAltHymn && Array.isArray(baptismAltHymn.blocks) && baptismAltHymn.blocks.length > 0
      ? {
          ...epiphanyHymn,
          id: 'baptism-oor-hymn',
          alternativeBlocks: [
            {
              label: 'Thuở Gio-an thi hành sứ mệnh (Thánh thi Lễ Chịu Phép Rửa)',
              blocks: baptismAltHymn.blocks.map((b) => ({
                ...b,
                ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
              })),
            },
          ],
        }
      : { ...epiphanyHymn, id: 'baptism-oor-hymn' };

  const baptismCollect = advent46.hours.MORNING_PRAYER?.[105];
  const sections: PdfHourSection[] = [
    cloneSection(STANDARD_GIAO_DAU_OOR, 'baptism-oor-giao-dau'),
    hymnWithAlt,
    ...cloneSections(oor.slice(6, 10)),
  ];
  if (baptismCollect) {
    sections.push({
      ...cloneSection(baptismCollect, 'baptism-oor-collect'),
      title: 'Lời nguyện',
    });
  }
  return sections;
}


