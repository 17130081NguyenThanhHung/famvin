import type {
  HourSectionItem,
  LiturgicalHourType,
  LiturgicalSeasonCode,
  PsalmodyClosingMeta,
  StructuredLiturgyBlock,
} from '../types/liturgy';

export type MiddayHourType = 'MIDDAY_TERCE' | 'MIDDAY_SEXT' | 'MIDDAY_NONE';

export type MiddayAntiphonMode = 'SINGLE' | 'TRIPLE';

export interface MiddayAntiphonText {
  vi: string;
  en: string;
}

export interface MiddayPsalmodyRuleContext {
  activeHour: LiturgicalHourType;
  season: LiturgicalSeasonCode;
  seasonWeek?: number;
  /** 0 = Sunday .. 6 = Saturday */
  dayOfWeek?: number;
  celebrationSlug?: string;
  rankCode?: string;
  christmasSubPeriod?: string;
  lang?: string;
}

const SPECIAL_SEASONS: ReadonlySet<LiturgicalSeasonCode> = new Set<LiturgicalSeasonCode>([
  'ADVENT',
  'CHRISTMAS',
  'LENT',
  'TRIDUUM',
  'EASTER',
]);

const SOLEMNITY_OR_FEAST_RANK_RE =
  /^(?:SOLEMNITY|FEAST|TRIDUUM|ASH_WEDNESDAY|HOLY_WEEK|OCTAVE_EASTER|SUNDAY_ADVENT_LENT_EASTER)/i;

const PSALM_SECTION_TITLE_RE =
  /^(?:Ca\s+[Vv][iị]nh|T[Vv]\s*\d+|Thánh\s+[Vv]ịnh\s*\d+|Ps(?:alm|aume)?\s*\d+|Salmo\s*\d+)/i;

const STANDALONE_ANTIPHON_SECTION_RE = /^(?:Điệp\s+ca|Antiphon(?:e|a)?|Antífona|Antifona)\s*$/i;

const STANDALONE_ROMAN_NUMERAL_RE = /^(?:[IVX]{1,5})\.?$/;

const ANTIPHON_TEXT_PREFIX_RE =
  /^(?:(?:[IVX]{1,3}|[1-3])[.\-)]?\s*)?(?:Đ[Cc](?:\s*[1-3])?|Ant\.?(?:\s*[1-3])?)\s*[:.]?\s*/i;

const DOXOLOGY_TEXT_RE =
  /^(?:Vinh\s+danh\s+Chúa\s+Cha|Sáng\s+danh\s+Đức\s+Chúa\s+Cha|Glory\s+to\s+the\s+Father|Gloria\s+Patri|Gloire\s+au\s+Père)/i;

export function isMiddayHourType(hour: LiturgicalHourType | string): hour is MiddayHourType {
  return hour === 'MIDDAY_TERCE' || hour === 'MIDDAY_SEXT' || hour === 'MIDDAY_NONE';
}

export function isSolemnityOrFeastRank(rankCode?: string): boolean {
  if (!rankCode) return false;
  return SOLEMNITY_OR_FEAST_RANK_RE.test(rankCode.trim());
}

/**
 * Resolves the canonical Liturgy of the Hours Midday Psalmody antiphon mode (GILH §121, §123):
 * - 'SINGLE': Special Seasons (Advent, Christmas, Lent, Triduum, Easter) and Solemnities / Feasts.
 *             All 3 psalms are framed by ONE single antiphon (Opening ĐC: before Psalm 1 ->
 *             Psalm 1 + Doxology -> Psalm 2 + Doxology -> Psalm 3 + Doxology -> Repeated ĐC:).
 * - 'TRIPLE': Ordinary Time Weekdays, Sundays, and Memorials.
 *             Each of the 3 psalms has its own antiphon (ĐC 1 + Ps 1 + Dox + ĐC 1, etc.).
 */
export function resolveMiddayAntiphonMode(input: {
  season: LiturgicalSeasonCode;
  rankCode?: string;
}): MiddayAntiphonMode {
  if (SPECIAL_SEASONS.has(input.season)) {
    return 'SINGLE';
  }
  if (isSolemnityOrFeastRank(input.rankCode)) {
    return 'SINGLE';
  }
  return 'TRIPLE';
}

const SEASONAL_SINGLE_MIDDAY_ANTIPHONS = {
  ADVENT: {
    MIDDAY_TERCE: {
      vi: 'Như lời các ngôn sứ đã báo trước, Chúa Cứu Thế sẽ giáng sinh làm người từ lòng Đức Trinh Nữ Ma-ri-a.',
      en: 'As the prophets foretold, our Savior will be born of the Virgin Mary.',
    },
    MIDDAY_SEXT: {
      vi: 'Thiên Thần Gáp-ri-en nói cùng Đức Ma-ri-a rằng: Kính chào Bà, Bà đầy ân sủng, Thiên Chúa ở cùng Bà, Bà là người có phúc nhất trong giới phụ nữ.',
      en: 'The angel Gabriel spoke to Mary: Hail, full of grace, the Lord is with you; blessed are you among women.',
    },
    MIDDAY_NONE: {
      vi: 'Đức Ma-ri-a nói: Lời chào như vậy có nghĩa gì? Này hồn tôi bồi hồi xao xuyến, vì tôi sẽ sinh hạ Quân Vương mà vẫn nguyên trinh tiết rạng ngời.',
      en: 'Mary said: What sort of greeting is this? My soul is deeply troubled, for I shall bear the King yet remain a virgin.',
    },
  },
  CHRISTMAS_GENERAL: {
    MIDDAY_TERCE: {
      vi: 'Cha mẹ Hài Nhi rất đỗi ngạc nhiên vì những điều thiên hạ nói về Người.',
      en: 'The child’s father and mother marveled at what was said about him.',
    },
    MIDDAY_SEXT: {
      vi: 'Tất cả những điều ấy, Đức Ma-ri-a hằng ghi nhớ và suy niệm trong lòng.',
      en: 'Mary kept all these things, reflecting on them in her heart.',
    },
    MIDDAY_NONE: {
      vi: 'Chính mắt con được thấy ơn cứu độ Chúa đã dành sẵn cho muôn dân.',
      en: 'My own eyes have seen the salvation which you have prepared in the sight of all peoples.',
    },
  },
  CHRISTMAS_HOLY_FAMILY: {
    MIDDAY_TERCE: {
      vi: 'Cha mẹ Hài Nhi rất đỗi ngạc nhiên vì những điều thiên hạ nói về Người.',
      en: 'The child’s father and mother marveled at what was said about him.',
    },
    MIDDAY_SEXT: {
      vi: 'Tất cả những điều ấy, Đức Ma-ri-a hằng ghi nhớ và suy niệm trong lòng.',
      en: 'Mary kept all these things, reflecting on them in her heart.',
    },
    MIDDAY_NONE: {
      vi: 'Chính mắt con được thấy ơn cứu độ Chúa đã dành sẵn cho muôn dân.',
      en: 'My own eyes have seen the salvation which you have prepared in the sight of all peoples.',
    },
  },
  CHRISTMAS_EPIPHANY: {
    MIDDAY_TERCE: {
      vi: 'Mầu nhiệm được giấu kín từ bao đời, nay Thiên Chúa đã mặc khải cho các dân ngoại. Ha-lê-lui-a.',
      en: 'The mystery hidden from ages past has now been revealed by God to the nations, alleluia.',
    },
    MIDDAY_SEXT: {
      vi: 'Đức Ki-tô đã đến loan tin mừng hoà bình cho anh em là những kẻ ở xa, cũng như cho những kẻ ở gần. Ha-lê-lui-a.',
      en: 'Christ came to proclaim the good news of peace to you who were far off and to those who were near, alleluia.',
    },
    MIDDAY_NONE: {
      vi: 'Ta đã đặt ngươi làm ánh sáng muôn dân, để ngươi đem ơn cứu độ của Ta đến tận cùng cõi đất. Ha-lê-lui-a.',
      en: 'I have made you a light to the nations, that my salvation may reach to the ends of the earth, alleluia.',
    },
  },
  CHRISTMAS_AFTER_EPIPHANY: {
    MIDDAY_TERCE: {
      vi: 'Mầu nhiệm được giấu kín từ bao đời, qua bao thế hệ nay được mặc khải cho chúng ta.',
      en: 'The mystery hidden from ages and generations past has now been revealed to us.',
    },
    MIDDAY_SEXT: {
      vi: 'Đức Ki-tô đã đến loan tin mừng hoà bình cho anh em là những kẻ còn xa lạ với Chúa hay đã quen thuộc Người.',
      en: 'Christ came to proclaim the good news of peace to you who were far off and to those who were near.',
    },
    MIDDAY_NONE: {
      vi: 'Ta đã đặt ngươi làm ánh sáng muôn dân để ngươi mang ơn cứu độ của Ta đến tận cùng trái đất.',
      en: 'I have made you a light to the nations, that my salvation may reach to the ends of the earth.',
    },
  },
  CHRISTMAS_BAPTISM: {
    MIDDAY_TERCE: {
      vi: 'Ông Gio-an một mực can Đức Giê-su rằng: Chính tôi mới cần được Ngài làm phép rửa, thế mà Ngài lại đến với tôi.',
      en: 'John tried to prevent Jesus, saying: I need to be baptized by you, and yet you are coming to me.',
    },
    MIDDAY_SEXT: {
      vi: 'Chúa Giê-su trả lời ông Gio-an: "Bây giờ cứ thế đã, bởi vì đây là cách chúng ta phải chu toàn."',
      en: 'Jesus said to John in reply: Allow it now, for thus it is fitting for us to fulfill all righteousness.',
    },
    MIDDAY_NONE: {
      vi: 'Ông Gio-an đã làm chứng về Đức Giê-su rằng: Tôi đã thấy Thần Khí tựa chim bồ câu từ trời xuống và ngự trên Người.',
      en: 'John testified concerning Jesus: I saw the Spirit come down like a dove from heaven and remain upon him.',
    },
  },
  LENT_STANDARD: {
    MIDDAY_TERCE: {
      vi: 'Đây là thời ta phải sám hối, hầu chuộc mọi lỗi lầm và được ơn cứu độ.',
      en: 'The days of penance have come for the forgiveness of our sins and the salvation of our souls.',
    },
    MIDDAY_SEXT: {
      vi: 'Chúa đã phán: "Ta lấy mạng sống Ta mà thề: Ta đâu có muốn cho kẻ dữ phải diệt vong, nhưng là muốn nó bỏ đường tà để được sống."',
      en: 'As I live, says the Lord, I take no pleasure in the death of the wicked, but rather that he turn from his ways and live.',
    },
    MIDDAY_NONE: {
      vi: 'Nhờ quyền năng Thiên Chúa chúng ta hãy giữ đức công bình như khí giới cầm tay, và nhất mực kiên trì quảng đại để chứng tỏ mình là người phục vụ Thiên Chúa.',
      en: 'With the weapons of righteousness and the power of God, let us prove ourselves God’s servants in great patience.',
    },
  },
  HOLY_WEEK: {
    MIDDAY_TERCE: {
      vi: 'Trước ngày lễ Vượt Qua, Đức Giê-su biết giờ của Người đã tới, và Người vốn yêu thương những kẻ thuộc về mình còn đang ở thế gian, thì Người đã yêu thương họ đến cùng.',
      en: 'Before the feast of Passover, Jesus knew that his hour had come; having loved his own in the world, he loved them to the end.',
    },
    MIDDAY_SEXT: {
      vi: 'Tôi biết chiên của tôi và chiên tôi biết tôi, cũng như Chúa Cha biết tôi và tôi biết Người, nên tôi hy sinh cả tính mạng vì đoàn chiên.',
      en: 'I know my sheep and mine know me, just as the Father knows me and I know the Father; and I lay down my life for the sheep.',
    },
    MIDDAY_NONE: {
      vi: 'Đối với tôi, sống là Đức Ki-tô, và chết là một mối lợi. Tôi phải hãnh diện vì thập giá Đức Giê-su Ki-tô, Chúa của tôi.',
      en: 'For to me life is Christ, and death is gain; may I boast only in the cross of our Lord Jesus Christ.',
    },
  },
  GOOD_FRIDAY: {
    MIDDAY_TERCE: {
      vi: 'Chúa Giê-su chịu đóng đinh vào khoảng chín giờ sáng.',
      en: 'It was nine in the morning when they crucified him.',
    },
    MIDDAY_SEXT: {
      vi: 'Khoảng mười hai giờ trưa, khắp cả miền trời tối sầm lại, mãi đến ba giờ chiều.',
      en: 'At noon darkness came over the whole land until three in the afternoon.',
    },
    MIDDAY_NONE: {
      vi: 'Vào khoảng ba giờ chiều, Chúa Giê-su kêu lớn tiếng: Lạy Thiên Chúa, lạy Thiên Chúa của con, sao Ngài bỏ rơi con?',
      en: 'At three o’clock Jesus cried out in a loud voice: My God, my God, why have you forsaken me?',
    },
  },
  EASTER: {
    MIDDAY_TERCE: {
      vi: 'Đức Ki-tô đã sống lại từ cõi chết, từ nay Người không còn chết nữa. Ha-lê-lui-a.',
      en: 'Christ, raised from the dead, dies no more, alleluia.',
    },
    MIDDAY_SEXT: {
      vi: 'Đức Ki-tô đã bị trao nộp để đền tội chúng ta, và Người đã sống lại để chúng ta được nên công chính. Ha-lê-lui-a.',
      en: 'Christ was handed over for our transgressions and raised for our justification, alleluia.',
    },
    MIDDAY_NONE: {
      vi: 'Anh em đã được trỗi dậy cùng với Đức Ki-tô, nên hãy tìm kiếm những gì thuộc thượng giới. Ha-lê-lui-a.',
      en: 'Since you have been raised with Christ, seek the things that are above, alleluia.',
    },
  },
} as const;

export type SeasonalSingleMiddayAntiphonGroup = keyof typeof SEASONAL_SINGLE_MIDDAY_ANTIPHONS;

/**
 * Direct lookup for a Vietnamese canonical single Midday antiphon by seasonal group & hour.
 */
export function getMiddaySeasonalAntiphon(
  group: SeasonalSingleMiddayAntiphonGroup,
  activeHour: MiddayHourType,
  lang: 'vi' | 'en' = 'vi'
): string {
  return SEASONAL_SINGLE_MIDDAY_ANTIPHONS[group][activeHour][lang];
}

/**
 * Returns the canonical single Midday antiphon for Special Seasons (Advent, Christmas, Lent, Triduum, Easter).
 */
export function getSeasonalSingleMiddayAntiphon(input: {
  season: LiturgicalSeasonCode;
  seasonWeek?: number;
  dayOfWeek?: number;
  celebrationSlug?: string;
  rankCode?: string;
  christmasSubPeriod?: string;
  activeHour: MiddayHourType;
}): MiddayAntiphonText | null {
  const { season, seasonWeek, dayOfWeek, celebrationSlug, rankCode, christmasSubPeriod, activeHour } =
    input;
  const slug = (celebrationSlug ?? '').toLowerCase();

  if (season === 'ADVENT') {
    return SEASONAL_SINGLE_MIDDAY_ANTIPHONS.ADVENT[activeHour];
  }

  if (season === 'CHRISTMAS') {
    if (slug.includes('holy-family') || slug.includes('thanh-gia')) {
      return SEASONAL_SINGLE_MIDDAY_ANTIPHONS.CHRISTMAS_HOLY_FAMILY[activeHour];
    }
    if (slug.includes('baptism') || slug.includes('chiu-phep-rua')) {
      return SEASONAL_SINGLE_MIDDAY_ANTIPHONS.CHRISTMAS_BAPTISM[activeHour];
    }
    if (slug.includes('epiphany') || slug.includes('hien-linh')) {
      return SEASONAL_SINGLE_MIDDAY_ANTIPHONS.CHRISTMAS_EPIPHANY[activeHour];
    }
    if (christmasSubPeriod === 'AFTER_EPIPHANY') {
      return SEASONAL_SINGLE_MIDDAY_ANTIPHONS.CHRISTMAS_AFTER_EPIPHANY[activeHour];
    }
    return SEASONAL_SINGLE_MIDDAY_ANTIPHONS.CHRISTMAS_GENERAL[activeHour];
  }

  if (season === 'TRIDUUM') {
    if (dayOfWeek === 5 || slug.includes('good-friday') || slug.includes('thu-sau-tuan-thanh')) {
      return SEASONAL_SINGLE_MIDDAY_ANTIPHONS.GOOD_FRIDAY[activeHour];
    }
    return SEASONAL_SINGLE_MIDDAY_ANTIPHONS.HOLY_WEEK[activeHour];
  }

  if (season === 'LENT') {
    const isHolyWeek =
      seasonWeek === 6 ||
      rankCode === 'HOLY_WEEK' ||
      slug.includes('holy-week') ||
      slug.includes('palm-sunday') ||
      slug.includes('tuan-thanh');
    if (isHolyWeek) {
      return SEASONAL_SINGLE_MIDDAY_ANTIPHONS.HOLY_WEEK[activeHour];
    }
    return SEASONAL_SINGLE_MIDDAY_ANTIPHONS.LENT_STANDARD[activeHour];
  }

  if (season === 'EASTER') {
    return SEASONAL_SINGLE_MIDDAY_ANTIPHONS.EASTER[activeHour];
  }

  return null;
}

function isPsalmSection(section: HourSectionItem): boolean {
  const titleVi = (section.titleByLang?.vi ?? section.titleByLang?.en ?? '').trim();
  if (PSALM_SECTION_TITLE_RE.test(titleVi)) return true;
  if (section.citation && /^T[Vv]\s*\d+/i.test(section.citation.trim())) return true;
  return false;
}

function isStandaloneAntiphonSection(section: HourSectionItem): boolean {
  const titleVi = (section.titleByLang?.vi ?? section.titleByLang?.en ?? '').trim();
  return STANDALONE_ANTIPHON_SECTION_RE.test(titleVi);
}

function isSpokenVerseOrParagraph(block: StructuredLiturgyBlock): boolean {
  if (block.type === 'doxology' || block.type === 'antiphon' || block.type === 'rubric') {
    return false;
  }
  if (block.type === 'verse') {
    return Boolean((block.lines && block.lines.length > 0) || (block.text && block.text.trim()));
  }
  if (block.type === 'paragraph') {
    const t = (block.text ?? '').trim();
    if (!t || STANDALONE_ROMAN_NUMERAL_RE.test(t) || DOXOLOGY_TEXT_RE.test(t)) return false;
    return true;
  }
  return false;
}

function extractAntiphonBlocksFromSection(blocks: StructuredLiturgyBlock[]): StructuredLiturgyBlock[] {
  return blocks.filter((b) => b.type === 'antiphon' && Boolean(b.text && b.text.trim()));
}

function cleanAntiphonText(raw: string): string {
  return raw.replace(ANTIPHON_TEXT_PREFIX_RE, '').replace(/\s{2,}/g, ' ').trim();
}

function stripLeadingRomanNumeralNoise(blocks: StructuredLiturgyBlock[]): StructuredLiturgyBlock[] {
  const out = [...blocks];
  while (
    out.length > 0 &&
    out[0].type === 'paragraph' &&
    STANDALONE_ROMAN_NUMERAL_RE.test((out[0].text ?? '').trim())
  ) {
    out.shift();
  }
  return out;
}

/**
 * Counts how many distinct official psalm divisions exist inside a single section
 * (e.g., `Tv 117 (118)` has 3 divisions `I. ĐC:`, `II. ĐC:`, `III. ĐC:`;
 * `Tv 7` has 2 divisions `I. ĐC:`, `II. ĐC:`; `Tv 118, 73-80` has 1 division).
 */
function countPsalmDivisionsInBlocks(blocks: StructuredLiturgyBlock[]): number {
  let divisions = 0;
  let seenVerseSinceLastAntiphon = true;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.type === 'antiphon' && b.text && b.text.trim()) {
      // Check whether spoken verses follow this antiphon (i.e., it is an opening antiphon, not a closing repeat)
      let hasFollowingVerse = false;
      for (let j = i + 1; j < blocks.length; j++) {
        if (blocks[j].type === 'antiphon') break;
        if (isSpokenVerseOrParagraph(blocks[j])) {
          hasFollowingVerse = true;
          break;
        }
      }
      if (hasFollowingVerse && seenVerseSinceLastAntiphon) {
        divisions += 1;
        seenVerseSinceLastAntiphon = false;
      }
    } else if (isSpokenVerseOrParagraph(b)) {
      seenVerseSinceLastAntiphon = true;
    }
  }
  return Math.max(divisions, 1);
}

function extractBasePsalmTitle(section: HourSectionItem, lang: string): string {
  const raw = (section.titleByLang?.[lang] ?? section.titleByLang?.vi ?? section.citation ?? 'Thánh vịnh').trim();
  return raw.replace(/^Ca\s+[Vv][iị]nh\s*[·•:\-–—]\s*/i, '').trim() || raw;
}

const ROMAN_PART_LABELS = ['I', 'II', 'III', 'IV'] as const;

/**
 * Transforms a psalm section's blocks for Single-Antiphon Midday mode:
 * - Removes all Ordinary Time antiphons and leading standalone Roman numeral artifacts ("X.").
 * - Preserves official multi-part psalm division boundaries (e.g., `Tv 7` I/II or `Tv 117` I/II/III)
 *   as inline rubric HEADING blocks (`Tv 7 · Phần II`) so each official psalm division still ends
 *   with its own Doxology while never emitting mid-hour antiphons.
 * - Prepends the single opening `ĐC:` ONLY if `prependOpeningAntiphon` is provided.
 */
function transformPsalmBlocksForSingleAntiphon(
  rawBlocks: StructuredLiturgyBlock[],
  basePsalmTitle: string,
  prependOpeningAntiphon: string | null,
  hasMultipleDivisions: boolean
): StructuredLiturgyBlock[] {
  const cleaned = stripLeadingRomanNumeralNoise(rawBlocks);
  const out: StructuredLiturgyBlock[] = [];
  let seenVerse = false;
  let partNumber = 1;

  for (let i = 0; i < cleaned.length; i++) {
    const b = cleaned[i];
    if (b.type === 'antiphon') {
      if (hasMultipleDivisions && seenVerse) {
        // Check whether spoken verses follow this internal division antiphon
        let hasFollowingVerse = false;
        for (let j = i + 1; j < cleaned.length; j++) {
          if (cleaned[j].type === 'antiphon') break;
          if (isSpokenVerseOrParagraph(cleaned[j])) {
            hasFollowingVerse = true;
            break;
          }
        }
        if (hasFollowingVerse) {
          partNumber += 1;
          const roman = ROMAN_PART_LABELS[partNumber - 1] ?? String(partNumber);
          out.push({
            type: 'rubric',
            label: 'HEADING',
            text: `${basePsalmTitle} · Phần ${roman}`,
          });
          seenVerse = false;
        }
      }
      // Drop Ordinary Time antiphon block
      continue;
    }

    if (b.type === 'paragraph' && STANDALONE_ROMAN_NUMERAL_RE.test((b.text ?? '').trim())) {
      continue;
    }

    if (b.type === 'doxology' && !hasMultipleDivisions) {
      // Let enrichPsalmCanticleClosingBlocks append exactly one canonical Doxology at the end
      continue;
    }

    out.push(b);
    if (isSpokenVerseOrParagraph(b)) {
      seenVerse = true;
    }
  }

  if (prependOpeningAntiphon) {
    out.unshift({
      type: 'antiphon',
      role: 'ALL',
      label: 'ĐC:',
      text: prependOpeningAntiphon,
    });
  }

  return out;
}

/**
 * Applies canonical Midday Prayer (Giờ Ba, Giờ Sáu, Giờ Chín) psalmody rules to an array of
 * `HourSectionItem[]`:
 *
 * 1. **Case A (`SINGLE` — Advent, Christmas, Lent, Triduum, Easter & Solemnities/Feasts):**
 *    - Strips any leaked Ordinary Time 3-antiphon weekday scheme.
 *    - Places ONE single opening `ĐC:` before Psalm 1, keeps `Vinh danh` after each psalm,
 *      suppresses closing `ĐC:` after Psalms 1 & 2, and repeats the single `ĐC:` ONCE after
 *      the final psalm's `Vinh danh`.
 * 2. **Case B (`TRIPLE` — Ordinary Time Weekdays, Sundays & Memorials):**
 *    - Preserves all 3 individual psalm antiphons (`ĐC 1`, `ĐC 2`, `ĐC 3`), each repeated after
 *      its own psalm and `Vinh danh`.
 * 3. **Continuous Single-Unit Psalm Integrity (Rule 2):**
 *    - Any single-psalm slot (e.g. `Tv 118` or a merged multi-segment psalm unit) is flagged
 *      `keepAsSingleUnit: true` so all verses read continuously with ONLY ONE `Vinh danh` at the end.
 */
export function applyMiddayPsalmodyRulesToHourItems(
  sections: HourSectionItem[],
  context: MiddayPsalmodyRuleContext
): HourSectionItem[] {
  if (!isMiddayHourType(context.activeHour) || !Array.isArray(sections) || sections.length === 0) {
    return sections;
  }

  const mode = resolveMiddayAntiphonMode({
    season: context.season,
    rankCode: context.rankCode,
  });

  // Identify psalm section indices
  const psalmIndices: number[] = [];
  for (let i = 0; i < sections.length; i++) {
    if (isPsalmSection(sections[i])) {
      psalmIndices.push(i);
    }
  }

  if (psalmIndices.length === 0) {
    return sections;
  }

  // Case B: Ordinary Time Weekdays, Sundays & Memorials (TRIPLE antiphons)
  if (mode === 'TRIPLE') {
    return sections.map((sec, idx) => {
      if (!psalmIndices.includes(idx)) return sec;
      const viBlocks = Array.isArray(sec.blocksByLang?.vi) ? sec.blocksByLang.vi : [];
      const divisions = countPsalmDivisionsInBlocks(viBlocks);
      const nextBlocksByLang: Record<string, StructuredLiturgyBlock[]> = { ...sec.blocksByLang };
      for (const [langKey, blocks] of Object.entries(sec.blocksByLang ?? {})) {
        if (!Array.isArray(blocks)) continue;
        nextBlocksByLang[langKey] = stripLeadingRomanNumeralNoise(blocks);
      }
      return {
        ...sec,
        blocksByLang: nextBlocksByLang,
        psalmodyClosing: {
          ...sec.psalmodyClosing,
          keepAsSingleUnit: divisions <= 1,
        },
      };
    });
  }

  // Case A: Special Seasons (Advent, Christmas, Lent, Triduum, Easter) & Solemnities / Feasts (SINGLE antiphon)
  // 1. Check if a standalone "Điệp ca" section precedes the psalms (extracted from a Solemnity/Feast proper)
  let standaloneAntIdx = -1;
  let standaloneAntTextVi: string | null = null;
  let standaloneAntTextEn: string | null = null;
  for (let i = 0; i < psalmIndices[0]; i++) {
    if (isStandaloneAntiphonSection(sections[i])) {
      const viAnts = extractAntiphonBlocksFromSection(sections[i].blocksByLang?.vi ?? []);
      const enAnts = extractAntiphonBlocksFromSection(sections[i].blocksByLang?.en ?? []);
      if (viAnts.length > 0 && viAnts[0].text) {
        standaloneAntIdx = i;
        standaloneAntTextVi = cleanAntiphonText(viAnts[0].text);
        standaloneAntTextEn =
          enAnts.length > 0 && enAnts[0].text ? cleanAntiphonText(enAnts[0].text) : null;
        break;
      }
    }
  }

  // Count total distinct antiphons currently across all psalm sections
  const existingPsalmAntiphonsVi: string[] = [];
  const existingPsalmAntiphonsEn: string[] = [];
  for (const pIdx of psalmIndices) {
    for (const a of extractAntiphonBlocksFromSection(sections[pIdx].blocksByLang?.vi ?? [])) {
      if (a.text) {
        const t = cleanAntiphonText(a.text);
        if (t && !existingPsalmAntiphonsVi.includes(t)) existingPsalmAntiphonsVi.push(t);
      }
    }
    for (const a of extractAntiphonBlocksFromSection(sections[pIdx].blocksByLang?.en ?? [])) {
      if (a.text) {
        const t = cleanAntiphonText(a.text);
        if (t && !existingPsalmAntiphonsEn.includes(t)) existingPsalmAntiphonsEn.push(t);
      }
    }
  }

  const seasonalAnt = getSeasonalSingleMiddayAntiphon({
    season: context.season,
    seasonWeek: context.seasonWeek,
    dayOfWeek: context.dayOfWeek,
    celebrationSlug: context.celebrationSlug,
    rankCode: context.rankCode,
    christmasSubPeriod: context.christmasSubPeriod,
    activeHour: context.activeHour,
  });

  const isSolemnityOrFeast = isSolemnityOrFeastRank(context.rankCode);

  // Select the single antiphon text:
  // - If a Solemnity/Feast provides a dedicated standalone "Điệp ca" section, prefer that proper antiphon.
  // - If a Solemnity/Feast already has exactly 1 proper antiphon across its psalms (not 3 Ordinary Time antiphons),
  //   preserve that proper feast antiphon.
  // - Otherwise in Special Seasons (Advent, Christmas, Lent, Triduum, Easter), ALWAYS use the canonical seasonal antiphon.
  // - Otherwise (Solemnity/Feast in Ordinary Time without a dedicated proper antiphon), unify on Psalm 1's antiphon.
  let chosenVi: string | null = null;
  let chosenEn: string | null = null;

  if (isSolemnityOrFeast && standaloneAntTextVi) {
    chosenVi = standaloneAntTextVi;
    chosenEn = standaloneAntTextEn ?? seasonalAnt?.en ?? standaloneAntTextVi;
  } else if (isSolemnityOrFeast && existingPsalmAntiphonsVi.length === 1) {
    chosenVi = existingPsalmAntiphonsVi[0];
    chosenEn = existingPsalmAntiphonsEn[0] ?? seasonalAnt?.en ?? existingPsalmAntiphonsVi[0];
  } else if (seasonalAnt) {
    chosenVi = seasonalAnt.vi;
    chosenEn = seasonalAnt.en;
  } else if (existingPsalmAntiphonsVi.length > 0) {
    chosenVi = existingPsalmAntiphonsVi[0];
    chosenEn = existingPsalmAntiphonsEn[0] ?? existingPsalmAntiphonsVi[0];
  }

  if (!chosenVi) {
    return sections;
  }

  const explicitClosingByLang: Record<string, { label: string; text: string }> = {
    vi: { label: 'ĐC:', text: chosenVi },
    en: { label: 'Ant.:', text: chosenEn ?? chosenVi },
  };

  const firstPsalmIdx = psalmIndices[0];
  const lastPsalmIdx = psalmIndices[psalmIndices.length - 1];

  const result: HourSectionItem[] = [];
  for (let i = 0; i < sections.length; i++) {
    // Drop redundant standalone "Điệp ca" section once merged into Psalm 1
    if (i === standaloneAntIdx) continue;

    const sec = sections[i];
    if (!psalmIndices.includes(i)) {
      result.push(sec);
      continue;
    }

    const isFirst = i === firstPsalmIdx;
    const isLast = i === lastPsalmIdx;
    const viRaw = Array.isArray(sec.blocksByLang?.vi) ? sec.blocksByLang.vi : [];
    const divisions = countPsalmDivisionsInBlocks(viRaw);
    const hasMultipleDivisions = divisions >= 2;

    const nextBlocksByLang: Record<string, StructuredLiturgyBlock[]> = {};
    for (const [langKey, rawBlocks] of Object.entries(sec.blocksByLang ?? {})) {
      if (!Array.isArray(rawBlocks)) continue;
      const baseTitle = extractBasePsalmTitle(sec, langKey);
      const openingAntForLang = isFirst
        ? langKey === 'vi'
          ? chosenVi
          : (chosenEn ?? chosenVi)
        : null;
      nextBlocksByLang[langKey] = transformPsalmBlocksForSingleAntiphon(
        rawBlocks,
        baseTitle,
        openingAntForLang,
        hasMultipleDivisions
      );
    }

    const closingMeta: PsalmodyClosingMeta = {
      suppressClosingAntiphon: !isLast,
      explicitClosingAntiphonByLang: isLast ? explicitClosingByLang : undefined,
      keepAsSingleUnit: !hasMultipleDivisions,
      singleAntiphonAcrossSubUnits: hasMultipleDivisions,
    };

    result.push({
      ...sec,
      blocksByLang: nextBlocksByLang,
      psalmodyClosing: closingMeta,
    });
  }

  return result;
}
