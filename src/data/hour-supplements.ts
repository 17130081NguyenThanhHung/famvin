import type {
  HourSectionItem,
  LiturgicalHourType,
  LiturgicalSeasonCode,
  StructuredLiturgyBlock,
} from '../types/liturgy';
import type { SimplePdfSection } from './invitatory-psalms';

export type MiddayHourKey = 'MIDDAY_TERCE' | 'MIDDAY_SEXT' | 'MIDDAY_NONE';
export type ComplineHymnId = '1' | '2' | 'easter';
export type ComplineMarianId = 'salve' | 'alma' | 'ave' | 'sub-tuum' | 'regina';

export interface ComplineHymnDef {
  id: ComplineHymnId;
  shortLabelByLang: Record<string, string>;
  subtitleByLang: Record<string, string>;
  blocksVi: StructuredLiturgyBlock[];
}

export interface ComplineMarianDef {
  id: ComplineMarianId;
  shortLabelByLang: Record<string, string>;
  latinTitle: string;
  seasonHintByLang: Record<string, string>;
  blocksVi: StructuredLiturgyBlock[];
}

export function isMiddayHour(hour: LiturgicalHourType | 'PROPER' | undefined): hour is MiddayHourKey {
  return hour === 'MIDDAY_TERCE' || hour === 'MIDDAY_SEXT' || hour === 'MIDDAY_NONE';
}

/**
 * 100% verbatim Vietnamese Midday Prayer opening (Giáo đầu) from the official
 * 'Các Giờ Kinh Phụng Vụ' PDF archive, with standard liturgical translations for other languages.
 */
export function buildMiddayGiaoDauBlocksByLang(
  season?: LiturgicalSeasonCode
): Record<string, StructuredLiturgyBlock[]> {
  const omitAlleluia = season === 'LENT' || season === 'TRIDUUM';
  return {
    vi: [
      {
        type: 'response',
        role: 'PRESIDER',
        leader: 'Lạy Chúa Trời, xin tới giúp con.',
        people: [
          'Muôn lạy Chúa xin mau phù trợ.',
          'Vinh danh Chúa Cha và Chúa Con cùng vinh danh Thánh Thần Thiên Chúa.',
          omitAlleluia
            ? 'Tự muôn đời và chính hiện nay, luôn mãi đến thiên thu vạn đại. Amen.'
            : 'Tự muôn đời và chính hiện nay, luôn mãi đến thiên thu vạn đại. Amen. Halêluia.',
        ].join('\n'),
      },
    ],
    en: [
      {
        type: 'response',
        role: 'PRESIDER',
        leader: 'God, come to my assistance.',
        people: [
          'Lord, make haste to help me.',
          'Glory to the Father, and to the Son, and to the Holy Spirit:',
          omitAlleluia
            ? 'as it was in the beginning, is now, and will be for ever. Amen.'
            : 'as it was in the beginning, is now, and will be for ever. Amen. Alleluia.',
        ].join('\n'),
      },
    ],
    fr: [
      {
        type: 'response',
        role: 'PRESIDER',
        leader: 'Dieu, viens à mon aide.',
        people: [
          'Seigneur, à notre secours.',
          'Gloire au Père, et au Fils, et au Saint-Esprit,',
          omitAlleluia
            ? 'au Dieu qui est, qui était et qui vient, pour les siècles des siècles. Amen.'
            : 'au Dieu qui est, qui était et qui vient, pour les siècles des siècles. Amen. Alléluia.',
        ].join('\n'),
      },
    ],
    es: [
      {
        type: 'response',
        role: 'PRESIDER',
        leader: 'Dios mío, ven en mi auxilio.',
        people: [
          'Señor, date prisa en socorrerme.',
          'Gloria al Padre, y al Hijo, y al Espíritu Santo.',
          omitAlleluia
            ? 'Como era en el principio, ahora y siempre, por los siglos de los siglos. Amén.'
            : 'Como era en el principio, ahora y siempre, por los siglos de los siglos. Amén. Aleluya.',
        ].join('\n'),
      },
    ],
    it: [
      {
        type: 'response',
        role: 'PRESIDER',
        leader: 'O Dio, vieni a salvarmi.',
        people: [
          'Signore, vieni presto in mio aiuto.',
          'Gloria al Padre e al Figlio e allo Spirito Santo.',
          omitAlleluia
            ? 'Come era nel principio, e ora e sempre nei secoli dei secoli. Amen.'
            : 'Come era nel principio, e ora e sempre nei secoli dei secoli. Amen. Alleluia.',
        ].join('\n'),
      },
    ],
  };
}

export const MIDDAY_GIAO_DAU_BLOCKS_BY_LANG: Record<string, StructuredLiturgyBlock[]> =
  buildMiddayGiaoDauBlocksByLang();

export const MIDDAY_GIAO_DAU_TITLE_BY_LANG: Record<string, string> = {
  vi: 'Giáo đầu',
  en: 'Introduction',
  fr: 'Introduction',
  es: 'Introducción',
  it: 'Introduzione',
};

/**
 * 100% verbatim Vietnamese Midday Hymns for Terce (Giờ Ba), Sext (Giờ Sáu),
 * and None (Giờ Chín) from the official 'Các Giờ Kinh Phụng Vụ' PDF archive.
 */
export const MIDDAY_HYMNS_BY_HOUR: Record<
  MiddayHourKey,
  {
    titleByLang: Record<string, string>;
    blocksVi: StructuredLiturgyBlock[];
    blocksEn: StructuredLiturgyBlock[];
  }
> = {
  MIDDAY_TERCE: {
    titleByLang: {
      vi: 'Thánh thi · Giờ Ba',
      en: 'Hymn · Terce',
      fr: 'Hymne · Tierce',
      es: 'Himno · Tercia',
      it: 'Inno · Ora Terza',
    },
    blocksVi: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Lúc này đây, lạy Thần Linh cực thánh,',
          'Dủ tình thương, xin ngự đến tâm hồn,',
          'Cùng Chúa Cha và hợp với Chúa Con',
          'Tỏa bao la rạng ngời muôn ánh sáng.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Để chúng con, trong lòng như ngoài miệng',
          'Trót cuộc đời, cùng trót cả tấm thân',
          'Bừng cháy lên lửa yêu Chúa vô ngần',
          'Mà sưởi ấm tha nhân bằng thương mến.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Xin nhận lời, muôn lạy Chúa toàn năng,',
          'Cậy nhờ Đức Kitô, Con Một Chúa,',
          'Đấng trị vì cùng với Chúa Thánh Thần',
          'Tự ngàn xưa tới muôn đời muôn thuở.',
        ],
      },
    ],
    blocksEn: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Come, Holy Spirit, ever one',
          'With God the Father and the Son;',
          'It is the hour, our souls possess',
          'With your full flood of holiness.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Let flesh, and heart, and lips, and mind',
          'Sound forth our witness to mankind;',
          'And love light up our mortal frame',
          'Till others catch the living flame.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Now to the Father, to the Son,',
          'And to the Spirit, Three in One,',
          'Be praise and thanks and glory given',
          'By men on earth, by saints in heaven.',
        ],
      },
    ],
  },
  MIDDAY_SEXT: {
    titleByLang: {
      vi: 'Thánh thi · Giờ Sáu',
      en: 'Hymn · Sext',
      fr: 'Hymne · Sexte',
      es: 'Himno · Sexta',
      it: 'Inno · Ora Sesta',
    },
    blocksVi: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Ngày tới lúc thật huy hoàng rực rỡ,',
          'Khắp địa cầu tràn ngập ánh thiều quang,',
          'Đoàn chúng con phủ phục trước ngai vàng',
          'Thờ lạy Chúa, Đấng Toàn Năng cao cả.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Xin dập tắt những đam mê tội lỗi,',
          'Lửa giận hờn còn nung nấu tâm can,',
          'Cho bác ái thành mưa sa tưới gội',
          'Lòng chúng con hoa thắm nở bình an.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Xin nhận lời, muôn lạy Chúa toàn năng,',
          'Cậy nhờ Đức Kitô, Con Một Chúa,',
          'Đấng trị vì cùng với Chúa Thánh Thần',
          'Tự ngàn xưa tới muôn đời muôn thuở.',
        ],
      },
    ],
    blocksEn: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'O God of truth, O Lord of might,',
          'Who order time and change aright,',
          'Arraying splendor in the sky',
          'And setting noonday light on high:',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Extinguish strife’s consuming fire,',
          'Remove the heat of ill desire,',
          'Give health and strength to flesh and frame,',
          'And keep our hearts in peace aflame.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Almighty Father, hear our cry',
          'Through Jesus Christ our Lord most high,',
          'Who with the Spirit ever reigns',
          'One God while endless time remains.',
        ],
      },
    ],
  },
  MIDDAY_NONE: {
    titleByLang: {
      vi: 'Thánh thi · Giờ Chín',
      en: 'Hymn · None',
      fr: 'Hymne · None',
      es: 'Himno · Nona',
      it: 'Inno · Ora Nona',
    },
    blocksVi: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Lạy Thiên Chúa, Đấng thường hằng bất biến,',
          'Ngài nắm quyền làm bá chủ thời gian,',
          'Ngày đã xế, bóng chiều vàng ẩn hiện,',
          'Xin chở che hồn xác mãi vẹn toàn.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Cho chúng con hưởng nguồn sống vô biên',
          'Và tuổi thọ không nhuốm màu đen tối,',
          'Mong chờ Chúa, một mai khi trở lại',
          'Dẫn vào nơi đầy ánh sáng diệu huyền.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Xin nhận lời, muôn lạy Chúa toàn năng,',
          'Cậy nhờ Đức Kitô, Con Một Chúa,',
          'Đấng trị vì cùng với Chúa Thánh Thần',
          'Tự ngàn xưa tới muôn đời muôn thuở.',
        ],
      },
    ],
    blocksEn: [
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'O God, creation’s secret force,',
          'Yourself unmoved, all motion’s source,',
          'Who from the morn till evening’s ray',
          'Through all its changes guide the day:',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Grant us, when this short life is past,',
          'The glorious evening that shall last;',
          'That by a holy death attained,',
          'Eternal glory may be gained.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Almighty Father, hear our cry',
          'Through Jesus Christ our Lord most high,',
          'Who with the Spirit ever reigns',
          'One God while endless time remains.',
        ],
      },
    ],
  },
};

/**
 * Verbatim Advent Midday Hymn (Giờ Ba, Giờ Sáu, Giờ Chín) — Các Giờ Kinh Phụng Vụ (HĐGMVN / kpv.vn).
 * Certum tenentes ordinem.
 */
export const ADVENT_MIDDAY_HYMN_STANZAS: readonly (readonly string[])[] = [
  [
    'Vòng luân chuyển thời gian tuyệt mỹ',
    'Nâng lời thơ hoan hỷ vang vang,',
    'Giờ đây mừng hát nhịp nhàng',
    'Ba Ngôi diễm phúc toàn năng thường tồn.',
  ],
  [
    'Xin gìn giữ đoàn con muôn thuở',
    'Nên đền đài của Chúa Thánh Linh:',
    'Xưa kia Người đổ ân tình',
    'Xuống trên toàn thể môn sinh hợp đoàn.',
  ],
  [
    'Đây là lúc thời gian diễn biến',
    'Hoá Công còn tô điểm thêm tươi,',
    'Huy hoàng một giải đất trời,',
    'Ấy là phần thưởng cho đời mai sau.',
  ],
  [
    'Dâng Thánh Phụ tối cao hằng hữu,',
    'Cùng Chúa Con, Đấng cứu gian trần,',
    'Thánh Thần, mạch suối hồng ân,',
    'Muôn lời ca tụng, thần dân chúc mừng.',
  ],
];

/**
 * Verbatim Christmas Season Midday Hymn (Giờ Ba, Giờ Sáu, Giờ Chín) — Các Giờ Kinh Phụng Vụ (HĐGMVN).
 * A solis ortus cardine (Đông đoài nam bắc trong bốn cõi), used from Christmas Day through Baptism of the Lord.
 */
export const CHRISTMAS_MIDDAY_HYMN_STANZAS: readonly (readonly string[])[] = [
  [
    'Đông đoài nam bắc trong bốn cõi,',
    'Lời ca vang dội khắp gần xa:',
    'Kitô Thiên Tử nay giáng thế,',
    'Làm con Trinh Nữ Maria.',
  ],
  [
    'Đấng đã tạo thành nên thế giới,',
    'Đành mang thân phận kẻ tôi đòi,',
    'Một mai cứu khỏi vòng hư hoại,',
    'Con người hèn mọn ấy chúng tôi.',
  ],
  [
    'Rộn rã tưng bừng đoàn thiên sứ',
    'Dâng Chúa lời ca tận thinh không,',
    'Đây Ngôi Chúa Tể đây Mục Tử,',
    'Thương tỏ mình ra với mục đồng.',
  ],
  [
    'Muôn tiếng ngợi khen dâng kính Chúa',
    'Giáng trần sinh bởi Mẹ Đồng Trinh,',
    'Ngài cùng Thánh Linh và Thánh Phụ',
    'Thiên thu hiển trị cõi thiên đình.',
  ],
];

/**
 * Verbatim Lent & Triduum Midday Hymn (Giờ Ba, Giờ Sáu, Giờ Chín) — Các Giờ Kinh Phụng Vụ (HĐGMVN).
 * Qua Christus hora sitiit.
 */
export const LENT_MIDDAY_HYMN_STANZAS: readonly (readonly string[])[] = [
  [
    'Trưa hôm ấy chịu khổ hình thập tự,',
    'Chúa kêu rằng "khát nước", thảm sầu thay!',
    'Xin cho con ca tụng Chúa giờ này,',
    'Biết khát vọng ơn Ngài công chính hóa.',
  ],
  [
    'Ôi lạy Chúa, con thấy mình đói lả,',
    'Chỉ có Ngài làm no thỏa được thôi,',
    'Tội lỗi xưa, con hối hận lắm rồi,',
    'Chỉ ao ước trở nên người đức hạnh.',
  ],
  [
    'Vừa ngâm ngợi vừa đợi trông ơn thánh,',
    'Nguồn mạch Thánh Linh đổ xuống tràn trề,',
    'Cho xác thịt này dịu lửa đam mê,',
    'Còn tâm trí lạnh lùng mau ấm lại.',
  ],
  [
    'Con phủ phục xin Ba Ngôi từ ái,',
    'Là Chúa Cha, Thánh Tử với Thánh Thần,',
    'Tự cõi trời thương mở lượng khoan nhân,',
    'Ban hồng phúc như lòng con cầu khẩn.',
  ],
];

/**
 * Verbatim Easter Midday Hymn (Giờ Ba, Giờ Sáu, Giờ Chín) — Các Giờ Kinh Phụng Vụ (HĐGMVN).
 */
export const EASTER_MIDDAY_HYMN_STANZAS: readonly (readonly string[])[] = [
  [
    'Đây giờ phút chói lòa rực rỡ,',
    'Khiến mây mù thập giá bay tan,',
    'Tối tăm biến khỏi trần hoàn,',
    'Vầng ô sáng chói như mang cẩm bào.',
  ],
  [
    'Chính là lúc Chúa vào âm phủ,',
    'Diệt ma vương phá vỡ ngục tù.',
    'Vong nhân được trả tự do,',
    'Hân hoan chỗi dậy đội mồ bước ra.',
  ],
  [
    'Tử thần diệt ắt là thế giới',
    'Sẽ hoàn toàn đổi mới từ đây,',
    'Cuộc đời vinh phúc mai ngày',
    'Đoàn con tin tưởng phút giây không ngừng.',
  ],
  [
    'Muôn lạy Chúa oai phong vĩ đại,',
    'Đấng lừng danh đánh bại tử thần,',
    'Ngàn đời hiển trị muôn dân,',
    'Cùng Ngôi Thánh Phụ Thánh Thần quang vinh.',
  ],
];

function stanzasToHymnBlocks(stanzas: readonly (readonly string[])[]): StructuredLiturgyBlock[] {
  return stanzas.map((lines, idx) => ({
    type: 'verse',
    role: idx % 2 === 0 ? 'CHOIR_1' : 'CHOIR_2',
    stanza: idx + 1,
    lines: [...lines],
  }));
}

const ADVENT_MIDDAY_HYMN_BLOCKS_EN: StructuredLiturgyBlock[] = [
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 1,
    lines: [
      'Keeping the appointed order of the hours,',
      'Let us raise our joyful song of praise,',
      'Singing in harmony to the Blessed Trinity,',
      'Almighty and eternal God.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 2,
    lines: [
      'Preserve us forever, O Lord,',
      'As the living temple of the Holy Spirit,',
      'Who of old poured forth his grace',
      'Upon the gathered company of the disciples.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 3,
    lines: [
      'Now as the course of time unfolds,',
      'Our Creator renews and adorns all things,',
      'Filling heaven and earth with splendor,',
      'The pledge of our eternal reward.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 4,
    lines: [
      'Glory be to the Father most high and eternal,',
      'To the Son, Savior of the world,',
      'And to the Spirit, fountain of grace,',
      'Now and through all ages. Amen.',
    ],
  },
];

const CHRISTMAS_MIDDAY_HYMN_BLOCKS_EN: StructuredLiturgyBlock[] = [
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 1,
    lines: [
      'From east to west, from shore to shore,',
      'Let every heart awake and sing',
      'The holy Child whom Mary bore,',
      'The Christ, the everlasting King.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 2,
    lines: [
      'Behold, the world’s Creator wears',
      'The form and fashion of a slave;',
      'Our very flesh our Maker shares,',
      'His fallen creature, man, to save.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 3,
    lines: [
      'The angels sang, the shepherds heard,',
      'And gladness filled the midnight sky;',
      'The Shepherd-King, the eternal Word,',
      'Revealed his glory from on high.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 4,
    lines: [
      'All glory for this blessed morn',
      'To God the Father ever be;',
      'All praise to you, O Virgin-born,',
      'All praise, O Holy Ghost, to thee.',
    ],
  },
];

const LENT_MIDDAY_HYMN_BLOCKS_EN: StructuredLiturgyBlock[] = [
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 1,
    lines: [
      'At this midday hour upon the Cross,',
      'Christ cried out in thirst and sorrow;',
      'Grant us, Lord, as we sing your praise,',
      'To hunger and thirst for your righteousness.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 2,
    lines: [
      'Lord, our souls grow faint with hunger,',
      'You alone can satisfy our deepest need;',
      'Repentant of our former sins,',
      'We long to walk in holiness and grace.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 3,
    lines: [
      'Singing your praise, we await your Spirit,',
      'Fountain of grace poured out abundantly,',
      'To cool the fever of unruly passion',
      'And kindle warmth in hearts grown cold.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 4,
    lines: [
      'Bowing low before the merciful Trinity,',
      'Father, Son, and Holy Spirit,',
      'From heaven pour forth your compassion',
      'And grant the blessings we implore.',
    ],
  },
];

const EASTER_MIDDAY_HYMN_BLOCKS_EN: StructuredLiturgyBlock[] = [
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 1,
    lines: [
      'Behold the radiant, resplendent hour',
      'That scatters every shadow of the Cross;',
      'Darkness flees from all the earth,',
      'And the sun shines forth in royal splendor.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 2,
    lines: [
      'This is the hour when Christ descended,',
      'Conquered the foe, and shattered death’s prison;',
      'The captives were set free,',
      'Rising in joy from the tomb.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 3,
    lines: [
      'With death destroyed, all creation',
      'Is made entirely new from this day forth;',
      'In the blessed life to come',
      'We place our unceasing trust.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 4,
    lines: [
      'O mighty and glorious Lord,',
      'Renowned Conqueror of death,',
      'Reign forever over all peoples',
      'With the Father and the Holy Spirit.',
    ],
  },
];

const SPECIAL_MIDDAY_HYMN_SEASONS = new Set<string>([
  'ADVENT',
  'LENT',
  'TRIDUUM',
  'EASTER',
]);

const ORDINARY_TIME_MIDDAY_HYMN_RE =
  /lúc\s+này\s+đây,\s*lạy\s+thần\s+linh\s+cực\s+thánh|ngày\s+tới\s+lúc\s+thật\s+huy\s+hoàng\s+rực\s+rỡ|lạy\s+thiên\s+chúa,\s*đấng\s+thường\s+hằng\s+bất\s+biến/i;

const MISPLACED_SEASONAL_MIDDAY_HYMN_RE =
  /vòng\s+luân\s+chuyển\s+thời\s+gian\s+tuyệt\s+mỹ|đông\s+đoài\s+nam\s+bắc\s+trong\s+bốn\s+cõi/i;

/**
 * Per canonical HĐGMVN Các Giờ Kinh Phụng Vụ (kpv.vn):
 * - Advent uses the special Midday hymn ("Vòng luân chuyển thời gian tuyệt mỹ...")
 *   ONLY during Dec 17–24 (Tuần Bát Nhật Chuẩn Bị Lễ Giáng Sinh).
 * - Early Advent (before Dec 17) AND the entire Christmas Season (Dec 25 through
 *   Baptism of the Lord) use the 3 standard Midday hymns (Giờ Ba / Giờ Sáu / Giờ Chín).
 */
export function isLateAdventMiddayDate(dateISO?: string): boolean {
  if (!dateISO) return true;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateISO.trim());
  if (!match) return true;
  const month = Number(match[2]);
  const day = Number(match[3]);
  return month === 12 && day >= 17 && day <= 24;
}

export function isSpecialSeasonForMiddayHymn(
  season?: LiturgicalSeasonCode | string,
  dateISO?: string
): boolean {
  if (!season) return false;
  const norm = String(season).toUpperCase();
  if (norm === 'CHRISTMAS') return false;
  if (norm === 'ADVENT') return isLateAdventMiddayDate(dateISO);
  return SPECIAL_MIDDAY_HYMN_SEASONS.has(norm);
}

/**
 * Checks whether a hymn block list contains one of the 3 Ordinary Time default Midday Hymns
 * (Terce: "Lúc này đây...", Sext: "Ngày tới lúc thật huy hoàng rực rỡ...", None: "Lạy Thiên Chúa, Đấng thường hằng bất biến...").
 */
export function isOrdinaryTimeMiddayHymnBlocks(blocks: StructuredLiturgyBlock[]): boolean {
  if (!Array.isArray(blocks) || blocks.length === 0) return false;
  const joined = blocks
    .flatMap((b) => (Array.isArray(b?.lines) ? b.lines : b?.text ? [b.text] : []))
    .join(' ');
  return ORDINARY_TIME_MIDDAY_HYMN_RE.test(joined);
}

function isMisplacedSeasonalMiddayHymnBlocks(blocks: StructuredLiturgyBlock[]): boolean {
  if (!Array.isArray(blocks) || blocks.length === 0) return false;
  const joined = blocks
    .flatMap((b) => (Array.isArray(b?.lines) ? b.lines : b?.text ? [b.text] : []))
    .join(' ');
  return MISPLACED_SEASONAL_MIDDAY_HYMN_RE.test(joined);
}

/**
 * Resolves the canonical Midday Hymn for a given hour, liturgical season, and date (KPV / HĐGMVN):
 * - Late Advent (`ADVENT` on Dec 17–24) -> "Vòng luân chuyển thời gian tuyệt mỹ..."
 * - Early Advent (`ADVENT` before Dec 17) & entire Christmas Season (`CHRISTMAS`) -> Standard Midday hymns by hour
 * - `LENT`, `TRIDUUM`, `EASTER` -> Seasonal Midday Hymn
 * - Ordinary Time (`ORDINARY_1`, `ORDINARY_2`, or omitted) -> Standard Midday hymn by hour.
 */
export function resolveMiddayHymnForSeason(
  activeHour: MiddayHourKey,
  season?: LiturgicalSeasonCode | string,
  dateISO?: string
): {
  titleByLang: Record<string, string>;
  blocksVi: StructuredLiturgyBlock[];
  blocksEn: StructuredLiturgyBlock[];
} {
  const base = MIDDAY_HYMNS_BY_HOUR[activeHour];
  const normSeason = String(season ?? '').toUpperCase();

  if (normSeason === 'ADVENT' && isLateAdventMiddayDate(dateISO)) {
    return {
      titleByLang: base.titleByLang,
      blocksVi: stanzasToHymnBlocks(ADVENT_MIDDAY_HYMN_STANZAS),
      blocksEn: ADVENT_MIDDAY_HYMN_BLOCKS_EN.map((b) => ({
        ...b,
        lines: b.lines ? [...b.lines] : undefined,
      })),
    };
  }

  if (normSeason === 'LENT' || normSeason === 'TRIDUUM') {
    return {
      titleByLang: base.titleByLang,
      blocksVi: stanzasToHymnBlocks(LENT_MIDDAY_HYMN_STANZAS),
      blocksEn: LENT_MIDDAY_HYMN_BLOCKS_EN.map((b) => ({
        ...b,
        lines: b.lines ? [...b.lines] : undefined,
      })),
    };
  }

  if (normSeason === 'EASTER') {
    return {
      titleByLang: base.titleByLang,
      blocksVi: stanzasToHymnBlocks(EASTER_MIDDAY_HYMN_STANZAS),
      blocksEn: EASTER_MIDDAY_HYMN_BLOCKS_EN.map((b) => ({
        ...b,
        lines: b.lines ? [...b.lines] : undefined,
      })),
    };
  }

  return base;
}

/**
 * 100% verbatim Vietnamese Night Prayer (Compline) Hymns from the official
 * 'Các Giờ Kinh Phụng Vụ' PDF archive (compline.json):
 *  - Option 1 & Option 2: Outside Easter Season ("chọn một trong hai bài sau đây")
 *  - Easter Option: Mùa Phục Sinh
 */
export const COMPLINE_HYMNS: Record<ComplineHymnId, ComplineHymnDef> = {
  '1': {
    id: '1',
    shortLabelByLang: {
      vi: 'Bài 1 · Đêm tối xuống dần',
      en: 'Hymn 1 · Te lucis ante terminum',
      fr: 'Hymne 1 · Avant la fin du jour',
      es: 'Himno 1 · Te lucis ante terminum',
      it: 'Inno 1 · Te lucis ante terminum',
    },
    subtitleByLang: {
      vi: 'Ngoài Mùa Phục Sinh',
      en: 'Outside Easter Time',
      fr: 'Hors Temps Pascal',
      es: 'Fuera de Pascua',
      it: 'Fuori del Tempo Pasquale',
    },
    blocksVi: [
      {
        type: 'rubric',
        label: 'EPIGRAPH',
        lines: ['Ngoài Mùa Phục Sinh · Bài 1'],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Đêm tối xuống dần trên cõi thế,',
          'Đoàn con chạy đến Chúa càn khôn,',
          'Ngàn muôn ơn thánh xin đổ xuống',
          'Giữ gìn chúng con cả xác hồn.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Mơ thấy Chúa Trời: lòng nguyện ước',
          'Thầm mong cảm nghiệm lúc ngủ ngon,',
          'Vầng Đông lấp ló chân trời thẳm',
          'Sẽ hát mừng Ngài khúc nhặt khoan.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Ban xuống chuỗi ngày đầy sức sống',
          'Bồi thêm sinh khí kẻo tàn phai,',
          'Chập chờn bóng tối gieo sợ hãi,',
          'Xin hãy đốt lên lửa sáng ngời.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'Đồng thanh ca tụng Cha hằng hữu,',
          'Và Thánh Tử Ngài, Đấng Phục Sinh,',
          'Thần Linh thánh ái, ơn phù trợ,',
          'Muôn thuở ngàn đời mãi hiển vinh.',
        ],
      },
      {
        type: 'rubric',
        label: 'NOTE',
        text: '(Có thể thay thế thánh thi bằng một bài hát thích hợp)',
      },
    ],
  },
  '2': {
    id: '2',
    shortLabelByLang: {
      vi: 'Bài 2 · Chúa Kitô Ánh Sáng',
      en: 'Hymn 2 · Christe, qui, splendor et dies',
      fr: 'Hymne 2 · Christ, splendeur du jour',
      es: 'Himno 2 · Cristo, luz y día',
      it: 'Inno 2 · Cristo, luce del giorno',
    },
    subtitleByLang: {
      vi: 'Ngoài Mùa Phục Sinh',
      en: 'Outside Easter Time',
      fr: 'Hors Temps Pascal',
      es: 'Fuera de Pascua',
      it: 'Fuori del Tempo Pasquale',
    },
    blocksVi: [
      {
        type: 'rubric',
        label: 'EPIGRAPH',
        lines: ['Ngoài Mùa Phục Sinh · Bài 2'],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Muôn lạy Chúa Kitô Ánh Sáng',
          'Bừng lên cho khuất dạng đêm đen,',
          'Hào quang muôn thuở diệu huyền',
          'Soi đường tín hữu đi trên cõi đời.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Cúi xin Đấng tuyệt vời thánh thiện',
          'Lắng nghe lời khấn nguyện nài van,',
          'Thương ban giấc ngủ yên hàn',
          'Được kề bên Chúa an toàn thong dong.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Dầu mắt ngủ nhưng lòng vẫn thức,',
          'Vẫn tin yêu một mực chân tình,',
          'Xin giơ tay hữu uy linh',
          'Như đồn bảo vệ, như thành chở che.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'Cúi xin Đấng phù trì đoái đến',
          'Ngăn chước thù độc hiểm gớm ghê,',
          'Giữ đoàn con cả đôi bề,',
          'Máu Ngài tuôn đổ chuộc về thuở xưa.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 5,
        lines: [
          'Chúa Kitô là Vua nhân ái',
          'Kính dâng Ngài cùng với Chúa Cha,',
          'Hiệp cùng Thiên Chúa Ngôi Ba',
          'Ngàn muôn phước cả vinh hoa đời đời.',
        ],
      },
      {
        type: 'rubric',
        label: 'NOTE',
        text: '(Có thể thay thế thánh thi bằng một bài hát thích hợp)',
      },
    ],
  },
  easter: {
    id: 'easter',
    shortLabelByLang: {
      vi: 'Mùa Phục Sinh · Ngôi Lời',
      en: 'Easter · Jesu, redemptor saeculi',
      fr: 'Temps Pascal · Verbe du Père',
      es: 'Pascua · Verbo del Padre',
      it: 'Tempo Pasquale · Verbo del Padre',
    },
    subtitleByLang: {
      vi: 'Mùa Phục Sinh',
      en: 'Easter Season',
      fr: 'Temps Pascal',
      es: 'Tiempo Pascual',
      it: 'Tempo di Pasqua',
    },
    blocksVi: [
      {
        type: 'rubric',
        label: 'EPIGRAPH',
        lines: ['Mùa Phục Sinh'],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Ngôi Lời Thánh Phụ quang vinh,',
          'Ngài là chính Vị Cứu Tinh gian trần,',
          'Nguyện cầu Ánh Sáng muôn dân',
          'Canh phòng giấc ngủ cho đoàn con đây.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Ngài ra định luật an bài',
          'Năm canh sáu khắc đổi thay tuyệt vời,',
          'Chúng con mệt mỏi rã rời,',
          'Một đêm an nghỉ xin bồi dưỡng cho.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Âm ty Ngài đã phá xưa,',
          'Nay xin cứu khỏi ác thù hiểm nguy,',
          'Kẻo đoàn con Chúa hư đi,',
          'Uổng công giá máu chuộc về bấy nay.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'Vậy dầu cho xác thân này',
          'Đêm khuya giấc điệp mê say nặng nề,',
          'Thì lòng trí vẫn một bề',
          'Cùng Ngài gắn bó như quỳ hướng dương.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 5,
        lines: [
          'Ngợi khen Vua Cả thiên đường',
          'Lừng danh đánh bại ma vương tử thần,',
          'Ngàn đời hiển trị muôn dân',
          'Cùng Ngôi Thánh Phụ Thánh Thần quang vinh.',
        ],
      },
      {
        type: 'rubric',
        label: 'NOTE',
        text: '(Có thể thay thế thánh thi bằng một bài hát thích hợp)',
      },
    ],
  },
};

export const COMPLINE_HYMN_ORDER: ComplineHymnId[] = ['1', '2', 'easter'];

/**
 * 100% verbatim Vietnamese Marian Antiphons (Ca vãn kính Đức Mẹ) from the official
 * 'Các Giờ Kinh Phụng Vụ' PDF archive (compline.json), formatted into clean poetic stanzas
 * so readers choose 1 of the 5 Marian antiphons to pray at the conclusion of Night Prayer.
 */
export const COMPLINE_MARIAN_ANTIPHONS: Record<ComplineMarianId, ComplineMarianDef> = {
  salve: {
    id: 'salve',
    latinTitle: 'Salve Regina',
    shortLabelByLang: {
      vi: '1. Kính chào Đức Nữ Vương',
      en: '1. Salve Regina',
      fr: '1. Salve Regina',
      es: '1. Salve Regina',
      it: '1. Salve Regina',
    },
    seasonHintByLang: {
      vi: 'Salve Regina',
      en: 'Hail, Holy Queen',
      fr: 'Salve Regina',
      es: 'Salve Regina',
      it: 'Salve Regina',
    },
    blocksVi: [
      {
        type: 'rubric',
        label: 'EPIGRAPH',
        lines: ['1. Kính chào Đức Nữ Vương (Salve Regina)'],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Kính chào Đức Nữ Vương,',
          'Bà là Mẹ xót thương,',
          'Ngọt ngào cho cuộc sống,',
          'Kính chào Lẽ Cậy Trông!',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Này con cháu E-và',
          'Thân phận người lưu lạc,',
          'Chúng con ngửa trông Bà,',
          'Kêu Bà mà khóc lóc,',
          'Than thở với rên la',
          'Trong lũng đầy nước mắt.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Bà là Nữ Trạng Sư,',
          'Nguyện đưa mắt nhân từ,',
          'Phía đoàn con đoái lại;',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'Và sau đời khổ ải,',
          'Xin Bà khứng tỏ ra',
          'Cho đoàn con được thấy',
          'Quả phúc bởi lòng Bà:',
          'Đức Giê-su khả ái.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 5,
        lines: [
          'Ôi lượng cả khoan hồng,',
          'Ôi tấm lòng xót thương,',
          'Ôi dịu hiền nhân hậu,',
          'Trinh Nữ Ma-ri-a.',
        ],
      },
    ],
  },
  alma: {
    id: 'alma',
    latinTitle: 'Alma Redemptoris',
    shortLabelByLang: {
      vi: '2. Lạy Mẫu Nghi cao cả',
      en: '2. Alma Redemptoris',
      fr: '2. Alma Redemptoris',
      es: '2. Alma Redemptoris',
      it: '2. Alma Redemptoris',
    },
    seasonHintByLang: {
      vi: 'Alma Redemptoris',
      en: 'Alma Redemptoris',
      fr: 'Alma Redemptoris',
      es: 'Alma Redemptoris',
      it: 'Alma Redemptoris',
    },
    blocksVi: [
      {
        type: 'rubric',
        label: 'EPIGRAPH',
        lines: ['2. Lạy Mẫu Nghi cao cả (Alma Redemptoris) · Mùa Vọng & Mùa Giáng Sinh'],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Lạy Mẫu Nghi cao cả,',
          'Sinh dưỡng Chúa cứu đời',
          'Là Cửa Trời rộng mở',
          'Ngôi Sao Biển rạng ngời.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Xin Mẹ thương cứu trợ',
          'Kẻ lỡ bước sa chân',
          'Đang tìm tay nâng đỡ',
          'Mà cải quá tự tân.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Mẹ sinh Chúa Thiên Đình,',
          'Đấng tạo thành nên Mẹ,',
          'Trước sau vẫn khiết trinh,',
          'Ôi lạ lùng khôn ví!',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 4,
        lines: [
          'Gáp-ri-en mừng hát,',
          'xin Mẹ nhận lời chào,',
          'Và dủ tình thương xót',
          'Đoàn tội lỗi quỳ tâu.',
        ],
      },
    ],
  },
  ave: {
    id: 'ave',
    latinTitle: 'Ave Regina Caelorum',
    shortLabelByLang: {
      vi: '3. Kính lạy Bà, Vị Nữ Hoàng',
      en: '3. Ave Regina Caelorum',
      fr: '3. Ave Regina Caelorum',
      es: '3. Ave Regina Caelorum',
      it: '3. Ave Regina Caelorum',
    },
    seasonHintByLang: {
      vi: 'Ave Regina Caelorum',
      en: 'Ave Regina Caelorum',
      fr: 'Ave Regina Caelorum',
      es: 'Ave Regina Caelorum',
      it: 'Ave Regina Caelorum',
    },
    blocksVi: [
      {
        type: 'rubric',
        label: 'EPIGRAPH',
        lines: ['3. Kính lạy Bà, Vị Nữ Hoàng Thiên Quốc (Ave Regina Caelorum)'],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Kính lạy Bà, vị Nữ Hoàng Thiên Quốc,',
          'Lạy Nữ Vương trên chính phẩm thiên thần,',
          'Là Cội Thiêng là Cửa Trời vinh phúc',
          'Đem Vầng Hồng rực rỡ xuống trần gian.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Mừng vui lên, mừng vui lên Trinh Nữ,',
          'Bà hiển vinh, Bà diễm lệ khôn tày.',
          'Bên tòa Chúa Ki-tô, Ngôi Thánh Tử,',
          'Cúi lạy Bà, xin nguyện giúp cầu thay.',
        ],
      },
    ],
  },
  'sub-tuum': {
    id: 'sub-tuum',
    latinTitle: 'Sub tuum praesidium',
    shortLabelByLang: {
      vi: '4. Lạy Đức Mẹ Chúa Trời',
      en: '4. Sub tuum praesidium',
      fr: '4. Sub tuum praesidium',
      es: '4. Sub tuum praesidium',
      it: '4. Sub tuum praesidium',
    },
    seasonHintByLang: {
      vi: 'Sub tuum praesidium',
      en: 'Sub tuum praesidium',
      fr: 'Sub tuum praesidium',
      es: 'Sub tuum praesidium',
      it: 'Sub tuum praesidium',
    },
    blocksVi: [
      {
        type: 'rubric',
        label: 'EPIGRAPH',
        lines: ['4. Lạy Đức Mẹ Chúa Trời (Sub tuum praesidium)'],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Lạy Đức Mẹ Chúa Trời,',
          'Ngài xiết bao thánh thiện,',
          'Này chúng con chạy đến',
          'Tìm nương ẩn nơi Ngài.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Lúc sa vòng gian khổ,',
          'Khi gặp cảnh phong trần,',
          'Lời con cái nài van,',
          'Xin Mẹ đừng chê bỏ.',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 3,
        lines: [
          'Nhưng xin hằng giải thoát',
          'Khỏi ngàn nỗi hiểm nguy,',
          'Ôi vinh diệu ai bì',
          'Trinh Nữ đầy ơn phước!',
        ],
      },
    ],
  },
  regina: {
    id: 'regina',
    latinTitle: 'Regina Caeli',
    shortLabelByLang: {
      vi: '5. Mừng vui lên (Mùa Phục Sinh)',
      en: '5. Regina Caeli (Easter)',
      fr: '5. Regina Caeli (Pâques)',
      es: '5. Regina Caeli (Pascua)',
      it: '5. Regina Caeli (Pasqua)',
    },
    seasonHintByLang: {
      vi: 'Regina Caeli',
      en: 'Regina Caeli',
      fr: 'Regina Caeli',
      es: 'Regina Caeli',
      it: 'Regina Caeli',
    },
    blocksVi: [
      {
        type: 'rubric',
        label: 'EPIGRAPH',
        lines: ['5. Mừng vui lên, lạy Nữ Hoàng Thiên Quốc (Regina caeli) · Mùa Phục Sinh'],
      },
      {
        type: 'verse',
        role: 'CHOIR_1',
        stanza: 1,
        lines: [
          'Mừng vui lên, lạy Nữ Hoàng Thiên Quốc',
          'Ha-lê-lui-a!',
          'Vì Thánh Tử Bà được phúc cưu mang',
          'Ha-lê-lui-a!',
        ],
      },
      {
        type: 'verse',
        role: 'CHOIR_2',
        stanza: 2,
        lines: [
          'Đã phục sinh như lời Người phán trước',
          'Ha-lê-lui-a!',
          'Cầu Chúa cho đoàn con, lạy Nữ Hoàng',
          'Ha-lê-lui-a!',
        ],
      },
    ],
  },
};

export const COMPLINE_MARIAN_ORDER: ComplineMarianId[] = [
  'salve',
  'alma',
  'ave',
  'sub-tuum',
  'regina',
];

export const COMPLINE_MARIAN_SECTION_TITLE_BY_LANG: Record<string, string> = {
  vi: 'Ca vãn kính Đức Mẹ',
  en: 'Marian Antiphon',
  fr: 'Antienne mariale',
  es: 'Antífona mariana',
  it: 'Antifona mariana',
};

/** Returns the traditional liturgical Marian Antiphon for the active season. */
export function getDefaultComplineMarianId(
  season: LiturgicalSeasonCode | undefined
): ComplineMarianId {
  if (season === 'EASTER') return 'regina';
  if (season === 'ADVENT' || season === 'CHRISTMAS') return 'alma';
  if (season === 'LENT' || season === 'TRIDUUM') return 'ave';
  return 'salve';
}

/**
 * Clean line-by-line Vietnamese Night Prayer Short Responsory (Xướng đáp Kinh Tối),
 * preserving verbatim PDF wording with clear line breaks for every versicle & response.
 */
export function buildComplineResponsoryBlocksVi(
  isEaster: boolean,
  existingBlocks: StructuredLiturgyBlock[]
): StructuredLiturgyBlock[] {
  // Preserve any Holy Triduum note present on Thu/Fri/Sat Compline
  const triduumNotes = existingBlocks.filter(
    (b) => b.type === 'paragraph' && b.text && /Tam\s+nhật\s+Thánh/i.test(b.text)
  );

  const mainBlocks: StructuredLiturgyBlock[] = isEaster
    ? [
        { type: 'rubric', label: 'EPIGRAPH', lines: ['Mùa Phục Sinh'] },
        {
          type: 'response',
          role: 'PRESIDER',
          label: 'RESPONSORY',
          leader: 'Trong tay Ngài, lạy Chúa, con xin phó thác hồn con. * Halêluia. Halêluia.',
          people: 'Trong tay Ngài, lạy Chúa, con xin phó thác hồn con. * Halêluia. Halêluia.',
        },
        {
          type: 'response',
          role: 'PRESIDER',
          label: 'RESPONSORY',
          leader: 'Ngài đã cứu chuộc chúng con, lạy Chúa Trời thành tín.',
          people: 'Halêluia. Halêluia.',
        },
        {
          type: 'response',
          role: 'PRESIDER',
          label: 'RESPONSORY',
          leader: 'Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa.',
          people: 'Trong tay Ngài, lạy Chúa, con xin phó thác hồn con. Halêluia. Halêluia.',
        },
      ]
    : [
        { type: 'rubric', label: 'EPIGRAPH', lines: ['Ngoài Mùa Phục Sinh'] },
        {
          type: 'response',
          role: 'PRESIDER',
          label: 'RESPONSORY',
          leader: 'Trong tay Ngài, lạy Chúa, * con xin phó thác hồn con.',
          people: 'Trong tay Ngài, lạy Chúa, * con xin phó thác hồn con.',
        },
        {
          type: 'response',
          role: 'PRESIDER',
          label: 'RESPONSORY',
          leader: 'Ngài đã cứu chuộc chúng con, lạy Chúa Trời thành tín.',
          people: 'Con xin phó thác hồn con.',
        },
        {
          type: 'response',
          role: 'PRESIDER',
          label: 'RESPONSORY',
          leader: 'Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa.',
          people: 'Trong tay Ngài, lạy Chúa, con xin phó thác hồn con.',
        },
      ];

  for (const note of triduumNotes) {
    if (note.text) {
      mainBlocks.push({
        type: 'rubric',
        label: 'NOTE',
        text: note.text.trim(),
      });
    }
  }

  return mainBlocks;
}

const GIAO_DAU_TITLE_RE = /^giáo\s+đầu\b|^introduction\b|^introducción\b|^introduzione\b/i;
const HYMN_TITLE_RE = /^thánh\s+thi\b|^hymn\b|^hymne\b|^himno\b|^inno\b/i;
const PRAYER_TITLE_RE = /^lời\s+nguyện\b/i;
const MIDDAY_HOUR_SUFFIX_RE = /\s*(?:[·•:\-–—]\s*|\(\s*)Giờ\s+(?:Ba|Sáu|Chín)\s*\)?$/i;
const MIDDAY_HOUR_STANDALONE_LINE_RE = /^Giờ\s+(?:Ba|Sáu|Chín)\s*[:.]?$/i;
const MIDDAY_HOUR_LEADING_PREFIX_RE = /^Giờ\s+(?:Ba|Sáu|Chín)\s*[:·•\-–—]\s*/i;

/**
 * Strips redundant "· Giờ Ba" / "· Giờ Sáu" / "· Giờ Chín" from Midday Prayer's "Lời nguyện" heading.
 */
export function stripMiddayHourFromPrayerTitle(title: string): string {
  const trimmed = title.trim();
  if (!PRAYER_TITLE_RE.test(trimmed)) return trimmed;
  return trimmed.replace(MIDDAY_HOUR_SUFFIX_RE, '').trim();
}

/**
 * Removes redundant standalone "Giờ Ba" / "Giờ Sáu" / "Giờ Chín" headings or prefixes
 * inside Midday Prayer's "Lời nguyện" blocks while preserving every verbatim prayer word.
 */
export function stripMiddayHourPrefixFromPrayerBlocks(
  blocks: StructuredLiturgyBlock[]
): StructuredLiturgyBlock[] {
  const out: StructuredLiturgyBlock[] = [];
  for (const b of blocks) {
    if (b.text && MIDDAY_HOUR_STANDALONE_LINE_RE.test(b.text.trim())) {
      continue;
    }
    if (b.type === 'paragraph' && b.text) {
      const cleaned = b.text.replace(MIDDAY_HOUR_LEADING_PREFIX_RE, '').trim();
      if (cleaned) {
        out.push({ ...b, text: cleaned });
      }
      continue;
    }
    if (b.type === 'rubric' && b.text && MIDDAY_HOUR_STANDALONE_LINE_RE.test(b.text.trim())) {
      continue;
    }
    out.push(b);
  }
  return out;
}

function isSubstantialHymnBlocks(blocks: StructuredLiturgyBlock[]): boolean {
  const verseBlocks = blocks.filter((b) => b.type === 'verse');
  const totalLines = verseBlocks.reduce(
    (sum, b) => sum + (b.lines ? b.lines.length : b.text ? 1 : 0),
    0
  );
  return verseBlocks.length >= 2 || totalLines >= 8;
}

function shouldReplaceMiddayHymnBlocks(
  blocks: StructuredLiturgyBlock[],
  season?: LiturgicalSeasonCode | string,
  dateISO?: string
): boolean {
  // Priority 1: Keep a genuine Proper Solemnity/Feast Midday hymn (substantial >= 3 stanzas AND NOT Ordinary Time default)
  if (!isSubstantialHymnBlocks(blocks) || blocks.length < 3) {
    return true;
  }
  const special = isSpecialSeasonForMiddayHymn(season, dateISO);
  // Priority 2: In Special Seasons (Late Advent Dec 17-24, Lent, Triduum, Easter), ALWAYS replace
  // any leaked Ordinary Time default Midday hymn with the current season's proper Midday hymn.
  if (special && isOrdinaryTimeMiddayHymnBlocks(blocks)) {
    return true;
  }
  // Priority 3: Outside special midday hymn windows (e.g., Early Advent before Dec 17, or Christmas Season),
  // replace any mistakenly injected Late-Advent ("Vòng luân chuyển...") or Christmas Morning ("Đông đoài nam bắc...") hymn
  // with the canonical standard Midday hymn for that hour.
  if (!special && isMisplacedSeasonalMiddayHymnBlocks(blocks)) {
    return true;
  }
  return false;
}

/**
 * Enforces GILH 3-tier Midday Hymn priority directly on PdfHourSection[] during KPV/Assembler
 * resolution (without altering Giáo đầu structure for non-Midday callers):
 *  1. Proper Solemnity/Feast Midday hymn (e.g., Pentecost Terce) -> preserved
 *  2. Current Special Season Midday hymn (Late Advent Dec 17-24, Lent/Triduum, Easter) -> applied
 *  3. Standard Midday hymns by hour -> used in Ordinary Time, Early Advent (< Dec 17), and Christmas Season
 */
export function applySeasonalMiddayHymnPriorityToPdfSections<T extends SimplePdfSection>(
  sections: T[],
  activeHour: LiturgicalHourType | 'PROPER' | undefined,
  season?: LiturgicalSeasonCode | string,
  dateISO?: string
): T[] {
  if (!isMiddayHour(activeHour) || sections.length === 0) {
    return sections;
  }

  const special = isSpecialSeasonForMiddayHymn(season, dateISO);
  const hymnDef = resolveMiddayHymnForSeason(activeHour, season, dateISO);
  const out = sections.map((sec) => ({ ...sec }));
  const hymnIdx = out.findIndex(
    (s, idx) => idx <= 2 && HYMN_TITLE_RE.test((s?.title ?? '').trim())
  );

  if (hymnIdx < 0) {
    if (!special) return sections;
    const insertAt = GIAO_DAU_TITLE_RE.test((out[0]?.title ?? '').trim()) ? 1 : 0;
    out.splice(insertAt, 0, {
      id: `seasonal-midday-hymn-${String(season).toLowerCase()}-${activeHour.toLowerCase()}`,
      title: hymnDef.titleByLang.vi,
      blocks: hymnDef.blocksVi,
    } as T);
    return out;
  }

  const existing = out[hymnIdx];
  const existingBlocks = Array.isArray(existing.blocks) ? existing.blocks : [];
  if (shouldReplaceMiddayHymnBlocks(existingBlocks, season, dateISO)) {
    const preservedAntiphons = existingBlocks.filter((b) => b.type === 'antiphon');
    out[hymnIdx] = {
      ...existing,
      title: hymnDef.titleByLang.vi,
      blocks: hymnDef.blocksVi,
    };
    if (preservedAntiphons.length > 0) {
      out.splice(hymnIdx + 1, 0, {
        id: `${existing.id}-ant`,
        title: 'Điệp ca',
        blocks: preservedAntiphons,
      } as T);
    }
  }

  return out;
}

/**
 * Ensures Midday Prayer (Giờ Ba / Giờ Sáu / Giờ Chín) always has:
 *  1. Proper verbatim Giáo đầu at the top (removing any misplaced trailing Giáo đầu),
 *  2. Proper verbatim Thánh thi right after Giáo đầu following GILH 3-tier priority:
 *     (a) Proper Solemnity/Feast hymn -> (b) Seasonal Midday hymn (Late Advent Dec 17-24 / Lent / Easter) -> (c) Standard Midday hymn by hour (Ordinary Time, Early Advent, Christmas Season),
 *  3. Clean "Lời nguyện" heading & blocks without redundant "Giờ Ba / Giờ Sáu / Giờ Chín" labels.
 */
export function applyMiddaySupplementsToHourItems(
  sections: HourSectionItem[],
  activeHour: LiturgicalHourType,
  season?: LiturgicalSeasonCode,
  dateISO?: string
): HourSectionItem[] {
  if (!isMiddayHour(activeHour) || sections.length === 0) {
    return sections;
  }

  const hymnDef = resolveMiddayHymnForSeason(activeHour, season, dateISO);

  // 1. Clone, remove misplaced trailing Giáo đầu (e.g., W4 d6), and clean Lời nguyện titles/blocks
  const cleaned: HourSectionItem[] = [];
  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    if (!sec || typeof sec !== 'object') continue;
    const titleByLang = sec.titleByLang ?? {};
    const blocksByLang = sec.blocksByLang ?? {};
    const viTitle = titleByLang.vi ?? titleByLang.en ?? '';
    if (i > 0 && GIAO_DAU_TITLE_RE.test(viTitle.trim())) {
      // Misplaced trailing Giáo đầu
      continue;
    }
    if (PRAYER_TITLE_RE.test(viTitle.trim())) {
      const hasViTitle = Boolean(titleByLang.vi);
      const nextTitleVi = hasViTitle ? stripMiddayHourFromPrayerTitle(titleByLang.vi!) : undefined;
      cleaned.push({
        ...sec,
        titleByLang: {
          ...titleByLang,
          ...(nextTitleVi !== undefined ? { vi: nextTitleVi } : {}),
        },
        blocksByLang: {
          ...blocksByLang,
          ...(Array.isArray(blocksByLang.vi)
            ? { vi: stripMiddayHourPrefixFromPrayerBlocks(blocksByLang.vi) }
            : {}),
        },
      });
      continue;
    }
    cleaned.push({ ...sec, titleByLang, blocksByLang });
  }

  // 2. Ensure Giáo đầu is first (automatically omitting Alleluia in Lent/Triduum)
  const firstTitle = cleaned[0]?.titleByLang?.vi ?? cleaned[0]?.titleByLang?.en ?? '';
  if (!GIAO_DAU_TITLE_RE.test(firstTitle.trim())) {
    cleaned.unshift({
      id: `midday-gd-${activeHour.toLowerCase()}`,
      titleByLang: MIDDAY_GIAO_DAU_TITLE_BY_LANG,
      blocksByLang: buildMiddayGiaoDauBlocksByLang(season),
    });
  }

  // 3. Ensure proper Thánh thi right after Giáo đầu (GILH priority: Proper > Seasonal > Ordinary Time)
  const hymnIdx = cleaned.findIndex(
    (s, idx) => idx > 0 && idx <= 2 && HYMN_TITLE_RE.test((s?.titleByLang?.vi ?? s?.titleByLang?.en ?? '').trim())
  );

  const canonicalHymnSection: HourSectionItem = {
    id: `midday-hymn-${activeHour.toLowerCase()}`,
    titleByLang: hymnDef.titleByLang,
    blocksByLang: {
      vi: hymnDef.blocksVi,
      en: hymnDef.blocksEn,
      fr: hymnDef.blocksEn,
      es: hymnDef.blocksEn,
      it: hymnDef.blocksEn,
    },
  };

  if (hymnIdx < 0) {
    cleaned.splice(1, 0, canonicalHymnSection);
  } else {
    const existing = cleaned[hymnIdx];
    const existingBlocks = existing.blocksByLang ?? {};
    const viBlocks = Array.isArray(existingBlocks.vi) ? existingBlocks.vi : [];
    const enBlocks = Array.isArray(existingBlocks.en) ? existingBlocks.en : [];
    const isEnglishOnlyHymn =
      viBlocks.length === 0 && enBlocks.length > 0 && !existing.titleByLang?.vi;

    // Preserve verbatim English-only Ordinary Time daytime hymns from kpv-book-en without injecting VI
    if (!isEnglishOnlyHymn && shouldReplaceMiddayHymnBlocks(viBlocks, season, dateISO)) {
      const preservedAntiphons = viBlocks.filter((b) => b.type === 'antiphon');
      const replaceEn = isSpecialSeasonForMiddayHymn(season, dateISO) || !existingBlocks.en;
      cleaned[hymnIdx] = {
        ...existing,
        titleByLang: { ...hymnDef.titleByLang, ...(existing.titleByLang ?? {}), vi: hymnDef.titleByLang.vi },
        blocksByLang: {
          ...existingBlocks,
          vi: hymnDef.blocksVi,
          en: replaceEn ? hymnDef.blocksEn : existingBlocks.en,
        },
      };
      if (preservedAntiphons.length > 0) {
        cleaned.splice(hymnIdx + 1, 0, {
          id: `${existing.id}-ant`,
          titleByLang: { vi: 'Điệp ca' },
          blocksByLang: { vi: preservedAntiphons },
        });
      }
    }
  }

  // 4. Ensure Midday Dismissal ("Kết thúc") is present when omitted in source Psalter (e.g. W4 Sunday)
  const MIDDAY_DISMISSAL_TITLE_RE =
    /^(?:kết\s+thúc|dismissal|conclusion|conclusione)(?:\s|$|[:.·•\-–—(])/i;
  const hasDismissal = cleaned.some((s) =>
    MIDDAY_DISMISSAL_TITLE_RE.test((s?.titleByLang?.vi ?? s?.titleByLang?.en ?? '').trim())
  );
  if (!hasDismissal && cleaned.length > 0) {
    const isEnglishOnlyHour = cleaned.every(
      (s) =>
        (!s?.blocksByLang?.vi || s.blocksByLang.vi.length === 0) &&
        Array.isArray(s?.blocksByLang?.en) &&
        s.blocksByLang.en.length > 0
    );
    cleaned.push({
      id: `midday-dismissal-${activeHour.toLowerCase()}`,
      titleByLang: isEnglishOnlyHour
        ? { en: 'Dismissal' }
        : {
            vi: 'Kết thúc',
            en: 'Dismissal',
            fr: 'Conclusion',
            es: 'Conclusión',
            it: 'Conclusione',
          },
      blocksByLang: isEnglishOnlyHour
        ? {
            en: [
              {
                type: 'response',
                role: 'PRESIDER',
                leader: 'Let us praise the Lord.',
                people: 'And give him thanks.',
              },
            ],
          }
        : {
            vi: [
              {
                type: 'response',
                role: 'PRESIDER',
                leader: 'Nào ta chúc tụng Chúa.',
                people: 'Tạ ơn Chúa.',
              },
            ],
            en: [
              {
                type: 'response',
                role: 'PRESIDER',
                leader: 'Let us praise the Lord.',
                people: 'And give him thanks.',
              },
            ],
          },
    });
  }

  return cleaned;
}

/**
 * Same Midday Prayer normalizer for KpvBookBrowserModal's PdfHourSection[] array.
 */
export function applyMiddaySupplementsToPdfSections<T extends SimplePdfSection>(
  sections: T[],
  activeHour: LiturgicalHourType | 'PROPER' | undefined,
  season?: LiturgicalSeasonCode,
  dateISO?: string
): T[] {
  if (!isMiddayHour(activeHour) || sections.length === 0) {
    return sections;
  }

  const hymnDef = resolveMiddayHymnForSeason(activeHour, season, dateISO);
  const cleaned: T[] = [];

  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    if (i > 0 && GIAO_DAU_TITLE_RE.test(sec.title.trim())) {
      continue;
    }
    if (PRAYER_TITLE_RE.test(sec.title.trim())) {
      cleaned.push({
        ...sec,
        title: stripMiddayHourFromPrayerTitle(sec.title),
        blocks: stripMiddayHourPrefixFromPrayerBlocks(sec.blocks),
      });
      continue;
    }
    cleaned.push({ ...sec });
  }

  if (!GIAO_DAU_TITLE_RE.test((cleaned[0]?.title ?? '').trim())) {
    cleaned.unshift({
      id: `pdf-midday-gd-${activeHour.toLowerCase()}`,
      title: 'Giáo đầu',
      blocks: buildMiddayGiaoDauBlocksByLang(season).vi,
    } as T);
  }

  const hymnIdx = cleaned.findIndex(
    (s, idx) => idx > 0 && idx <= 2 && HYMN_TITLE_RE.test(s.title.trim())
  );

  if (hymnIdx < 0) {
    cleaned.splice(1, 0, {
      id: `pdf-midday-hymn-${activeHour.toLowerCase()}`,
      title: hymnDef.titleByLang.vi,
      blocks: hymnDef.blocksVi,
    } as T);
  } else {
    const existing = cleaned[hymnIdx];
    if (shouldReplaceMiddayHymnBlocks(existing.blocks, season, dateISO)) {
      const preservedAntiphons = existing.blocks.filter((b) => b.type === 'antiphon');
      cleaned[hymnIdx] = {
        ...existing,
        title: hymnDef.titleByLang.vi,
        blocks: hymnDef.blocksVi,
      };
      if (preservedAntiphons.length > 0) {
        cleaned.splice(hymnIdx + 1, 0, {
          id: `${existing.id}-ant`,
          title: 'Điệp ca',
          blocks: preservedAntiphons,
        } as T);
      }
    }
  }

  if (
    cleaned.length > 0 &&
    !cleaned.some((s) =>
      /^(?:kết\s+thúc|dismissal|conclusion|conclusione)(?:\s|$|[:.·•\-–—(])/i.test(
        (s.title ?? '').trim()
      )
    )
  ) {
    cleaned.push({
      id: `pdf-midday-dismissal-${activeHour.toLowerCase()}`,
      title: 'Kết thúc',
      blocks: [
        {
          type: 'response',
          role: 'PRESIDER',
          leader: 'Nào ta chúc tụng Chúa.',
          people: 'Tạ ơn Chúa.',
        },
      ],
    } as T);
  }

  return cleaned;
}

/**
 * Applies the user's chosen Night Prayer (Compline) Hymn (Bài 1, Bài 2, or Mùa Phục Sinh)
 * to HourSectionItem[], replacing the combined 3-hymn dump with only the selected hymn.
 */
export function applyComplineHymnSelectionToHourItems(
  sections: HourSectionItem[],
  selectedId: ComplineHymnId,
  isNightPrayerWithVi: boolean
): { sections: HourSectionItem[]; complineHymnSectionId: string | null } {
  if (!isNightPrayerWithVi || sections.length === 0) {
    return { sections, complineHymnSectionId: null };
  }

  const hymnIdx = sections.findIndex((s) =>
    HYMN_TITLE_RE.test((s?.titleByLang?.vi ?? s?.titleByLang?.en ?? '').trim())
  );
  if (hymnIdx < 0) {
    return { sections, complineHymnSectionId: null };
  }

  const def = COMPLINE_HYMNS[selectedId];
  const cloned = sections.map((s) => ({ ...s }));
  const existing = cloned[hymnIdx];
  const id = existing.id || `compline-hymn-${def.id}`;

  cloned[hymnIdx] = {
    ...existing,
    id,
    blocksByLang: {
      ...(existing.blocksByLang ?? {}),
      vi: def.blocksVi,
    },
  };

  return { sections: cloned, complineHymnSectionId: id };
}

/**
 * Same Night Prayer Hymn switcher for KpvBookBrowserModal's PdfHourSection[] array.
 */
export function applyComplineHymnSelectionToPdfSections<T extends SimplePdfSection>(
  sections: T[],
  selectedId: ComplineHymnId,
  isCompline: boolean
): { sections: T[]; complineHymnSectionId: string | null } {
  if (!isCompline || sections.length === 0) {
    return { sections, complineHymnSectionId: null };
  }

  const hymnIdx = sections.findIndex((s) => HYMN_TITLE_RE.test(s.title.trim()));
  if (hymnIdx < 0) {
    return { sections, complineHymnSectionId: null };
  }

  const def = COMPLINE_HYMNS[selectedId];
  const cloned = sections.map((s) => ({ ...s }));
  const existing = cloned[hymnIdx];
  const id = existing.id || `pdf-compline-hymn-${def.id}`;

  cloned[hymnIdx] = {
    ...existing,
    id,
    blocks: def.blocksVi,
  };

  return { sections: cloned, complineHymnSectionId: id };
}

const KET_THUC_TITLE_RE = /^kết\s+thúc(?:\s|$|[:.·•\-–—])|^conclusion(?:\s|$|[:.·•\-–—])|^conclusione(?:\s|$|[:.·•\-–—])/i;
const MARIAN_SECTION_TITLE_RE = /^ca\s+vãn\s+kính\s+đức\s+mẹ(?:\s|$|[:.·•\-–—])|^marian\s+antiphon(?:\s|$|[:.·•\-–—])/i;
const XUONG_DAP_TITLE_RE = /^xướng\s+đáp(?:\s|$|[:.·•\-–—])/i;
const MARIAN_DUMP_MARKER_RE = /(?:Ca\s+vãn\s+kính\s+Đức\s+Mẹ|1\.\s*Kính\s+chào\s+Đức\s+Nữ\s+Vương)/i;

function stripMarianDumpFromKetThuc(
  blocks: StructuredLiturgyBlock[]
): { cleaned: StructuredLiturgyBlock[]; hadMarianDump: boolean } {
  const cleaned: StructuredLiturgyBlock[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.type === 'response') {
      const people = b.people ?? '';
      const peopleMatch = people.match(MARIAN_DUMP_MARKER_RE);
      if (peopleMatch && peopleMatch.index !== undefined) {
        const trimmedPeople = people.slice(0, peopleMatch.index).trim();
        cleaned.push({
          ...b,
          people: trimmedPeople || 'Amen.',
        });
        return { cleaned, hadMarianDump: true };
      }
      const leader = b.leader ?? '';
      const leaderMatch = leader.match(MARIAN_DUMP_MARKER_RE);
      if (leaderMatch && leaderMatch.index !== undefined) {
        const trimmedLeader = leader.slice(0, leaderMatch.index).trim();
        if (trimmedLeader) {
          cleaned.push({ ...b, leader: trimmedLeader });
        }
        return { cleaned, hadMarianDump: true };
      }
      cleaned.push(b);
      continue;
    }

    if (b.text && MARIAN_DUMP_MARKER_RE.test(b.text)) {
      return { cleaned, hadMarianDump: true };
    }
    if (b.lines && b.lines.some((ln) => MARIAN_DUMP_MARKER_RE.test(ln))) {
      return { cleaned, hadMarianDump: true };
    }
    cleaned.push(b);
  }
  return { cleaned, hadMarianDump: false };
}

/**
 * Separates the 5 dumped Marian Antiphons out of Night Prayer's "Kết thúc" section
 * into a dedicated "Ca vãn kính Đức Mẹ" section displaying ONLY the single chosen antiphon,
 * and formats Night Prayer's "Xướng đáp" cleanly line-by-line for the active season.
 */
export function applyComplineMarianAndResponsoryToHourItems(
  sections: HourSectionItem[],
  selectedMarianId: ComplineMarianId,
  isNightPrayerWithVi: boolean,
  isEasterSeason: boolean
): { sections: HourSectionItem[]; complineMarianSectionId: string | null } {
  if (!isNightPrayerWithVi || sections.length === 0) {
    return { sections, complineMarianSectionId: null };
  }

  const def = COMPLINE_MARIAN_ANTIPHONS[selectedMarianId];
  const cloned = sections
    .filter((s): s is HourSectionItem => Boolean(s && typeof s === 'object'))
    .map((s) => ({
      ...s,
      titleByLang: s.titleByLang ?? {},
      blocksByLang: { ...(s.blocksByLang ?? {}) },
    }));

  // 1. Format Compline Xướng đáp cleanly line-by-line
  const xdIdx = cloned.findIndex((s) =>
    XUONG_DAP_TITLE_RE.test((s.titleByLang?.vi ?? '').trim())
  );
  if (xdIdx >= 0 && Array.isArray(cloned[xdIdx].blocksByLang?.vi)) {
    cloned[xdIdx] = {
      ...cloned[xdIdx],
      blocksByLang: {
        ...cloned[xdIdx].blocksByLang,
        vi: buildComplineResponsoryBlocksVi(isEasterSeason, cloned[xdIdx].blocksByLang.vi!),
      },
    };
  }

  // 2. Replace existing Ca vãn kính Đức Mẹ section if present
  const existingMarianIdx = cloned.findIndex((s) =>
    MARIAN_SECTION_TITLE_RE.test((s.titleByLang?.vi ?? s.titleByLang?.en ?? '').trim())
  );
  if (existingMarianIdx >= 0) {
    const id = cloned[existingMarianIdx].id || 'compline-marian-antiphon';
    cloned[existingMarianIdx] = {
      ...cloned[existingMarianIdx],
      id,
      titleByLang: {
        ...COMPLINE_MARIAN_SECTION_TITLE_BY_LANG,
        ...(cloned[existingMarianIdx].titleByLang ?? {}),
        vi: COMPLINE_MARIAN_SECTION_TITLE_BY_LANG.vi,
      },
      blocksByLang: {
        ...(cloned[existingMarianIdx].blocksByLang ?? {}),
        vi: def.blocksVi,
      },
    };
    return { sections: cloned, complineMarianSectionId: id };
  }

  // 3. Otherwise strip the dumped 5 Marian antiphons out of "Kết thúc" and append dedicated section
  const ketThucIdx = cloned.findIndex((s) =>
    KET_THUC_TITLE_RE.test((s.titleByLang?.vi ?? s.titleByLang?.en ?? '').trim())
  );
  if (ketThucIdx >= 0 && Array.isArray(cloned[ketThucIdx].blocksByLang?.vi)) {
    const { cleaned } = stripMarianDumpFromKetThuc(cloned[ketThucIdx].blocksByLang.vi!);
    cloned[ketThucIdx] = {
      ...cloned[ketThucIdx],
      blocksByLang: {
        ...cloned[ketThucIdx].blocksByLang,
        vi: cleaned,
      },
    };
    const marianId = `${cloned[ketThucIdx].id}-marian`;
    cloned.splice(ketThucIdx + 1, 0, {
      id: marianId,
      titleByLang: COMPLINE_MARIAN_SECTION_TITLE_BY_LANG,
      blocksByLang: { vi: def.blocksVi },
    });
    return { sections: cloned, complineMarianSectionId: marianId };
  }

  return { sections: cloned, complineMarianSectionId: null };
}

/**
 * Same Night Prayer Marian Antiphon selector & Xướng đáp normalizer for KpvBookBrowserModal.
 */
export function applyComplineMarianAndResponsoryToPdfSections<T extends SimplePdfSection>(
  sections: T[],
  selectedMarianId: ComplineMarianId,
  isCompline: boolean,
  isEasterSeason: boolean
): { sections: T[]; complineMarianSectionId: string | null } {
  if (!isCompline || sections.length === 0) {
    return { sections, complineMarianSectionId: null };
  }

  const def = COMPLINE_MARIAN_ANTIPHONS[selectedMarianId];
  const cloned = sections.map((s) => ({ ...s }));

  const xdIdx = cloned.findIndex((s) => XUONG_DAP_TITLE_RE.test(s.title.trim()));
  if (xdIdx >= 0) {
    cloned[xdIdx] = {
      ...cloned[xdIdx],
      blocks: buildComplineResponsoryBlocksVi(isEasterSeason, cloned[xdIdx].blocks),
    };
  }

  const existingMarianIdx = cloned.findIndex((s) =>
    MARIAN_SECTION_TITLE_RE.test(s.title.trim())
  );
  if (existingMarianIdx >= 0) {
    const id = cloned[existingMarianIdx].id || 'pdf-compline-marian';
    cloned[existingMarianIdx] = {
      ...cloned[existingMarianIdx],
      id,
      blocks: def.blocksVi,
    };
    return { sections: cloned, complineMarianSectionId: id };
  }

  const ketThucIdx = cloned.findIndex((s) => KET_THUC_TITLE_RE.test(s.title.trim()));
  if (ketThucIdx >= 0) {
    const { cleaned } = stripMarianDumpFromKetThuc(cloned[ketThucIdx].blocks);
    cloned[ketThucIdx] = {
      ...cloned[ketThucIdx],
      blocks: cleaned,
    };
    const marianId = `${cloned[ketThucIdx].id}-marian`;
    cloned.splice(ketThucIdx + 1, 0, {
      id: marianId,
      title: COMPLINE_MARIAN_SECTION_TITLE_BY_LANG.vi,
      blocks: def.blocksVi,
    } as T);
    return { sections: cloned, complineMarianSectionId: marianId };
  }

  return { sections: cloned, complineMarianSectionId: null };
}
