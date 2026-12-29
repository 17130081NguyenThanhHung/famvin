import type {
  HourSectionItem,
  LiturgicalHourType,
  StructuredLiturgyBlock,
} from '../types/liturgy';

export type InvitatoryPsalmId = '94' | '99' | '66' | '23';

export type FirstHourOfDay = 'OFFICE_OF_READINGS' | 'MORNING_PRAYER';

export const FIRST_HOUR_OF_DAY_STORAGE_KEY = 'vincentian_first_hour_of_day_v1';
export const DEFAULT_FIRST_HOUR_OF_DAY: FirstHourOfDay = 'MORNING_PRAYER';

export function loadFirstHourOfDay(): FirstHourOfDay {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_FIRST_HOUR_OF_DAY;
  }
  try {
    const raw = window.localStorage.getItem(FIRST_HOUR_OF_DAY_STORAGE_KEY);
    if (raw === 'OFFICE_OF_READINGS' || raw === 'MORNING_PRAYER') {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_FIRST_HOUR_OF_DAY;
}

export function saveFirstHourOfDay(value: FirstHourOfDay): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(FIRST_HOUR_OF_DAY_STORAGE_KEY, value);
  } catch {
    // Ignore storage write errors
  }
}

export interface InvitatoryToggleLabels {
  skipLabel: string;
  restoreLabel: string;
}

const INVITATORY_TOGGLE_LABELS_BY_LANG: Record<string, InvitatoryToggleLabels> = {
  vi: {
    skipLabel: 'Thu gọn / Bỏ qua nếu đã đọc',
    restoreLabel: 'Mở lại Thánh vịnh giáo đầu',
  },
  en: {
    skipLabel: 'Skip if already prayed',
    restoreLabel: 'Show Invitatory',
  },
  fr: {
    skipLabel: 'Ignorer si déjà prié',
    restoreLabel: "Afficher l'Invitatoire",
  },
  es: {
    skipLabel: 'Omitir si ya se rezó',
    restoreLabel: 'Mostrar el Invitatorio',
  },
  it: {
    skipLabel: 'Salta se già recitato',
    restoreLabel: "Mostra l'Invitatorio",
  },
};

export function getInvitatoryToggleLabels(lang: string): InvitatoryToggleLabels {
  const normalized = (lang || 'vi').trim().toLowerCase();
  return INVITATORY_TOGGLE_LABELS_BY_LANG[normalized] ?? INVITATORY_TOGGLE_LABELS_BY_LANG.en;
}

export interface InvitatoryPsalmDef {
  id: InvitatoryPsalmId;
  shortLabelByLang: Record<string, string>;
  titleByLang: Record<string, string>;
  citation: string;
  epigraphVi: string[];
  versesVi: StructuredLiturgyBlock[];
  epigraphEn: string[];
  versesEn: StructuredLiturgyBlock[];
}

/**
 * Four official Invitatory Psalms permitted for Morning Prayer / Office of Readings
 * under the General Instruction of the Liturgy of the Hours (GILH #34).
 * All Vietnamese psalm texts are 100% verbatim from the official Vietnamese
 * 'Các Giờ Kinh Phụng Vụ' PDF archive, and English psalm texts match
 * `/public/data/kpv-book-en/ordinary-rites.json` (ICEL / Grail Psalter).
 */
export const INVITATORY_PSALMS: Record<InvitatoryPsalmId, InvitatoryPsalmDef> = {
  '94': {
    id: '94',
    shortLabelByLang: {
      vi: 'Tv 94 (95)',
      en: 'Psalm 95',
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
    epigraphEn: ['Venite, exultemus · A call to praise God'],
    versesEn: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Come, let us sing to the Lord',
          'and shout with joy to the Rock who saves us.',
          'Let us approach him with praise and thanksgiving',
          'and sing joyful songs to the Lord.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'The Lord is God, the mighty God,',
          'the great king over all the gods.',
          'He holds in his hands the depths of the earth',
          'and the highest mountains as well.',
          'He made the sea; it belongs to him,',
          'the dry land, too, for it was formed by his hands.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Come, then, let us bow down and worship,',
          'bending the knee before the Lord, our maker.',
          'For he is our God and we are his people,',
          'the flock he shepherds.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'Today, listen to the voice of the Lord:',
          'Do not grow stubborn, as your fathers did in the wilderness,',
          'when at Meriba and Massah they challenged me and provoked me,',
          'although they had seen all of my works.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 5,
        lines: [
          'Forty years I endured that generation.',
          'I said, “They are a people whose hearts go astray',
          'and they do not know my ways.”',
          'So I swore in my anger,',
          '“They shall not enter into my rest.”',
        ],
      },
    ],
  },
  '99': {
    id: '99',
    shortLabelByLang: {
      vi: 'Tv 99 (100)',
      en: 'Psalm 100',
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
    epigraphEn: ['Jubilate Deo · The joy of those who enter the temple'],
    versesEn: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Cry out with joy to the Lord, all the earth.',
          'Serve the Lord with gladness.',
          'Come before him, singing for joy.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Know that he, the Lord, is God.',
          'He made us, we belong to him,',
          'we are his people, the sheep of his flock.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Go within his gates, giving thanks.',
          'Enter his courts with songs of praise.',
          'Give thanks to him and bless his name.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'Indeed, how good is the Lord,',
          'eternal his merciful love.',
          'He is faithful from age to age.',
        ],
      },
    ],
  },
  '66': {
    id: '66',
    shortLabelByLang: {
      vi: 'Tv 66 (67)',
      en: 'Psalm 67',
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
    epigraphEn: ['Deus misereatur · Let the peoples praise God'],
    versesEn: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'O God, be gracious and bless us',
          'and let your face shed its light upon us.',
          'So will your ways be known upon earth',
          'and all nations learn your saving help.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Let the peoples praise you, O God;',
          'let all the peoples praise you.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Let the nations be glad and exult',
          'for you rule the world with justice.',
          'With fairness you rule the peoples,',
          'you guide the nations on earth.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'Let the peoples praise you, O God;',
          'let all the peoples praise you.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 5,
        lines: [
          'The earth has yielded its fruit',
          'for God, our God, has blessed us.',
          'May God still give us his blessing',
          'till the ends of the earth revere him.',
        ],
      },
    ],
  },
  '23': {
    id: '23',
    shortLabelByLang: {
      vi: 'Tv 23 (24)',
      en: 'Psalm 24',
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
    epigraphEn: ['Domini est terra · The Lord’s entry into his temple'],
    versesEn: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'The Lord’s is the earth and its fullness,',
          'the world and all its peoples.',
          'It is he who set it on the seas;',
          'on the waters he made it firm.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Who shall climb the mountain of the Lord?',
          'Who shall stand in his holy place?',
          'The man with clean hands and pure heart,',
          'who desires not worthless things,',
          'who has not sworn so as to deceive his neighbor.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'He shall receive blessings from the Lord',
          'and reward from the God who saves him.',
          'Such are the men who seek him,',
          'seek the face of the God of Jacob.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'O gates, lift high your heads;',
          'grow higher, ancient doors.',
          'Let him enter, the king of glory!',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 5,
        lines: [
          'Who is the king of glory?',
          'The Lord, the mighty, the valiant,',
          'the Lord, the valiant in war.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 6,
        lines: [
          'O gates, lift high your heads;',
          'grow higher, ancient doors.',
          'Let him enter, the king of glory!',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 7,
        lines: [
          'Who is he, the king of glory?',
          'He, the Lord of armies,',
          'he is the king of glory.',
        ],
      },
    ],
  },
};

export const INVITATORY_PSALM_ORDER: InvitatoryPsalmId[] = ['94', '99', '66', '23'];

const GIAO_DAU_RE =
  /^(?:giáo\s+đầu|invitatory(?!\s*(?:psalm\b|[·•:\-–—]\s*(?:ps|psalm|psaume|salmo|tv|thánh\s+vịnh)))|introduction|invitatoire|invitatorio|introducción|introduzione)\b/i;
const INVITATORY_PSALM_TITLE_RE =
  /^(?:invitatory\s*[·•:\-–—]\s*)?(?:tv|thánh\s+vịnh|ps|psalm|psaume|salmo)\s*(?:94|95|99|100|66|67|23|24)\b|^thánh\s+vịnh\s+giáo\s+đầu\b|^invitatory\s+psalm\b|^psaume\s+invitatoire\b|^salmo\s+invitatorio\b/i;
const HYMN_TITLE_RE = /^(?:thánh\s+thi|hymn|hymne|himno|inno)\b/i;

function getCandidateSectionTitles(
  item?: { title?: string; titleByLang?: Record<string, string> }
): string[] {
  if (!item || typeof item !== 'object') return [];
  const out: string[] = [];
  if (item.title && item.title.trim()) out.push(item.title.trim());
  if (item.titleByLang && typeof item.titleByLang === 'object') {
    for (const v of Object.values(item.titleByLang)) {
      if (typeof v === 'string' && v.trim()) out.push(v.trim());
    }
  }
  return out;
}

function sectionMatchesRe(
  item: { title?: string; titleByLang?: Record<string, string> } | undefined,
  re: RegExp
): boolean {
  return getCandidateSectionTitles(item).some((t) => re.test(t));
}

/**
 * Returns the index of the Giáo đầu / Invitatory / Introduction section if present near the start of an hour.
 */
export function findGiaoDauIndex(sections: Array<{ title?: string; titleByLang?: Record<string, string> }>): number {
  const limit = Math.min(sections.length, 3);
  for (let i = 0; i < limit; i++) {
    const item = sections[i];
    if (!item || typeof item !== 'object') continue;
    if (sectionMatchesRe(item, GIAO_DAU_RE)) return i;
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
    if (sectionMatchesRe(item, HYMN_TITLE_RE)) return -1;
    return sectionMatchesRe(item, INVITATORY_PSALM_TITLE_RE) ? nextIdx : -1;
  }
  const end = Math.min(sections.length, 2);
  for (let i = 0; i < end; i++) {
    const item = sections[i];
    if (!item || typeof item !== 'object') continue;
    if (sectionMatchesRe(item, HYMN_TITLE_RE)) return -1;
    if (sectionMatchesRe(item, INVITATORY_PSALM_TITLE_RE)) return i;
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
 * Builds clean, canonical English Invitatory Psalm blocks matching the Vietnamese layout:
 * - Centered Psalm Metadata Header (`psalmTitle` + `psalmSubtitle`)
 * - All stanzas alternating CHOIR_1 / CHOIR_2 with ZERO interleaved antiphons and ZERO mid-psalm Glory Be
 * - Closing Doxology (localized for active language vi|en|fr|es|it) and Closing Antiphon are appended
 *   uniformly ONCE at the very end by `enrichPsalmCanticleClosingBlocks`.
 */
export function buildEnInvitatoryPsalmBlocks(
  def: InvitatoryPsalmDef,
  _antiphonEn?: string
): StructuredLiturgyBlock[] {
  const bodyBlocks: StructuredLiturgyBlock[] = def.versesEn
    .filter((blk) => blk.type !== 'antiphon' && blk.type !== 'doxology')
    .map((blk, idx) => ({
      ...blk,
      role: idx % 2 === 0 ? 'CHOIR_1' : 'CHOIR_2',
      stanza: idx + 1,
      ...(Array.isArray(blk.lines) ? { lines: [...blk.lines] } : {}),
    }));

  return [
    {
      type: 'rubric',
      label: 'PSALM_HEADER',
      psalmTitle: def.shortLabelByLang.en,
      psalmSubtitle: def.epigraphEn[0],
      lines: [def.shortLabelByLang.en, ...def.epigraphEn].filter(Boolean),
    },
    ...bodyBlocks,
  ];
}

export function buildViInvitatoryPsalmBlocks(
  def: InvitatoryPsalmDef
): StructuredLiturgyBlock[] {
  const bodyBlocks: StructuredLiturgyBlock[] = def.versesVi
    .filter((blk) => blk.type !== 'antiphon' && blk.type !== 'doxology')
    .map((blk, idx) => ({
      ...blk,
      role: idx % 2 === 0 ? 'CHOIR_1' : 'CHOIR_2',
      stanza: idx + 1,
      ...(Array.isArray(blk.lines) ? { lines: [...blk.lines] } : {}),
    }));

  return [
    {
      type: 'rubric',
      label: 'PSALM_HEADER',
      psalmSubtitle: def.epigraphVi[0],
      lines: [...def.epigraphVi],
    },
    ...bodyBlocks,
  ];
}

/**
 * Removes any duplicate pre-hymn Invitatory Psalm sections that might otherwise leak
 * below the primary Invitatory Psalm section (e.g., an extra Psalm 95 stub before Hymn).
 */
function deduplicatePreHymnInvitatoryPsalms(
  sections: HourSectionItem[],
  primaryPsalmIdx: number
): HourSectionItem[] {
  const hymnIdx = sections.findIndex((s) => sectionMatchesRe(s, HYMN_TITLE_RE));
  const preHymnLimit = hymnIdx >= 0 ? hymnIdx : sections.length;
  return sections.filter((sec, idx) => {
    if (idx <= primaryPsalmIdx || idx >= preHymnLimit) return true;
    return !sectionMatchesRe(sec, INVITATORY_PSALM_TITLE_RE);
  });
}

/**
 * Applies the user's chosen Invitatory Psalm (Tv 94/Ps 95, Tv 99/Ps 100, Tv 66/Ps 67, or Tv 23/Ps 24)
 * to a Morning Prayer or Office of Readings hour section list, preserving the day's verbatim antiphon.
 */
export function applyInvitatoryPsalmSelectionToHourItems(
  sections: HourSectionItem[],
  selectedId: InvitatoryPsalmId,
  isMorningOrReadings: boolean,
  options?: { hasEnBlocks?: boolean; hasViBlocks?: boolean; invitatoryAntiphonEn?: string }
): { sections: HourSectionItem[]; invitatoryPsalmSectionId: string | null } {
  if (!isMorningOrReadings || sections.length === 0) {
    return { sections, invitatoryPsalmSectionId: null };
  }

  const cloned = sections
    .filter((s): s is HourSectionItem => Boolean(s && typeof s === 'object'))
    .map((s) => ({
      ...s,
      titleByLang: { ...(s.titleByLang ?? {}) },
      blocksByLang: { ...(s.blocksByLang ?? {}) },
    }));

  const gdIdx = findGiaoDauIndex(cloned);
  const psalmIdx = findInvitatoryPsalmIndex(cloned);

  if (gdIdx < 0 && psalmIdx < 0) {
    return { sections: cloned, invitatoryPsalmSectionId: null };
  }

  const includeVi =
    options?.hasViBlocks ??
    cloned.some((s) => Array.isArray(s.blocksByLang?.vi) && s.blocksByLang.vi.length > 0);
  const includeEn =
    options?.hasEnBlocks ??
    cloned.some((s) => Array.isArray(s.blocksByLang?.en) && s.blocksByLang.en.length > 0);

  const def = INVITATORY_PSALMS[selectedId];
  const psalmBlocksVi = buildViInvitatoryPsalmBlocks(def);
  const detectedAntEn =
    options?.invitatoryAntiphonEn?.trim() ||
    cloned
      .slice(0, 3)
      .flatMap((s) => s.blocksByLang?.en ?? [])
      .find(
        (b) =>
          b.type === 'antiphon' &&
          Boolean(b.text?.trim()) &&
          !/Repeat\s+Invitatory/i.test(b.text ?? '')
      )
      ?.text?.trim() ||
    '';
  const psalmBlocksEn = buildEnInvitatoryPsalmBlocks(def, detectedAntEn);

  if (psalmIdx >= 0 && cloned[psalmIdx]) {
    const existing = cloned[psalmIdx];
    const id = existing.id || `invitatory-tv-${def.id}`;
    cloned[psalmIdx] = {
      ...existing,
      id,
      titleByLang: {
        ...(existing.titleByLang ?? {}),
        ...(includeVi ? { vi: def.titleByLang.vi } : {}),
        en: def.titleByLang.en,
        fr: def.titleByLang.fr,
        es: def.titleByLang.es,
        it: def.titleByLang.it,
      },
      citation: def.citation,
      psalmodyClosing: {
        ...(existing.psalmodyClosing ?? {}),
        keepAsSingleUnit: true,
      },
      blocksByLang: {
        ...(existing.blocksByLang ?? {}),
        ...(includeVi ? { vi: psalmBlocksVi } : {}),
        ...(includeEn ? { en: psalmBlocksEn } : {}),
      },
    };
    return {
      sections: deduplicatePreHymnInvitatoryPsalms(cloned, psalmIdx),
      invitatoryPsalmSectionId: id,
    };
  }

  // Case: Giáo đầu / Introduction exists without a separate Invitatory Psalm section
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
      ...(includeVi ? { vi: cleanedVi } : {}),
    },
  };

  const insertedId = `${gdSec.id || 'gd'}-invitatory-tv-${def.id}`;
  const insertedSection: HourSectionItem = {
    id: insertedId,
    titleByLang: {
      ...(includeVi ? { vi: def.titleByLang.vi } : {}),
      en: def.titleByLang.en,
      fr: def.titleByLang.fr,
      es: def.titleByLang.es,
      it: def.titleByLang.it,
    },
    citation: def.citation,
    psalmodyClosing: { keepAsSingleUnit: true },
    blocksByLang: {
      ...(includeVi ? { vi: psalmBlocksVi } : {}),
      ...(includeEn ? { en: psalmBlocksEn } : {}),
    },
  };

  cloned.splice(gdIdx + 1, 0, insertedSection);
  return {
    sections: deduplicatePreHymnInvitatoryPsalms(cloned, gdIdx + 1),
    invitatoryPsalmSectionId: insertedId,
  };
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

const INTRO_OR_INVITATORY_TITLE_RE =
  /^(?:giáo\s+đầu|thánh\s+vịnh\s+giáo\s+đầu|kinh\s+mời\s+gọi|mời\s+gọi|invitatory|invitatoire|invitatorio|introduction|introducción|introduzione|opening)\b/i;

function buildStandardNonFirstHourBlocksVi(isLent: boolean): StructuredLiturgyBlock[] {
  return [
    {
      type: 'response',
      role: 'PRESIDER',
      label: 'OPENING',
      leader: 'Lạy Chúa Trời, xin tới giúp con.',
      people: 'Muôn lạy Chúa, xin mau phù trợ.',
    },
    {
      type: 'doxology',
      role: 'ALL',
      text: isLent
        ? 'Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa, tự muôn đời và chính hiện nay luôn mãi đến thiên thu vạn đại. A-men.'
        : 'Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa, tự muôn đời và chính hiện nay luôn mãi đến thiên thu vạn đại. A-men. Ha-lê-lui-a.',
    },
  ];
}

function buildStandardNonFirstHourBlocksEn(isLent: boolean): StructuredLiturgyBlock[] {
  return [
    {
      type: 'response',
      role: 'PRESIDER',
      label: 'OPENING',
      leader: 'God, come to my assistance.',
      people: 'Lord, make haste to help me.',
    },
    {
      type: 'doxology',
      role: 'ALL',
      text: isLent
        ? 'Glory to the Father, and to the Son, and to the Holy Spirit: as it was in the beginning, is now, and will be for ever. Amen.'
        : 'Glory to the Father, and to the Son, and to the Holy Spirit: as it was in the beginning, is now, and will be for ever. Amen. Alleluia.',
    },
  ];
}

function buildInvitatoryOpeningBlocksVi(
  existingBlocks: StructuredLiturgyBlock[],
  fallbackAntiphonVi?: string
): StructuredLiturgyBlock[] {
  const sanitized = sanitizeInlineInvitatoryGiaoDauBlocks(existingBlocks);
  const existingAntiphon = sanitized.find(
    (b) => b.type === 'antiphon' && Boolean(b.text?.trim())
  );
  const antiphonText = existingAntiphon?.text?.trim() || fallbackAntiphonVi?.trim() || '';

  const out: StructuredLiturgyBlock[] = [
    {
      type: 'response',
      role: 'PRESIDER',
      label: 'OPENING',
      leader: 'Lạy Chúa Trời, xin mở miệng con,',
      people: 'cho con cất tiếng ngợi khen Ngài.',
    },
  ];

  if (antiphonText) {
    out.push({
      type: 'antiphon',
      role: 'ALL',
      label: 'ĐC:',
      text: antiphonText,
    });
  }

  return out;
}

function buildInvitatoryOpeningBlocksEn(
  existingBlocks: StructuredLiturgyBlock[],
  fallbackAntiphonEn?: string
): StructuredLiturgyBlock[] {
  const existingAntiphon = existingBlocks.find(
    (b) => b.type === 'antiphon' && Boolean(b.text?.trim())
  );
  const antiphonText = existingAntiphon?.text?.trim() || fallbackAntiphonEn?.trim() || '';

  const out: StructuredLiturgyBlock[] = [
    {
      type: 'response',
      role: 'PRESIDER',
      label: 'OPENING',
      leader: 'Lord, open my lips.',
      people: 'And my mouth will proclaim your praise.',
    },
  ];

  if (antiphonText) {
    out.push({
      type: 'antiphon',
      role: 'ALL',
      label: 'Ant.',
      text: antiphonText,
    });
  }

  return out;
}

function isPreHymnOpeningOrInvitatorySection(sec: HourSectionItem): boolean {
  if (sectionMatchesRe(sec, HYMN_TITLE_RE)) return false;
  return (
    sectionMatchesRe(sec, INTRO_OR_INVITATORY_TITLE_RE) ||
    sectionMatchesRe(sec, INVITATORY_PSALM_TITLE_RE)
  );
}

/**
 * Applies the "First Hour of the Day" (Kinh đầu tiên trong ngày: Kinh Sách | Kinh Sáng)
 * liturgical rule to Office of Readings (OFFICE_OF_READINGS) and Morning Prayer (MORNING_PRAYER):
 *
 * - When `activeHour === firstHourOfDay`:
 *   Displays the full Invitatory Opening ("Lạy Chúa Trời, xin mở miệng con..." / "Lord, open my lips."),
 *   the day's Invitatory Antiphon, and the selectable Invitatory Psalm (Tv 94/99/66/23) before the Hymn.
 * - When `activeHour !== firstHourOfDay`:
 *   Hides the Invitatory Psalm Selector, Invitatory Psalm, and Invitatory Antiphon completely,
 *   and replaces the opening with the standard opening ("Lạy Chúa Trời, xin tới giúp con..." /
 *   "God, come to my assistance." + Glory Be + Alleluia outside Lent/Triduum) right before the Hymn.
 */
export function applyFirstHourOfDayToHourItems(params: {
  sections: HourSectionItem[];
  activeHour: LiturgicalHourType;
  firstHourOfDay: FirstHourOfDay;
  selectedPsalmId: InvitatoryPsalmId;
  season?: string;
  invitatoryAntiphonVi?: string;
  invitatoryAntiphonEn?: string;
  hasVietnameseHour?: boolean;
}): { sections: HourSectionItem[]; invitatoryPsalmSectionId: string | null } {
  const {
    sections,
    activeHour,
    firstHourOfDay,
    selectedPsalmId,
    season,
    invitatoryAntiphonVi,
    invitatoryAntiphonEn,
    hasVietnameseHour,
  } = params;

  if (
    (activeHour !== 'OFFICE_OF_READINGS' && activeHour !== 'MORNING_PRAYER') ||
    !Array.isArray(sections) ||
    sections.length === 0
  ) {
    return { sections, invitatoryPsalmSectionId: null };
  }

  const isLent = season === 'LENT' || season === 'TRIDUUM';
  const cloned = sections
    .filter((s): s is HourSectionItem => Boolean(s && typeof s === 'object'))
    .map((s) => ({
      ...s,
      titleByLang: { ...(s.titleByLang ?? {}) },
      blocksByLang: { ...(s.blocksByLang ?? {}) },
    }));

  const hasViBlocks =
    Boolean(hasVietnameseHour) ||
    cloned.some((s) => Array.isArray(s.blocksByLang?.vi) && s.blocksByLang.vi.length > 0);
  const hasEnBlocks = cloned.some(
    (s) => Array.isArray(s.blocksByLang?.en) && s.blocksByLang.en.length > 0
  );

  // Locate the Hymn boundary so we never touch Psalmody/Readings after the Hymn
  const hymnIdx = cloned.findIndex((s) => sectionMatchesRe(s, HYMN_TITLE_RE));
  const preHymnEnd = hymnIdx >= 0 ? hymnIdx : Math.min(cloned.length, 3);

  // CASE 1: Current hour is NOT the first hour of the day -> strip Invitatory completely, show standard opening
  if (activeHour !== firstHourOfDay) {
    const keptAfterPreHymn = cloned.slice(preHymnEnd);
    const nonOpeningPreHymn = cloned
      .slice(0, preHymnEnd)
      .filter((sec) => !isPreHymnOpeningOrInvitatorySection(sec));

    const existingOpening = cloned
      .slice(0, preHymnEnd)
      .find((sec) => sectionMatchesRe(sec, INTRO_OR_INVITATORY_TITLE_RE));

    const standardOpening: HourSectionItem = {
      id: existingOpening?.id || `standard-opening-${activeHour.toLowerCase()}`,
      titleByLang: {
        vi: 'Giáo đầu',
        en: 'Introduction',
        fr: 'Introduction',
        es: 'Introducción',
        it: 'Introduzione',
      },
      blocksByLang: {
        vi: buildStandardNonFirstHourBlocksVi(isLent),
        en: buildStandardNonFirstHourBlocksEn(isLent),
      },
    };

    return {
      sections: [standardOpening, ...nonOpeningPreHymn, ...keptAfterPreHymn],
      invitatoryPsalmSectionId: null,
    };
  }

  // CASE 2: Current hour IS the first hour of the day -> full Invitatory Opening + Antiphon + Invitatory Psalm
  const preHymnEnBlocks = cloned
    .slice(0, preHymnEnd)
    .flatMap((sec) => sec.blocksByLang?.en ?? []);
  const detectedAntiphonEn =
    preHymnEnBlocks
      .find(
        (b) =>
          b.type === 'antiphon' &&
          Boolean(b.text?.trim()) &&
          !/Repeat\s+Invitatory/i.test(b.text ?? '')
      )
      ?.text?.trim() ||
    invitatoryAntiphonEn?.trim() ||
    '';

  const gdIdx = findGiaoDauIndex(cloned);
  if (gdIdx >= 0 && gdIdx < preHymnEnd) {
    const existingGd = cloned[gdIdx];
    const existingVi = Array.isArray(existingGd.blocksByLang?.vi) ? existingGd.blocksByLang.vi : [];
    const existingEn = Array.isArray(existingGd.blocksByLang?.en) ? existingGd.blocksByLang.en : [];
    cloned[gdIdx] = {
      ...existingGd,
      titleByLang: {
        ...(existingGd.titleByLang ?? {}),
        ...(hasViBlocks ? { vi: existingGd.titleByLang?.vi || 'Giáo đầu' } : {}),
        en: existingGd.titleByLang?.en || 'Invitatory',
        fr: existingGd.titleByLang?.fr || 'Invitatoire',
        es: existingGd.titleByLang?.es || 'Invitatorio',
        it: existingGd.titleByLang?.it || 'Invitatorio',
      },
      blocksByLang: {
        ...(existingGd.blocksByLang ?? {}),
        ...(hasViBlocks ? { vi: buildInvitatoryOpeningBlocksVi(existingVi, invitatoryAntiphonVi) } : {}),
        ...(hasEnBlocks ? { en: buildInvitatoryOpeningBlocksEn(existingEn, detectedAntiphonEn) } : {}),
      },
    };
  } else {
    const insertedGd: HourSectionItem = {
      id: `invitatory-opening-${activeHour.toLowerCase()}`,
      titleByLang: {
        ...(hasViBlocks ? { vi: 'Giáo đầu' } : {}),
        en: 'Invitatory',
        fr: 'Invitatoire',
        es: 'Invitatorio',
        it: 'Invitatorio',
      },
      blocksByLang: {
        ...(hasViBlocks ? { vi: buildInvitatoryOpeningBlocksVi([], invitatoryAntiphonVi) } : {}),
        ...(hasEnBlocks ? { en: buildInvitatoryOpeningBlocksEn([], detectedAntiphonEn) } : {}),
      },
    };
    cloned.unshift(insertedGd);
  }

  return applyInvitatoryPsalmSelectionToHourItems(cloned, selectedPsalmId, hasViBlocks || hasEnBlocks, {
    hasViBlocks,
    hasEnBlocks,
    invitatoryAntiphonEn: detectedAntiphonEn,
  });
}


