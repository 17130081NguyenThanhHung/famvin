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

/**
 * Ensures Midday Prayer (Giờ Ba / Giờ Sáu / Giờ Chín) always has:
 *  1. Proper verbatim Giáo đầu at the top (removing any misplaced trailing Giáo đầu),
 *  2. Proper verbatim 3-stanza hourly Thánh thi (Giờ Ba / Giờ Sáu / Giờ Chín) right after Giáo đầu,
 *  3. Clean "Lời nguyện" heading & blocks without redundant "Giờ Ba / Giờ Sáu / Giờ Chín" labels.
 */
export function applyMiddaySupplementsToHourItems(
  sections: HourSectionItem[],
  activeHour: LiturgicalHourType,
  season?: LiturgicalSeasonCode
): HourSectionItem[] {
  if (!isMiddayHour(activeHour) || sections.length === 0) {
    return sections;
  }

  const hymnDef = MIDDAY_HYMNS_BY_HOUR[activeHour];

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
      const nextTitleVi = stripMiddayHourFromPrayerTitle(viTitle);
      cleaned.push({
        ...sec,
        titleByLang: {
          ...titleByLang,
          vi: nextTitleVi,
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

  // 3. Ensure proper 3-stanza hourly Thánh thi right after Giáo đầu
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
    // Replace incomplete/merged 2-stanza or antiphon-only Midday hymn with canonical 3-stanza hourly hymn
    if (!isSubstantialHymnBlocks(viBlocks) || viBlocks.length < 3) {
      const preservedAntiphons = viBlocks.filter((b) => b.type === 'antiphon');
      cleaned[hymnIdx] = {
        ...existing,
        titleByLang: { ...hymnDef.titleByLang, ...(existing.titleByLang ?? {}), vi: hymnDef.titleByLang.vi },
        blocksByLang: {
          ...existingBlocks,
          vi: hymnDef.blocksVi,
          en: existingBlocks.en ?? hymnDef.blocksEn,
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

  return cleaned;
}

/**
 * Same Midday Prayer normalizer for KpvBookBrowserModal's PdfHourSection[] array.
 */
export function applyMiddaySupplementsToPdfSections<T extends SimplePdfSection>(
  sections: T[],
  activeHour: LiturgicalHourType | 'PROPER' | undefined,
  season?: LiturgicalSeasonCode
): T[] {
  if (!isMiddayHour(activeHour) || sections.length === 0) {
    return sections;
  }

  const hymnDef = MIDDAY_HYMNS_BY_HOUR[activeHour];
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
    if (!isSubstantialHymnBlocks(existing.blocks) || existing.blocks.length < 3) {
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
