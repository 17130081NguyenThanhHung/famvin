/**
 * Authoritative Advent Liturgy of the Hours Proper Dataset & Day-Key Resolver
 * (Các Giờ Kinh Phụng Vụ — Ủy ban Phụng tự, Hội đồng Giám mục Việt Nam).
 *
 * Covers every liturgical day of Advent:
 * - Weeks I, II, III (Sunday through Saturday) up through December 16:
 *   `advent_week_1_sunday` .. `advent_week_3_saturday`
 * - Sunday Week IV of Advent:
 *   `advent_week_4_sunday`
 * - Late Advent / Octave before Christmas (December 17–24):
 *   `advent_12_17` .. `advent_12_24` (with the 7 Great O-Antiphons at Evening Prayer)
 *
 * Psalmody (Ca vịnh) on Advent weekdays is always inherited verbatim from the
 * 4-Week Psalter (`psalter-w1..w4.json`) while this module overlays the exact
 * day-proper Invitatory, Advent Hymns, Short Readings, Short Responsories,
 * Gospel Canticle Antiphons (Benedictus & Magnificat), Intercessions, and Collect.
 */

import type { LiturgicalHourType, StructuredLiturgyBlock } from '../types/liturgy';
import {
  composePsalmodySectionsWithAntiphons,
  extractPsalmContentBlocks,
  resolvePsalmodyAntiphonsByPriority,
  type PsalmodyAntiphonTuple,
} from '../lib/psalmody-antiphon-composer';
import {
  getYearCycleGospelAntiphon,
  type LiturgicalYearCycle,
  type YearCycleAntiphonKey,
} from './liturgical-year-abc-antiphons';
import { ADVENT_MIDDAY_HYMN_STANZAS, MIDDAY_HYMNS_BY_HOUR } from './hour-supplements';

export type AdventWeekdaySlug =
  | 'sunday'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday';

export type AdventDayKey =
  | 'advent_week_1_sunday'
  | 'advent_week_1_monday'
  | 'advent_week_1_tuesday'
  | 'advent_week_1_wednesday'
  | 'advent_week_1_thursday'
  | 'advent_week_1_friday'
  | 'advent_week_1_saturday'
  | 'advent_week_2_sunday'
  | 'advent_week_2_monday'
  | 'advent_week_2_tuesday'
  | 'advent_week_2_wednesday'
  | 'advent_week_2_thursday'
  | 'advent_week_2_friday'
  | 'advent_week_2_saturday'
  | 'advent_week_3_sunday'
  | 'advent_week_3_monday'
  | 'advent_week_3_tuesday'
  | 'advent_week_3_wednesday'
  | 'advent_week_3_thursday'
  | 'advent_week_3_friday'
  | 'advent_week_3_saturday'
  | 'advent_week_4_sunday'
  | 'advent_12_17'
  | 'advent_12_18'
  | 'advent_12_19'
  | 'advent_12_20'
  | 'advent_12_21'
  | 'advent_12_22'
  | 'advent_12_23'
  | 'advent_12_24';

export interface AdventShortReading {
  citation: string;
  text: string;
}

export interface AdventResponsory {
  /** First line / refrain (XĐ or X) */
  firstLine: string;
  /** Second line (X or Đ) */
  secondLine: string;
  /** Optional verse line for full Morning/Evening short responsory */
  verseLine?: string;
}

export interface AdventIntercessions {
  intro: string;
  response: string;
  intentions: string[];
}

export interface AdventEveningProper {
  /** Optional 3 proper psalm/canticle antiphons for Sundays & Late Advent (overrides Psalter Ordinary Time antiphons). */
  psalmAntiphons?: PsalmodyAntiphonTuple;
  shortReading: AdventShortReading;
  responsory: AdventResponsory;
  magnificatAntiphon: string;
  intercessions: AdventIntercessions;
}

export interface AdventDayProperRecord {
  key: AdventDayKey;
  titleVi: string;
  phase: 'EARLY_ADVENT' | 'LATE_ADVENT';
  invitatoryAntiphon: string;
  /** Optional 3 proper psalm antiphons for Office of Readings (when proper to the day/season). */
  officeOfReadingsPsalmAntiphons?: PsalmodyAntiphonTuple;
  officeOfReadingsResponsory: AdventResponsory;
  morning: {
    /** Optional 3 proper psalm/canticle antiphons for Sundays & Dec 17–24 (overrides Psalter Ordinary Time antiphons). */
    psalmAntiphons?: PsalmodyAntiphonTuple;
    shortReading: AdventShortReading;
    responsory: AdventResponsory;
    benedictusAntiphon: string;
    intercessions: AdventIntercessions;
  };
  midday: {
    terce: { reading: AdventShortReading; responsory: AdventResponsory };
    sext: { reading: AdventShortReading; responsory: AdventResponsory };
    none: { reading: AdventShortReading; responsory: AdventResponsory };
  };
  /** Optional First Vespers (Kinh Chiều I — Saturday evening) proper for Sundays of Advent. */
  eveningI?: AdventEveningProper;
  /** Second Vespers (Kinh Chiều II — Sunday evening) or Weekday Evening Prayer proper. */
  evening: AdventEveningProper;
  collect: string;
}

export interface AdventHourSection {
  id: string;
  title: string;
  citation?: string;
  blocks: StructuredLiturgyBlock[];
}

const WEEKDAY_SLUGS: readonly AdventWeekdaySlug[] = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

export const ADVENT_INVITATORY = {
  early: 'Vua sắp ngự đến là Chúa Tể, ta hãy cùng phủ phục suy tôn.',
  late: 'Chúa cao cả đã gần ngự đến, ta hãy cùng phủ phục suy tôn.',
  dec24:
    'Nội hôm nay, các người sẽ biết Chúa từ trời ngự xuống dương gian, rồi sớm mai được thấy nhãn tiền ánh vinh quang Chúa Trời tỏ hiện.',
} as const;

export const ADVENT_HYMNS: Record<
  'EARLY_ADVENT' | 'LATE_ADVENT',
  Record<
    'OFFICE_OF_READINGS' | 'MORNING_PRAYER' | 'MIDDAY' | 'EVENING_PRAYER',
    readonly (readonly string[])[]
  >
> = {
  EARLY_ADVENT: {
    OFFICE_OF_READINGS: [
      [
        'Ngài xuất hiện, lạy Ngôi Lời vĩnh cửu,',
        'Như hào quang Thánh Phụ gửi xuống trần,',
        'Làm người thế để tìm phương giải cứu',
        'Cả muôn loài khi sắp mãn thời gian.',
      ],
      [
        'Xin chiếu tỏa cho hồn thiêng rực rỡ,',
        'Lửa yêu Ngài, xin thiêu đốt tâm linh;',
        'Khi nhạc thánh trên môi vừa chớm nở,',
        'Đã tiêu tan bao cảm nghĩ tội tình.',
      ],
      [
        'Và khi tới ngày giáng lâm thẩm phán,',
        'Ngài xét soi mọi toan tính trong lòng.',
        'Việc ngay chính: đáng Nước Trời viên mãn,',
        'Tội ẩn tàng: phải lên án chẳng dung.',
      ],
      [
        'Dám xin Chúa đem lòng thương trời bể,',
        'Tội muôn vàn, Lượng Cả thứ tha cho!',
        'Cùng chư thánh của ngàn muôn thế hệ,',
        'Chúng con đây hưởng hạnh phúc mong chờ.',
      ],
      [
        'Vinh danh Chúa, lạy Ngôi Cha hằng có,',
        'Vinh danh Ngài, tâu Thánh Tử Giê-su,',
        'Vinh danh Ngài, lạy Thánh Thần Thiên Chúa,',
        'Tự muôn đời và mãi tới thiên thu.',
      ],
    ],
    MORNING_PRAYER: [
      [
        'Đã vang rền một thanh âm trong trẻo',
        'Trách ta làm điều ám muội tối đen:',
        'Hãy tan đi, ngàn mơ mộng hão huyền,',
        'Từ trời thẳm, Đức Ki-tô ngự tới.',
      ],
      [
        'Đừng mê ngủ, đứng lên hồn ta hỡi,',
        'Dẫu thấy mình còn hôi hám bùn nhơ,',
        'Vì hào quang chói lọi của Kim Ô',
        'Làm tiêu tán hết những gì nguy hại.',
      ],
      [
        'Chiên Thiên Chúa đã từ nơi thượng giới',
        'Xuống cõi trần đền tội vạ chúng ta.',
        'Nào cùng nhau chạy đến lượng hải hà,',
        'Xin tha thứ bằng lời kinh thấm lệ.',
      ],
      [
        'Để mai ngày Chúa tái lâm cõi thế,',
        'Cả địa cầu run rẩy trước Thiên Nhan,',
        'Ta chẳng lo án phạt tội muôn vàn,',
        'Vì Thẩm Phán đã dủ tình bênh đỡ.',
      ],
      [
        'Lời hoan chúc, xin quỳ dâng Thánh Phụ,',
        'Khúc khải hoàn, mừng Thánh Tử hiển vinh,',
        'Tiếng ngợi khen, xin thượng tiến Thánh Linh,',
        'Từ muôn thuở, đến muôn đời muôn kiếp.',
      ],
    ],
    EVENING_PRAYER: [
      [
        'Bệ rồng khấn nguyện Hóa Công,',
        'Hào quang muôn thuở soi lòng thứ dân,',
        'Tay Ngài cứu độ gian trần,',
        'Lắng nghe lời kẻ phàm nhân tỏ bày:',
      ],
      [
        'Xót thương cảnh thế gian này,',
        'Trong tay thần chết tháng ngày héo hon,',
        'Thế nhân suy nhược hao mòn,',
        'Chúa tìm linh dược ngàn muôn nhiệm mầu.',
      ],
      [
        'Thời gian viên mãn khởi đầu,',
        'Chúa vào trần thế khác nào lang quân',
        'Bước ra khỏi chốn phòng loan',
        'Là lòng Thánh Mẫu muôn vàn trinh trong.',
      ],
      [
        'Quyền năng tuyệt đối vô song,',
        'Khiến cho thụ tạo một lòng khiếp oai,',
        'Trời cao đất thấp mọi loài,',
        'Vẹn toàn thiên ý chẳng sai chút nào.',
      ],
      [
        'Khẩn nài Đấng Thánh chí cao,',
        'Tới ngày Thẩm Phán lại vào trần gian,',
        'Giữ con luôn được an toàn,',
        'Khỏi vương cạm bẫy Xa-tan trên đời.',
      ],
      [
        'Tiến dâng Vua Cả Nước Trời,',
        'Cùng dâng Thánh Phụ ngàn lời chúc vinh,',
        'Thánh Thần đồng trị uy linh,',
        'Muôn ngàn thiên sứ đồng thanh hát mừng.',
      ],
    ],
    MIDDAY: ADVENT_MIDDAY_HYMN_STANZAS,
  },
  LATE_ADVENT: {
    OFFICE_OF_READINGS: [
      [
        'Lạy Đấng Cứu Tinh, xin ngự đến,',
        'Từ lòng Trinh Nữ, khấng ra đời!',
        'Hoàng Thiên giáng thế: ôi huyền diệu!',
        'Chỉ có Chúa làm mới được thôi.',
      ],
      [
        'Chẳng do ý định của nam nhân',
        'Nhưng bởi quyền năng Chúa Thánh Thần,',
        'Thiên Chúa Ngôi Lời đầu thai xuống',
        'Làm con Thánh Mẫu, Đấng đầy ơn.',
      ],
      [
        'Lặng lẽ âm thầm, cảnh thai nhi,',
        'Cao sang Thiên Tử, trọng ai bì,',
        'Trời cao đổi lấy lòng Trinh Nữ',
        'Để làm bệ ngọc Chúa uy nghi.',
      ],
      [
        'Mong mỏi tháng ngày mau thấm thoát,',
        'Vua rời thánh điện, bỏ hoàng cung,',
        'Lê dân nhìn mặt Ngôi Thánh Chúa',
        'Đến ở trần gian, thật lạ lùng.',
      ],
      [
        'Ngang hàng Thượng Đế, Ngài không quản',
        'Làm kẻ tôi đòi giữa phàm nhân.',
        'Thân phận chúng con hèn yếu quá,',
        'Chúa thương nâng đỡ kiếp phong trần.',
      ],
      [
        'Máng cỏ giờ đây rực sáng ngời,',
        'Đêm tàn, ngày mới đã lên ngôi;',
        'Cho ngày khỏi bị đêm lấn lướt',
        'Xin giãi niềm tin tựa mặt trời.',
      ],
      [
        'Mừng ngôi Thánh Tử xuống trần gian,',
        'Đấng nắm quyền Vua cõi thiên đàng,',
        'Cùng với Thánh Linh và Thánh Phụ',
        'Muôn đời chung hưởng phúc vinh quang.',
      ],
    ],
    MORNING_PRAYER: [
      [
        'Đã vang dội lời của bao ngôn sứ',
        'Loan tin mừng Con Chúa đến trần gian,',
        'Vị Cứu Tinh giờ đây đã tới gần',
        'Sẽ giải thoát, đưa ta vào cõi phúc.',
      ],
      [
        'Và sáng nay lúc vầng hồng đỏ rực,',
        'Niềm hân hoan dâng tràn ngập tấm lòng,',
        'Khi rõ ràng nghe vọng khắp thinh không',
        'Lời tiên báo ngày hiển vinh sắp tới.',
      ],
      [
        'Giáng lâm này, cuộc giáng lâm tiên khởi,',
        'Lượng từ bi không nhắm phạt địa cầu,',
        'Nhưng một niềm xoa dịu vết thương đau,',
        'Tội nhân thế, Người ra tay cứu chữa.',
      ],
      [
        'Một mai Chúa giáng lâm lần chót nữa,',
        'Đích thân Người ngự trước cửa nhà ta,',
        'Kẻ trung kiên, bậc thánh đức hiền hòa',
        'Được ân thưởng, được dẫn vào Nước Chúa.',
      ],
      [
        'Ôi chan chói, ánh hào quang muôn thuở,',
        'Ôi huy hoàng, muôn tấc dạ lâng lâng,',
        'Vị Cứu Tinh sẽ xuất hiện rỡ ràng,',
        'Cho chung hưởng đời phúc vinh thiên giới.',
      ],
      [
        'Ôi Giê-su, chúng con hằng mong đợi',
        'Một ngày nào được chung hưởng Thánh Nhan,',
        'Giữa hoa hương và ánh sáng muôn vàn',
        'Cùng nhã nhạc muôn đời không chấm dứt.',
      ],
    ],
    EVENING_PRAYER: [
      [
        'Ma-ri-a, lạy Nữ Trinh diễm phúc,',
        'Xin mở lòng thanh tịnh tiếp rước vào,',
        'Đón Ngôi Lời, Con Một Đấng Tối Cao',
        'Sai xuống thế cứu loài người đau khổ.',
      ],
      [
        'Từ thiên giới, bóng Thánh Thần che phủ,',
        'Mẹ đã cưu mang Con Đấng Cửu Trùng',
        'Là Đức Ki-tô, Chúa Tể vô song,',
        'Từ muôn thuở cùng Ngôi Cha hiển trị.',
      ],
      [
        'Mẹ là chính ngọ môn đền hùng vĩ,',
        'Bao tháng năm vẫn cửa đóng then cài,',
        'Nhưng tới ngày Vị Thánh Tử Ngôi Hai',
        'Người ngự đến: cửa đền vàng rộng mở.',
      ],
      [
        'Đấng sinh ra trước vầng hồng rực rỡ',
        'Các ngôn sứ thuở xưa đã loan truyền,',
        'Gáp-ri-en thần sứ cũng đưa tin',
        'Đấng ở với loài người là Đức Chúa.',
      ],
      [
        'Ca lên hỡi triều thần, ca lên nữa!',
        'Nào reo vui nhảy múa, hỡi muôn dân!',
        'Đấng Chí Tôn giờ đây đã giáng trần',
        'Nên bé nhỏ hầu cứu nhân độ thế.',
      ],
      [
        'Con sấp mình lạy Ngôi Lời nhập thể,',
        'Ngài là Vua bên hữu Chúa Ngôi Cha,',
        'Cùng Thánh Linh hằng ngự chốn thiên tòa,',
        'Xin dâng Chúa lời tụng ca muôn thuở.',
      ],
    ],
    MIDDAY: ADVENT_MIDDAY_HYMN_STANZAS,
  },
};

// Shared canonical Advent weekday & Sunday templates (Short Readings, Responsories, Intercessions)
// Per Liturgia Horarum / Các Giờ Kinh Phụng Vụ (HĐGMVN), Advent weekdays Mon–Sat share the 6-day
// Advent short reading & intercession cycle while Benedictus antiphons, Magnificat antiphons,
// and Collects are distinct for EVERY SINGLE DAY across Weeks I, II, III, and Dec 17–24.

const SUNDAY_MORNING_READING: AdventShortReading = {
  citation: 'Rm 13, 11b-12',
  text: 'Đã đến lúc anh em phải thức dậy, vì hiện nay ngày Thiên Chúa cứu độ chúng ta đã gần hơn trước kia, khi chúng ta mới tin đạo. Đêm sắp tàn, ngày gần đến. Vậy chúng ta hãy loại bỏ những việc làm đen tối, và cầm lấy vũ khí của sự sáng để chiến đấu.',
};

const SUNDAY_MORNING_RESPONSORY: AdventResponsory = {
  firstLine: 'Lạy Đức Ki-tô, Con Chúa Trời hằng sống, * xin thương xót chúng con.',
  secondLine: 'Chính Ngài sẽ ngự đến trần gian. *',
};

const SUNDAY_EVENING_1_READING: AdventShortReading = {
  citation: '1 Tx 5, 23-24',
  text: 'Nguyện chính Thiên Chúa là nguồn mạch bình an thánh hóa toàn diện con người anh em, để thần trí, tâm hồn và thân xác anh em được gìn giữ vẹn toàn, không gì đáng trách, trong ngày Đức Giê-su Ki-tô, Chúa chúng ta, quang lâm. Đấng kêu gọi anh em là Đấng trung thành: Người sẽ thực hiện điều đó.',
};

const SUNDAY_EVENING_READING: AdventShortReading = {
  citation: 'Pl 4, 4-5',
  text: 'Anh em hãy vui luôn trong niềm vui của Chúa. Tôi nhắc lại: vui lên anh em! Sao cho mọi người thấy anh em sống hiền hòa rộng rãi, Chúa đã gần đến.',
};

const SUNDAY_EVENING_RESPONSORY: AdventResponsory = {
  firstLine: 'Lạy Chúa, * xin tỏ cho chúng con thấy tình thương của Chúa.',
  secondLine: 'Xin ban ơn cứu độ cho chúng con. *',
};

const WEEKDAY_MORNING_RESPONSORY: AdventResponsory = {
  firstLine: 'Giê-ru-sa-lem hỡi, * này Chúa sẽ xuất hiện trên ngươi.',
  secondLine: 'Chính nơi ngươi sẽ rạng ngời vinh quang của Chúa. *',
};

const WEEKDAY_EVENING_RESPONSORY: AdventResponsory = {
  firstLine: 'Lạy Chúa là Chúa Tể càn khôn, * xin đến cùng chúng con và thương giải thoát.',
  secondLine: 'Xin tỏa ánh Tôn Nhan rạng ngời, để chúng con được ơn cứu độ. *',
};

const MIDDAY_TERCE_RESP: AdventResponsory = {
  firstLine: 'Lạy Chúa, chư dân sẽ sợ uy danh Chúa.',
  secondLine: 'Mọi đế vương hoàn cầu úy kính Ngài vinh hiển.',
};

const MIDDAY_SEXT_RESP: AdventResponsory = {
  firstLine: 'Lạy Chúa, xin Ngài nhớ đến con, bởi lòng thương dân Ngài.',
  secondLine: 'Xin ngự đến viếng thăm mà ban ơn cứu độ.',
};

const MIDDAY_NONE_RESP: AdventResponsory = {
  firstLine: 'Lạy Chúa, xin ngự đến, và đừng trì hoãn nữa.',
  secondLine: 'Xin thứ tha tội lỗi cho dân con Ngài.',
};

const OOR_RESP_BY_DOW: Record<AdventWeekdaySlug, AdventResponsory> = {
  sunday: {
    firstLine: 'Hãy đứng thẳng và ngẩng đầu lên,',
    secondLine: 'vì anh em sắp được cứu chuộc.',
  },
  monday: {
    firstLine: 'Lạy Chúa, xin tỏ cho chúng con thấy tình thương của Chúa,',
    secondLine: 'và ban ơn cứu độ cho chúng con.',
  },
  tuesday: {
    firstLine: 'Có tiếng người hô trong hoang địa: Hãy dọn đường cho Chúa,',
    secondLine: 'mở lối cho thẳng để Người đi.',
  },
  wednesday: {
    firstLine: 'Lạy Thiên Chúa, xin phục hồi chúng con,',
    secondLine: 'xin tỏa ánh tôn nhan rạng ngời để chúng con được ơn cứu độ.',
  },
  thursday: {
    firstLine: 'Muôn dân hỡi, lắng nghe Lời Chúa,',
    secondLine: 'và loan đi khắp cõi địa cầu.',
  },
  friday: {
    firstLine: 'Lạy Chúa, xin cho chúng con được hưởng tình thương Chúa,',
    secondLine: 'và ban ơn cứu độ theo lời hứa của Ngài.',
  },
  saturday: {
    firstLine: 'Chúa bày tỏ lời Người cho nhà Gia-cóp,',
    secondLine: 'chiếu chỉ luật điều cho Ít-ra-en.',
  },
};

const ADVENT_SINGLE_MIDDAY_ANTIPHONS: Record<
  'MIDDAY_TERCE' | 'MIDDAY_SEXT' | 'MIDDAY_NONE',
  string
> = {
  MIDDAY_TERCE:
    'Như lời các ngôn sứ đã báo trước, Chúa Cứu Thế sẽ giáng sinh làm người từ lòng Đức Trinh Nữ Ma-ri-a.',
  MIDDAY_SEXT:
    'Thiên Thần Gáp-ri-en nói cùng Đức Ma-ri-a rằng: Kính chào Bà, Bà đầy ân sủng, Thiên Chúa ở cùng Bà, Bà là người có phúc nhất trong giới phụ nữ.',
  MIDDAY_NONE:
    'Đức Ma-ri-a nói: Lời chào như vậy có nghĩa gì? Này hồn tôi bồi hồi xao xuyến, vì tôi sinh hạ Quân Vương mà vẫn nguyên trinh tiết rạng ngời.',
};

/**
 * Authoritative Late Advent (Dec 17–23) Weekday Psalmody Antiphons (Morning & Evening Prayer)
 * indexed by Day of the Week (Mon–Sat) per Liturgia Horarum / Các Giờ Kinh Phụng Vụ (HĐGMVN / kpv.vn).
 * Note: Dec 24 Morning uses its own fixed date antiphons ("Hỡi Bê-lem..."), independent of weekday.
 */
export const LATE_ADVENT_WEEKDAY_PSALM_ANTIPHONS: Record<
  Exclude<AdventWeekdaySlug, 'sunday'>,
  PsalmodyAntiphonTuple
> = {
  monday: [
    'Này Chúa sắp ngự đến, Người cầm đầu mọi vương đế trần gian. Phúc cho ai sẵn sàng nghênh đón Chúa!',
    'Hát lên mừng Chúa một bài ca mới, tán tụng Người đi, từ cùng cõi địa cầu.',
    'Khi Con Người ngự đến, liệu còn thấy niềm tin trên địa cầu nữa chăng?',
  ],
  tuesday: [
    'Chúa sẽ nghiêng trời ngự xuống để cứu độ dân Người.',
    'Xi-on là thành trì vững chắc của ta, có Đấng Cứu Độ làm tường trong lũy ngoài. Ta cứ mở cửa, vì có Thiên Chúa ở cùng ta. Ha-lê-lui-a.',
    'Xin cho cả hoàn cầu biết đường lối Chúa, và muôn nước biết ơn cứu độ của Ngài.',
  ],
  wednesday: [
    'Chúa toàn năng sẽ từ Xi-on ngự đến mà cứu độ dân Người.',
    'Vì lòng mến Xi-on, tôi sẽ không nín lặng tới ngày Đấng Công Chính xuất hiện tựa hừng đông.',
    'Thánh Thần Chúa ngự xuống trên tôi, sai tôi đem Tin Mừng cho người nghèo khổ.',
  ],
  thursday: [
    'Tâm hồn con, lạy Chúa, nguyện xin hướng lên Ngài, xin đến giải thoát con, vì bên Ngài con đang ẩn náu.',
    'Lạy Chúa, xin thưởng công những kẻ trông đợi Ngài, xin cho lời tiên báo của ngôn sứ được mau thể hiện.',
    'Lạy Chúa, xin mau mau trở lại, đừng chậm đến với dân con Ngài.',
  ],
  friday: [
    'Đấng nắm quyền thống trị sẽ từ Xi-on ngự đến, tôn danh Người là "Thiên Chúa ở cùng ta".',
    'Cứ vững tâm bền chí rồi sẽ thấy Chúa phù trợ anh em.',
    'Tôi hằng trông ngóng Chúa, luôn hy vọng vào Thiên Chúa, Đấng cứu độ tôi.',
  ],
  saturday: [
    'Chúa ngự giá từ đỉnh Li-băng, Người rực rỡ khác nào ánh sáng.',
    'Trời cao hỡi, xin cho Vị Công Chính mau giáng trần, tựa sương mát nhỏ sa. Tự ngàn mây, xin Người đến như mưa nhuần tuôn đổ, đất hãy mở ra, cho xuất hiện Đấng cứu đời.',
    'Này Ít-ra-en, hãy sẵn sàng ra nghênh giá Chúa, Người sắp ngự đến rồi!',
  ],
};

const SUNDAY_MIDDAY: AdventDayProperRecord['midday'] = {
  terce: {
    reading: {
      citation: 'Rm 13, 13-14a',
      text: 'Chúng ta hãy ăn ở cho đứng đắn như người đang sống giữa ban ngày: không chè chén say sưa, không chơi bời dâm đãng, cũng không cãi cọ ghen tương. Nhưng anh em hãy mặc lấy Chúa Giê-su Ki-tô.',
    },
    responsory: MIDDAY_TERCE_RESP,
  },
  sext: {
    reading: {
      citation: '1 Tx 3, 12-13',
      text: 'Xin Chúa cho tình thương của anh em đối với nhau và đối với mọi người ngày càng thêm đậm đà thắm thiết, cũng như tình thương của chúng tôi đối với anh em vậy. Như thế, Chúa sẽ cho anh em được bền tâm vững chí, được trở nên thánh thiện, không có gì đáng chê trách, trước nhan Thiên Chúa là Cha chúng ta, trong ngày Đức Giê-su, Chúa chúng ta, quang lâm cùng với các thánh của Người.',
    },
    responsory: MIDDAY_SEXT_RESP,
  },
  none: {
    reading: {
      citation: 'x. 2 Tx 1, 6.7-10',
      text: 'Quả là điều công minh nếu Thiên Chúa trả báo, và cho anh em, những kẻ gặp gian truân, được nghỉ ngơi với chúng tôi. Việc ấy sẽ xảy ra, khi Chúa Giê-su từ trời xuất hiện cùng với các thiên thần hùng mạnh của Người, khi Người ngự đến, để được tôn vinh giữa các thần thánh của Người, và được ngưỡng mộ giữa mọi kẻ đã tin.',
    },
    responsory: MIDDAY_NONE_RESP,
  },
};

const WEEKDAY_READINGS_BY_DOW: Record<
  Exclude<AdventWeekdaySlug, 'sunday'>,
  {
    morning: AdventShortReading;
    evening: AdventShortReading;
    midday: AdventDayProperRecord['midday'];
  }
> = {
  monday: {
    morning: {
      citation: 'Is 2, 3',
      text: 'Muôn dân sẽ bảo nhau: "Đến đây, ta cùng lên núi Chúa, lên đền thờ Thiên Chúa nhà Gia-cóp, để Người dạy ta biết lối của Người, và bước theo đường Người chỉ vẽ." Vì từ Xi-on, thánh luật ban xuống, từ Giê-ru-sa-lem, lời Chúa phán truyền.',
    },
    evening: {
      citation: 'Pl 3, 20b-21',
      text: 'Chúng ta nóng lòng mong đợi Đức Giê-su Ki-tô từ trời đến cứu chúng ta. Người có quyền năng khắc phục muôn loài, và sẽ dùng quyền năng ấy mà biến đổi thân xác yếu hèn của chúng ta nên giống thân xác vinh hiển của Người.',
    },
    midday: {
      terce: {
        reading: {
          citation: 'x. Is 10, 20-21',
          text: 'Đến ngày đó, những người Ít-ra-en sống sót và những kẻ trong nhà Gia-cóp thoát nạn, sẽ dựa vào Đức Chúa, Đấng Thánh của Ít-ra-en, với lòng thành tín. Phần sống sót của Gia-cóp sẽ trở về với Thiên Chúa dũng mãnh.',
        },
        responsory: MIDDAY_TERCE_RESP,
      },
      sext: {
        reading: {
          citation: 'x. Is 10, 24.27',
          text: 'Đây là lời Chúa, Chúa Tể càn khôn phán: Hỡi dân Ta đang sống tại Xi-on, ngươi đừng sợ hãi! Ngày đó Ta sẽ cất hết gánh đè vai ngươi, ách buộc cổ ngươi.',
        },
        responsory: MIDDAY_SEXT_RESP,
      },
      none: {
        reading: {
          citation: 'x. Is 13, 22-14, 1',
          text: 'Thời của Người đã đến gần, ngày của Người sẽ chẳng kéo dài. Thật vậy, Đức Chúa chạnh thương Gia-cóp và sẽ cứu độ Ít-ra-en.',
        },
        responsory: MIDDAY_NONE_RESP,
      },
    },
  },
  tuesday: {
    morning: {
      citation: 'St 49, 10',
      text: 'Chi tộc Giu-đa sẽ chẳng mất ngôi vua, dòng dõi ấy sẽ không mất quyền trị nước, cho tới khi Vị Thiên Sai đến, ấy là Đấng muôn dân trông đợi.',
    },
    evening: {
      citation: 'x. 1 Cr 1, 7b-9',
      text: 'Chúng ta mong đợi ngày Đức Giê-su Ki-tô, Chúa chúng ta, mặc khải vinh quang của Người. Chính Người sẽ làm cho anh em nên vững chắc đến cùng, nhờ thế không ai có thể trách cứ được anh em trong Ngày của Chúa chúng ta là Đức Giê-su Ki-tô. Thiên Chúa là Đấng trung thành, Người đã kêu gọi anh em đến hiệp thông với Con của Người là Đức Giê-su Ki-tô, Chúa chúng ta.',
    },
    midday: {
      terce: {
        reading: {
          citation: 'Gr 23, 5',
          text: 'Này sắp đến những ngày — sấm ngôn của Đức Chúa — Ta sẽ làm nảy sinh cho Đa-vít một chồi non chính trực. Người sẽ lên ngôi trị vì cách khôn ngoan, sẽ thi hành điều công minh chính trực trong xứ sở.',
        },
        responsory: MIDDAY_TERCE_RESP,
      },
      sext: {
        reading: {
          citation: 'Gr 23, 6',
          text: 'Trong những ngày ấy, Giu-đa sẽ được cứu thoát, Ít-ra-en sẽ được sống yên hàn. Và đây là danh hiệu người ta sẽ đặt cho Người: Đức Chúa, Đấng công chính của chúng ta.',
        },
        responsory: MIDDAY_SEXT_RESP,
      },
      none: {
        reading: {
          citation: 'x. Ed 34, 15-16',
          text: 'Chính Ta sẽ chăn dắt chiên của Ta, chính Ta sẽ cho chúng nằm nghỉ — sấm ngôn của Đức Chúa là Chúa Thượng. Con nào bị mất, Ta sẽ đi tìm; con nào đi lạc, Ta sẽ đưa về; con nào bị thương, Ta sẽ băng bó; con nào bệnh tật, Ta sẽ làm cho mạnh khỏe.',
        },
        responsory: MIDDAY_NONE_RESP,
      },
    },
  },
  wednesday: {
    morning: {
      citation: 'Is 7, 14b-15',
      text: 'Này đây Trinh Nữ sẽ thụ thai và sinh hạ con trai, đặt tên là Em-ma-nu-en. Hài Nhi sẽ ăn đồ sữa và mật ong, cho đến tuổi biết phân biệt hay dở mà chọn lựa tốt xấu.',
    },
    evening: {
      citation: '1 Cr 4, 5',
      text: 'Xin anh em đừng vội xét xử điều gì trước kỳ hạn, trước ngày Chúa đến. Chính Người sẽ đưa ra ánh sáng những gì ẩn khuất trong bóng tối, và phơi bày những ý định trong thâm tâm con người. Bấy giờ, mỗi người sẽ được Thiên Chúa khen thưởng đích đáng.',
    },
    midday: {
      terce: {
        reading: {
          citation: 'Is 2, 11',
          text: 'Con mắt tự phụ của người đời sẽ phải hạ xuống, vẻ kiêu căng của phàm nhân sẽ bị uốn cong; ngày ấy, chỉ mình Đức Chúa được tôn vinh cao cả.',
        },
        responsory: MIDDAY_TERCE_RESP,
      },
      sext: {
        reading: {
          citation: 'Is 12, 2',
          text: 'Đây chính là Thiên Chúa cứu độ tôi, tôi tin tưởng và không còn sợ hãi, bởi vì Đức Chúa là sức mạnh tôi, là Đấng tôi ca ngợi, chính Người cứu độ tôi.',
        },
        responsory: MIDDAY_SEXT_RESP,
      },
      none: {
        reading: {
          citation: 'Đn 9, 19',
          text: 'Lạy Chúa, xin lắng nghe! Lạy Chúa, xin thứ tha! Lạy Chúa, xin lưu tâm hành động và đừng trì hoãn nữa, vì danh dự của Ngài, lạy Thiên Chúa của con, bởi lẽ thành của Ngài và dân của Ngài mang danh Ngài.',
        },
        responsory: MIDDAY_NONE_RESP,
      },
    },
  },
  thursday: {
    morning: {
      citation: 'Is 45, 8',
      text: 'Trời cao hỡi, nào gieo sương xuống, mây hãy đổ mưa, mưa đức công bình; đất rộng mở, cho nảy mầm ơn cứu độ, đồng thời chính trực sẽ vươn lên.',
    },
    evening: {
      citation: 'Gc 5, 7-8.9b',
      text: 'Thưa anh em, xin anh em cứ kiên nhẫn cho tới ngày Chúa quang lâm. Kìa xem nhà nông, họ kiên nhẫn chờ đợi cho đất trổ sinh hoa màu quý giá: họ phải đợi cả mưa đầu mùa lẫn mưa cuối mùa. Anh em cũng vậy, hãy kiên nhẫn và bền tâm vững chí, vì ngày Chúa quang lâm đã gần tới. Kìa Vị Thẩm Phán đang đứng ngoài cửa!',
    },
    midday: {
      terce: {
        reading: {
          citation: 'Mk 5, 3-4a',
          text: 'Vị có sứ mạng thống lãnh Ít-ra-en sẽ dựa vào quyền lực Đức Chúa, vào uy danh Đức Chúa, Thiên Chúa của Người mà đứng lên chăn dắt họ. Họ sẽ được an cư lạc nghiệp, vì bấy giờ quyền lực Người sẽ trải rộng ra đến tận cùng cõi đất. Chính Người sẽ đem lại hòa bình.',
        },
        responsory: MIDDAY_TERCE_RESP,
      },
      sext: {
        reading: {
          citation: 'Kg 2, 7.10',
          text: 'Chúa Tể càn khôn phán: Chẳng bao lâu nữa, Ta sẽ làm rung chuyển trái đất, đại dương và lục địa. Đền thờ mới này sẽ vinh quang rực rỡ hơn đền thờ trước, và tại nơi đó, Ta sẽ ban bình an.',
        },
        responsory: MIDDAY_SEXT_RESP,
      },
      none: {
        reading: {
          citation: 'Ml 3, 20-21b',
          text: 'Đối với các ngươi là những kẻ kính sợ danh Ta, mặt trời công chính sẽ mọc lên, mang theo các tia sáng chữa lành bệnh, Đức Chúa các đạo binh phán.',
        },
        responsory: MIDDAY_NONE_RESP,
      },
    },
  },
  friday: {
    morning: {
      citation: 'Gr 30, 21-22',
      text: 'Đây lời Chúa phán: vị thủ lãnh cầm đầu nhà Gia-cóp sẽ là người xuất thân từ chính dòng họ ấy mà ra. Ta sẽ cho vời đến, và người sẽ vào chầu Ta. Các ngươi sẽ là dân Ta chọn, và Ta sẽ là Chúa các ngươi thờ.',
    },
    evening: {
      citation: '2 Pr 3, 8b-9',
      text: 'Đối với Chúa, một ngày ví thể ngàn năm, ngàn năm cũng tựa một ngày. Chúa không chậm trễ thực hiện lời hứa, như có kẻ cho là Người chậm trễ. Kỳ thực Người kiên nhẫn đối với anh em, vì Người không muốn cho ai phải diệt vong, nhưng muốn cho mọi người đi tới chỗ ăn năn hối cải.',
    },
    midday: {
      terce: {
        reading: {
          citation: 'Gr 29, 11.13',
          text: 'Thật vậy, chính Ta biết các kế hoạch Ta định làm cho các ngươi — sấm ngôn của Đức Chúa — kế hoạch thịnh vượng, chứ không phải tai ương, để các ngươi có một tương lai và một niềm hy vọng. Các ngươi sẽ tìm kiếm Ta và sẽ gặp, bởi vì các ngươi hết lòng kiếm tìm Ta.',
        },
        responsory: MIDDAY_TERCE_RESP,
      },
      sext: {
        reading: {
          citation: 'Gr 30, 18',
          text: 'Đức Chúa phán thế này: Này Ta sắp thay đổi vận mệnh các lều trại của Gia-cóp, và chạnh lòng thương các nơi cư ngụ của nó. Thành sẽ được tái thiết trên gò đất cũ, và lâu đài sẽ đứng vững đúng chỗ xưa.',
        },
        responsory: MIDDAY_SEXT_RESP,
      },
      none: {
        reading: {
          citation: 'Br 3, 5-6a',
          text: 'Xin đừng nhớ đến những gian ác của cha ông chúng con, nhưng trong giờ phút này, xin nhớ đến cánh tay và danh thánh Ngài. Vì chính Ngài là Đức Chúa, Thiên Chúa chúng con.',
        },
        responsory: MIDDAY_NONE_RESP,
      },
    },
  },
  saturday: {
    morning: {
      citation: 'Is 11, 1-3a',
      text: 'Từ gốc tổ Gie-sê, sẽ đâm ra một nhánh nhỏ, từ cội rễ ấy, sẽ mọc lên một mầm non. Trên người này, Thần Trí Chúa sẽ ngự lại: Thần Trí khôn ngoan và minh mẫn, Thần Trí mưu lược và hùng dũng, Thần Trí hiểu biết và tôn sùng. Thần Trí sẽ làm cho Người đầy lòng kính sợ Chúa.',
    },
    evening: SUNDAY_EVENING_READING,
    midday: {
      terce: {
        reading: {
          citation: 'Is 4, 2',
          text: 'Ngày đó, chồi non Đức Chúa cho mọc lên sẽ là vinh quang và danh dự, và hoa màu từ ruộng đất trổ sinh sẽ là niềm hãnh diện và tự hào cho những người Ít-ra-en thoát nạn.',
        },
        responsory: MIDDAY_TERCE_RESP,
      },
      sext: {
        reading: {
          citation: 'Is 4, 3',
          text: 'Số còn lại ở Xi-on, tức là những người sống sót tại Giê-ru-sa-lem, sẽ được gọi là thánh: tất cả đều có tên trong sổ bộ Giê-ru-sa-lem để được sống.',
        },
        responsory: MIDDAY_SEXT_RESP,
      },
      none: {
        reading: {
          citation: 'Is 61, 11',
          text: 'Như đất đai làm đâm chồi nảy lộc, như vườn tược cho nở hạt sinh mầm, Chúa cũng sẽ làm trổ hoa công chính, làm trổi vang lời ca ngợi trước mặt muôn dân.',
        },
        responsory: MIDDAY_NONE_RESP,
      },
    },
  },
};

const SUNDAY_INTERCESSIONS_ODD: {
  morning: AdventIntercessions;
  evening: AdventIntercessions;
} = {
  morning: {
    intro:
      'Chúng ta hãy dâng lời cầu nguyện lên Chúa Cha: Người đã ban cho ta biết mong đợi ngày Chúa Giê-su Ki-tô xuất hiện. Ta hãy thưa Người rằng:',
    response: 'Lạy Cha, xin tỏ lòng nhân hậu với chúng con.',
    intentions: [
      'Xin thánh hóa hồn xác chúng con, — và gìn giữ chúng con khỏi làm điều đáng trách, mãi tới ngày Con Cha xuất hiện.',
      'Xin giúp chúng con biết ăn ở ngay lành, — biết sống một cuộc đời chính trực.',
      'Xin cho chúng con mặc lấy Chúa Ki-tô, — và được tràn đầy ân sủng Chúa Thánh Thần.',
      'Xin thúc đẩy chúng con luôn thức tỉnh đợi chờ, — hầu được sẵn sàng ngày Con Cha vinh quang trở lại.',
    ],
  },
  evening: {
    intro:
      'Chúa Giê-su là đường đi, là sự thật, là nguồn sống. Ta hãy tha thiết nài van Người mau đến cứu chuộc ta, và hãy thưa rằng:',
    response: 'Xin Chúa đến ở cùng chúng con.',
    intentions: [
      'Lạy Chúa Giê-su là Con Đấng Tối Cao, chính sứ thần Gáp-ri-en đã báo cho Trinh Nữ Ma-ri-a biết tin Chúa mặc lấy xác phàm, — xin ngự đến lãnh đạo dân Chúa mãi mãi.',
      'Lạy Đấng Thánh Chúa Trời sai đến, trước nhan Chúa, vị tiền hô đã nhảy mừng lúc còn trong dạ mẹ, — xin ngự đến ban niềm vui cứu độ cho khắp cõi trần hoàn.',
      'Lạy Chúa Giê-su là Đấng cứu chuộc loài người, chính thiên sứ đã cho thánh Giu-se biết được danh hiệu của Chúa, — xin ngự đến cứu thoát dân Chúa khỏi xích xiềng tội lỗi.',
      'Lạy Chúa là ánh sáng trần gian, ông Si-mê-on và mọi người công chính đã từng đợi trông Chúa, — xin ngự đến an ủi chúng con.',
      'Lạy Chúa là vầng hồng bất biến, tự trời cao đã thăm viếng chúng con, như lời ông Da-ca-ri-a đã tiên báo, — xin ngự đến chiếu soi những ai ngồi trong bóng tối tử thần.',
    ],
  },
};

const SUNDAY_INTERCESSIONS_EVEN: {
  morning: AdventIntercessions;
  evening: AdventIntercessions;
} = {
  morning: {
    intro:
      'Đức Giê-su Ki-tô là Đấng sẽ phán xét kẻ sống và người chết. Chúng ta hãy thưa Người rằng:',
    response: 'Lạy Chúa Giê-su, xin ngự đến.',
    intentions: [
      'Lạy Chúa Ki-tô, Chúa đến cứu độ người tội lỗi, — xin gìn giữ chúng con khỏi mọi cơn cám dỗ ngặt nghèo.',
      'Chúng con tin Chúa sẽ trở lại uy nghi mà phán xét muôn người, — xin tỏ cho chúng con thấy quyền năng Chúa cứu độ chúng nhân.',
      'Xin trợ giúp chúng con luôn can đảm tuân giữ giới răn Chúa, — để sống đời bác ái, mà đợi chờ Chúa trở lại trần gian.',
      'Lạy Chúa đáng muôn đời chúc tụng, xin cho chúng con biết kiên trì tỉnh thức, — để khi Chúa đến, chúng con được vui mừng đón tiếp Chúa.',
    ],
  },
  evening: {
    intro:
      'Anh chị em thân mến, Đức Ki-tô đã giáng trần cứu độ chúng nhân. Ta hãy tin tưởng nguyện xin Người:',
    response: 'Lạy Chúa Giê-su, xin ngự đến.',
    intentions: [
      'Lạy Chúa Ki-tô, nhờ mầu nhiệm Nhập Thể, Chúa cho con người được chiêm ngưỡng vinh quang Thiên Chúa, — xin ngự đến ban cho chúng con sinh lực dồi dào.',
      'Chúa đã mang lấy xác phàm yếu đuối của chúng con, — xin xử với chúng con theo lượng từ bi của Chúa.',
      'Xưa kia Chúa đã mang thân phận tôi đòi hầu cứu thế nhân khỏi tội ác, — một mai khi Chúa trở lại vinh quang, xin cũng thương đón nhận chúng con.',
      'Chúa là ánh sáng chiếu soi mọi tâm hồn tin tưởng, — xin cho các tín hữu đã qua đời được chiêm ngưỡng Nhan Thánh Chúa muôn đời.',
    ],
  },
};

const SUNDAY_FIRST_VESPERS_INTERCESSIONS_ODD: AdventIntercessions = {
  intro:
    'Chúa Ki-tô đem lại niềm vui đầy tràn cho những ai mong đợi Người. Ta hãy dâng lên Người những lời khẩn cầu tha thiết:',
  response: 'Lạy Chúa Giê-su, xin ngự đến và đừng trì hoãn.',
  intentions: [
    'Lạy Chúa Ki-tô là nguồn vui cho những ai trông đợi Chúa, — xin ngự đến ở giữa chúng con để làm cho niềm vui chúng con nên trọn vẹn.',
    'Xin thương viếng thăm Hội Thánh đang thao thức mong chờ Chúa, — và làm cho mọi tín hữu biết chuẩn bị tâm hồn đón mừng ngày Chúa giáng sinh.',
    'Xin soi sáng những nhà lãnh đạo các quốc gia biết tìm kiếm công lý và hòa bình, — để mọi dân tộc được sống an vui thịnh vượng.',
    'Xin an ủi những người nghèo khổ, bệnh tật và sầu phiền, — để họ nhận ra Chúa đang ở rất gần bên họ.',
    'Xin thương đón nhận các tín hữu đã qua đời vào hưởng ánh sáng tôn nhan Chúa, — để họ cùng chư thánh ca ngợi Chúa muôn đời.',
  ],
};

const SUNDAY_FIRST_VESPERS_INTERCESSIONS_EVEN: AdventIntercessions = {
  intro:
    'Anh chị em thân mến, chúng ta hãy khiêm tốn cầu xin Đức Ki-tô, sinh làm con Trinh Nữ Ma-ri-a. Ta hãy hoan hỷ kêu lên rằng :',
  response: 'Lạy Chúa Giê-su, xin ngự đến.',
  intentions: [
    'Lạy Con Một Thiên Chúa, Chúa sẽ đến như vị sứ thần của giao ước, - xin làm cho mọi người nhận biết và đón tiếp Chúa với cả tấm lòng thành.',
    'Chúa là Con Chúa Cha từ trước muôn đời, nhưng mặc lấy xác phàm trong lòng Trinh Nữ Ma-ri-a, - xin tẩy rửa chúng con sạch mọi lỗi lầm con người thường mắc phải.',
    'Chúa chính là sự sống, mà đã giáng trần để phải chết như một phàm nhân, - xin giải thoát chúng con khỏi chết muôn đời.',
    'Ước chi ngày phán xét, khi ngự đến thưởng phạt trần gian, Chúa lấy lòng nhân hậu mà đón nhận chúng con, - như xưa nay Chúa đã từng khoan dung tha thứ những lỗi lầm của chúng con.',
    'Lạy Chúa Ki-tô, Chúa đã chết để giải thoát vong nhân, - xin nhậm lời chúng con cầu nguyện cho những kẻ đã qua đời.',
  ],
};

const WEEKDAY_INTERCESSIONS_BY_DOW: Record<
  Exclude<AdventWeekdaySlug, 'sunday'>,
  { morning: AdventIntercessions; evening: AdventIntercessions }
> = {
  monday: {
    morning: {
      intro:
        'Đức Ki-tô, Con Chúa Trời hằng sống, sẽ dẫn đưa chúng ta tới nguồn ánh sáng, để chúng ta được chiêm ngưỡng sự công chính thánh thiện của Người. Ta hãy tin tưởng mà cầu nguyện:',
      response: 'Lạy Chúa Giê-su, xin ngự đến.',
      intentions: [
        'Lạy Chúa là ánh sáng chẳng bao giờ tắt, rực rỡ bừng lên để xua tan mù quáng của người đời, — xin Chúa đến thức tỉnh chúng con và ban cho chúng con một đức tin sống động.',
        'Xin chiếu tỏa ánh sáng làm phấn khởi lòng người, — để suốt ngày chúng con sống vững dạ an tâm.',
        'Xin dạy chúng con đức nhân từ trọn hảo, — để chúng con biết sống hòa thuận với mọi người.',
        'Xin đến tạo dựng cho chúng con một thế giới mới, — một thế giới xây dựng trên công lý và hòa bình.',
      ],
    },
    evening: {
      intro:
        'Những ai trở về với Đức Ki-tô đều được Người giải thoát khỏi tay tử thần. Vì thế, ta hãy hướng về Người mà tha thiết nguyện xin:',
      response: 'Lạy Chúa, xin ngự đến và cứu độ chúng con.',
      intentions: [
        'Lạy Chúa Giê-su, Chúa Cha đã xức dầu tấn phong Chúa làm Vị Cứu Tinh nhân loại, — xin Chúa mau giải thoát chúng con.',
        'Chính Chúa đã từ trời xuống thế, — xin cứu chúng con khỏi sa vòng tội lỗi.',
        'Chúa đã đến quy tụ con cái Thiên Chúa đang tản mác khắp nơi, — xin cho mọi dân nước nhận biết ơn cứu độ của Chúa.',
        'Chúa là sự sống lại và là sự sống, — xin cho những anh chị em đã qua đời được phục sinh vinh hiển với Chúa.',
      ],
    },
  },
  tuesday: {
    morning: {
      intro:
        'Thiên Chúa là Cha toàn năng sẽ giơ tay ra để nắm quyền điều khiển những kẻ được tuyển chọn làm dân riêng Người. Vậy chúng ta hãy dâng lời cầu khẩn:',
      response: 'Lạy Chúa, nguyện cho khắp trần gian nhận biết vương quyền của Chúa.',
      intentions: [
        'Xin trợ giúp chúng con biết thật lòng ăn năn hối cải, — hầu đón nhận vương quyền Chúa đã gần tới.',
        'Xin dọn đường mở lối cho Ngôi Lời ngự vào lòng chúng con, — để đời sống chúng con phản chiếu vinh quang Người giữa trần thế.',
        'Xin san bằng tính kiêu ngạo chúng con như san bằng đồi núi, — xin bồi đắp những khiếm khuyết chúng con, như bồi đắp lũng sâu.',
        'Xin phá đổ những bức tường thù hận chia rẽ các quốc gia, — và mở rộng những con đường hòa giải người với người.',
      ],
    },
    evening: {
      intro:
        'Ngôi Lời hằng hữu đã mặc lấy xác phàm, hầu mở con đường mới dẫn ta về sống tại thiên quốc. Ta hãy khiêm tốn cầu xin Người:',
      response: 'Lạy Chúa, xin ngự đến và cứu độ chúng con.',
      intentions: [
        'Chúa là Đấng làm cho chúng con được sống, được hoạt động và hiện hữu, — xin ngự đến mặc khải cho chúng con biết mình là con cái Chúa Cha.',
        'Chúa chẳng hề xa cách một ai trong chúng con, — xin mau mau xuất hiện cho mọi kẻ tìm Chúa được thấy Chúa tỏ tường.',
        'Chúa phù trợ những ai nghèo khó, an ủi những tâm hồn khổ đau, — xin trả tự do cho người bị áp bức, đem niềm vui cho kẻ buồn sầu.',
        'Chúa không muốn cho một ai phải chết, mà còn muốn họ được sống mãi, — xin giải cứu mọi người đã chết và hết thảy chúng con cho khỏi chết muôn đời.',
      ],
    },
  },
  wednesday: {
    morning: {
      intro:
        'Ngôi Lời đã muốn sinh sống giữa loài người để chúng ta được chiêm ngưỡng vinh quang Chúa. Chúng ta hãy vui mừng tin tưởng mà tung hô rằng:',
      response: 'Lạy Đức Em-ma-nu-en, xin ở cùng chúng con.',
      intentions: [
        'Lạy Quân Vương công bình chính trực, — xin bênh vực dân nghèo và giải thoát người bị áp bức.',
        'Lạy Đức Vua hòa bình, Chúa rèn giáo mác nên liềm nên hái và đúc gươm đao thành cuốc thành cầy, — xin biến hận thù ra yêu thương, đổi nguyền rủa thành lời chúc phúc.',
        'Chúa chẳng cứ bề ngoài mà xét xử, — xin đón nhận những ai thực sự thuộc về Chúa.',
        'Chúa sẽ ngự mây trời mà đến thật oai phong rực rỡ, — xin đừng để chúng con phải xấu hổ thẹn thùng khi ra trước mặt Chúa.',
      ],
    },
    evening: {
      intro:
        'Thiên Chúa Cha đã sai Con Một đem hòa bình vĩnh cửu cho muôn dân. Chúng ta hãy đồng thanh cầu khẩn:',
      response: 'Lạy Chúa, nguyện cho khắp trần gian nhận biết vương quyền Chúa.',
      intentions: [
        'Lạy Chúa là Cha chí thánh, xin ngự đến viếng thăm Hội Thánh, — là vườn nho chính tay Chúa đã trồng.',
        'Chúa là Đấng muôn đời thành tín, — xin nhớ đến mọi con cháu Áp-ra-ham mà thực hiện lời Chúa hứa cùng bao tổ phụ.',
        'Lạy Chúa rất nhân từ, xin nhìn đến muôn vàn dân nước, — để khi nhận ơn Chúa phù trợ, họ dâng lời cảm tạ tri ân.',
        'Xin cũng thương nhớ đến mọi kẻ ly trần trong bình an của Chúa, — và cho hưởng vinh quang với Con Một Chúa trên quê trời.',
      ],
    },
  },
  thursday: {
    morning: {
      intro:
        'Đức Ki-tô là Ngôi Lời khôn ngoan thượng trí, là Thiên Chúa vinh hiển quyền năng đã vui sướng ở với loài người. Chúng ta hãy tin tưởng cầu nguyện:',
      response: 'Lạy Chúa, xin ở gần chúng con luôn mãi.',
      intentions: [
        'Chúa đã gọi chúng con sống dưới vương quyền của Chúa, để được ơn soi sáng hướng dẫn, — xin dạy chúng con biết ăn ở thế nào cho đẹp lòng Thiên Chúa trong mọi sự.',
        'Chúa sống giữa chúng con, mà người đời chẳng ai nhận biết, — xin tỏ Thánh Nhan cho thiên hạ được tường.',
        'Chúa thấu hiểu chúng con hơn cả chúng con nữa, — xin cho chúng con thêm lòng tin cậy Chúa là Đấng cứu độ trần gian.',
        'Chúa là nguồn mạch ơn thánh hóa, — xin giữ gìn chúng con luôn thánh thiện và tinh tuyền, mãi cho tới ngày Chúa quang lâm.',
      ],
    },
    evening: {
      intro:
        'Đức Ki-tô quả là ánh sáng rực rỡ, chiếu soi những người ngồi dưới bóng tối tử thần. Vậy ta hãy dâng lời cầu nguyện:',
      response: 'Lạy Chúa Giê-su, xin ngự đến.',
      intentions: [
        'Lạy Ngôi Lời hằng hữu, thuở ban sơ, chính Chúa đã tạo thành vạn vật, rồi trong thời sau hết, lại mặc lấy xác phàm chúng con, — xin đến và giải thoát chúng con khỏi chết muôn đời.',
        'Chúa là ánh sáng muôn đời, soi dẫn mọi người nơi trần thế, — xin mau đến, hầu xua tan bóng tối trong tâm hồn ngu muội chúng con.',
        'Chúa là Con Một hằng ở bên Chúa Cha, — xin đến kể cho chúng con nghe về lòng nhân hậu từ bi của Người.',
        'Chúa đến giữa chúng con như một người phàm, — xin làm cho những ai đón nhận Chúa được trở thành con cái Chúa Cha.',
        'Ai gõ cửa thì Chúa mở cho, — xin thương nhận những ai đang chờ chực ngoài cửa thiên cung, cho họ vào dự tiệc cưới muôn đời.',
      ],
    },
  },
  friday: {
    morning: {
      intro:
        'Thiên Chúa Cha đã quyết định sai Con Một đến làm cho nhân loại nhận thấy vinh quang của Người. Nào chúng ta hoan hỷ cầu xin:',
      response: 'Lạy Chúa, nguyện cho khắp trần gian nhận biết danh thánh Chúa.',
      intentions: [
        'Xin dạy chúng con hằng biết đón nhận nhau, — như chính Đức Ki-tô đã đón nhận chúng con, để làm hiển danh Chúa.',
        'Xin làm cho chúng con càng tin tưởng, thì càng được hoan hỷ và bình an, — để chúng con luôn trông cậy vào sức mạnh của Chúa Thánh Thần.',
        'Xin dủ lòng lân tuất mà trợ giúp mọi người, — xin đến với những kẻ đang trông đợi Chúa, dầu họ chưa biết Chúa là ai.',
        'Chúa kêu gọi và thánh hóa những người được tuyển chọn, — xin nâng đỡ chúng con là kẻ tội lỗi và ban cho được hưởng vinh phúc muôn đời.',
      ],
    },
    evening: {
      intro:
        'Đức Ki-tô là Mục Tử chăm sóc linh hồn ta. Ta hãy tin tưởng dâng lên lời cầu nguyện:',
      response: 'Lạy Chúa, xin mở lòng nhân hậu giáng phúc cho chúng con.',
      intentions: [
        'Lạy Mục Tử nhân lành đã hy sinh mạng sống vì đoàn chiên, — xin đưa hết mọi người vào trong Giáo Hội.',
        'Xin nâng đỡ những người lãnh đạo dân Chúa trên con đường lữ thứ trần gian, — để các ngài tận tâm phục vụ đoàn chiên Chúa, tới ngày Chúa trở lại.',
        'Xin tuyển chọn trong hàng ngũ chúng con những sứ giả Lời Chúa, — để họ rao giảng Tin Mừng cho mọi nước mọi dân.',
        'Xin thương xót những ai làm lụng vất vả mà cứ gặp thất bại trên đường đời, — xin cho họ được bạn bè ủi an nâng đỡ.',
        'Những ai khi sống ở trần gian đã biết nghe Lời Chúa, — xin mở cửa thiên đàng cho họ vào hưởng phúc trường sinh.',
      ],
    },
  },
  saturday: {
    morning: {
      intro:
        'Từ ngàn xưa Chúa Cha đã sắp đặt chương trình cứu độ dân Người. Chúng ta hãy dâng lời nguyện xin:',
      response: 'Lạy Chúa, xin giữ gìn chúng con.',
      intentions: [
        'Chúa đã hứa ban Đức Ki-tô, Đấng thánh hóa mọi người, — xin làm cho Giáo Hội ngày càng nên thánh.',
        'Xin uốn nắn lòng người biết sẵn sàng đón nghe Lời Chúa, — và củng cố tín hữu trong cuộc đời thánh thiện.',
        'Xin Thánh Thần Chúa giữ gìn chúng con trong tình bác ái, — để trong ngày Con Chúa ngự đến, chúng con đáng được Người xót thương.',
        'Lạy Chúa nhân từ, xin giúp chúng con được vững lòng bền chí, — mãi đến ngày Chúa Ki-tô vinh hiển quang lâm.',
      ],
    },
    evening: SUNDAY_INTERCESSIONS_ODD.evening,
  },
};

function makeEarlyWeekdayRecord(params: {
  key: AdventDayKey;
  titleVi: string;
  dow: Exclude<AdventWeekdaySlug, 'sunday'>;
  benedictusAntiphon: string;
  magnificatAntiphon: string;
  collect: string;
}): AdventDayProperRecord {
  const readings = WEEKDAY_READINGS_BY_DOW[params.dow];
  const intercessions = WEEKDAY_INTERCESSIONS_BY_DOW[params.dow];
  return {
    key: params.key,
    titleVi: params.titleVi,
    phase: 'EARLY_ADVENT',
    invitatoryAntiphon: ADVENT_INVITATORY.early,
    officeOfReadingsResponsory: OOR_RESP_BY_DOW[params.dow],
    morning: {
      shortReading: readings.morning,
      responsory: WEEKDAY_MORNING_RESPONSORY,
      benedictusAntiphon: params.benedictusAntiphon,
      intercessions: intercessions.morning,
    },
    midday: readings.midday,
    evening: {
      shortReading: readings.evening,
      responsory: WEEKDAY_EVENING_RESPONSORY,
      magnificatAntiphon: params.magnificatAntiphon,
      intercessions: intercessions.evening,
    },
    collect: params.collect,
  };
}

const ADVENT_SUNDAY_OOR_ANTIPHONS: PsalmodyAntiphonTuple = [
  'Này Đức Vua cao cả đang ngự đến, Người là Đấng cứu độ trần gian.',
  'Nào thiếu nữ Giê-ru-sa-lem, hãy vui mừng hớn hở, vì kìa Đức Vua của ngươi đang ngự đến cùng ngươi.',
  'Ngày Đức Vua cao cả ngự đến, lòng chúng ta phải thật tinh tuyền, để xứng đáng ra nghênh đón Người.',
];

function makeSundayRecord(params: {
  key: AdventDayKey;
  titleVi: string;
  phase: 'EARLY_ADVENT' | 'LATE_ADVENT';
  oddWeek: boolean;
  officeOfReadingsPsalmAntiphons?: PsalmodyAntiphonTuple;
  morningPsalmAntiphons: PsalmodyAntiphonTuple;
  benedictusAntiphon: string;
  eveningIPsalmAntiphons: PsalmodyAntiphonTuple;
  eveningIMagnificatAntiphon: string;
  eveningIIPsalmAntiphons: PsalmodyAntiphonTuple;
  magnificatAntiphon: string;
  collect: string;
}): AdventDayProperRecord {
  const intercessions = params.oddWeek ? SUNDAY_INTERCESSIONS_ODD : SUNDAY_INTERCESSIONS_EVEN;
  const eveningIIntercessions = params.oddWeek
    ? SUNDAY_FIRST_VESPERS_INTERCESSIONS_ODD
    : SUNDAY_FIRST_VESPERS_INTERCESSIONS_EVEN;
  return {
    key: params.key,
    titleVi: params.titleVi,
    phase: params.phase,
    invitatoryAntiphon:
      params.phase === 'LATE_ADVENT' ? ADVENT_INVITATORY.late : ADVENT_INVITATORY.early,
    officeOfReadingsPsalmAntiphons:
      params.officeOfReadingsPsalmAntiphons ?? ADVENT_SUNDAY_OOR_ANTIPHONS,
    officeOfReadingsResponsory: OOR_RESP_BY_DOW.sunday,
    morning: {
      psalmAntiphons: params.morningPsalmAntiphons,
      shortReading: SUNDAY_MORNING_READING,
      responsory: SUNDAY_MORNING_RESPONSORY,
      benedictusAntiphon: params.benedictusAntiphon,
      intercessions: intercessions.morning,
    },
    midday: SUNDAY_MIDDAY,
    eveningI: {
      psalmAntiphons: params.eveningIPsalmAntiphons,
      shortReading: SUNDAY_EVENING_1_READING,
      responsory: SUNDAY_EVENING_RESPONSORY,
      magnificatAntiphon: params.eveningIMagnificatAntiphon,
      intercessions: eveningIIntercessions,
    },
    evening: {
      psalmAntiphons: params.eveningIIPsalmAntiphons,
      shortReading: SUNDAY_EVENING_READING,
      responsory: SUNDAY_EVENING_RESPONSORY,
      magnificatAntiphon: params.magnificatAntiphon,
      intercessions: intercessions.evening,
    },
    collect: params.collect,
  };
}

function makeLateAdventRecord(params: {
  key: AdventDayKey;
  titleVi: string;
  invitatoryAntiphon?: string;
  officeOfReadingsPsalmAntiphons?: PsalmodyAntiphonTuple;
  morningPsalmAntiphons: PsalmodyAntiphonTuple;
  eveningPsalmAntiphons?: PsalmodyAntiphonTuple;
  oorResponsory: AdventResponsory;
  morningReading: AdventShortReading;
  morningResponsory?: AdventResponsory;
  eveningReading: AdventShortReading;
  eveningResponsory?: AdventResponsory;
  midday: AdventDayProperRecord['midday'];
  morningIntercessions: AdventIntercessions;
  eveningIntercessions: AdventIntercessions;
  benedictusAntiphon: string;
  magnificatAntiphon: string;
  collect: string;
}): AdventDayProperRecord {
  return {
    key: params.key,
    titleVi: params.titleVi,
    phase: 'LATE_ADVENT',
    invitatoryAntiphon: params.invitatoryAntiphon ?? ADVENT_INVITATORY.late,
    officeOfReadingsPsalmAntiphons: params.officeOfReadingsPsalmAntiphons,
    officeOfReadingsResponsory: params.oorResponsory,
    morning: {
      psalmAntiphons: params.morningPsalmAntiphons,
      shortReading: params.morningReading,
      responsory: WEEKDAY_MORNING_RESPONSORY,
      benedictusAntiphon: params.benedictusAntiphon,
      intercessions: params.morningIntercessions,
    },
    midday: params.midday,
    evening: {
      psalmAntiphons: params.eveningPsalmAntiphons ?? params.morningPsalmAntiphons,
      shortReading: params.eveningReading,
      responsory: WEEKDAY_EVENING_RESPONSORY,
      magnificatAntiphon: params.magnificatAntiphon,
      intercessions: params.eveningIntercessions,
    },
    collect: params.collect,
  };
}

/**
 * Complete authoritative Advent Proper dictionary (29 keys: Sun I through Dec 24).
 */
export const ADVENT_PROPER_BY_KEY: Record<AdventDayKey, AdventDayProperRecord> = {
  // =========================================================================
  // TUẦN I MÙA VỌNG (Chúa Nhật I – Thứ Bảy Tuần I)
  // =========================================================================
  advent_week_1_sunday: makeSundayRecord({
    key: 'advent_week_1_sunday',
    titleVi: 'Chúa Nhật I Mùa Vọng',
    phase: 'EARLY_ADVENT',
    oddWeek: true,
    morningPsalmAntiphons: [
      'Trong ngày đó, núi đồi sẽ tuôn tràn rượu ngọt, non cao sẽ chảy sữa tuôn mật. Ha-lê-lui-a.',
      'Hỡi núi Xi-on, hãy trỗi dậy, hãy vui mừng hoan hỉ, vì Đức Chúa, Thiên Chúa của ngươi, sắp ngự đến. Ha-lê-lui-a.',
      'Này Đức Vua Cao Cả sẽ ngự đến với uy quyền dũng mãnh để cứu độ muôn dân. Ha-lê-lui-a.',
    ],
    benedictusAntiphon:
      'Chúa Thánh Thần sẽ ngự xuống trên Bà, hỡi Đức Ma-ri-a, Bà đừng sợ, vì Bà sẽ cưu mang Con Thiên Chúa. Ha-lê-lui-a.',
    eveningIPsalmAntiphons: [
      'Ngày ấy, núi đồi sẽ tuôn đổ rượu ngọt, gò nỗng sẽ tràn trề sữa tươi. Ha-lê-lui-a.',
      'Thiếu nữ Xi-on hỡi, hãy vui mừng hoan hỷ, thiếu nữ Giê-ru-sa-lem ơi, hãy nhảy múa reo hò. Ha-lê-lui-a.',
      'Này Chúa sẽ ngự đến, cùng với toàn thể chư thánh của Người, và ngày ấy sẽ bừng lên một nguồn sáng lớn lao. Ha-lê-lui-a.',
    ],
    eveningIMagnificatAntiphon:
      'Này danh Đức Chúa từ phương xa ngự đến, vinh quang Người bao trùm cả hoàn cầu.',
    eveningIIPsalmAntiphons: [
      'Hò reo lên, thiếu nữ Xi-on hỡi, này thiếu nữ Giê-ru-sa-lem, hãy múa hát tưng bừng.',
      'Vua chúng ta là Đức Ki-tô sẽ ngự đến; chính Người là Chiên Thiên Chúa đến gánh tội trần gian, như lời thánh Gio-an đã rao truyền.',
      'Chúa Giê-su đã phán: Này Ta sắp đến rồi. Ngay lúc đến, Ta sẽ thưởng công trị tội cho ai nấy xứng việc họ làm.',
    ],
    magnificatAntiphon:
      'Đức Chúa sắp ngự đến từ trời cao, phúc cho ai sẵn sàng ra đón tiếp Người. Ha-lê-lui-a.',
    collect:
      'Lạy Chúa Cha toàn năng, xin cho đoàn tín hữu chúng con hằng quyết tâm làm việc thiện mà đón chào Con Chúa đang ngự đến xét xử trần gian. Nhờ đó, chúng con sẽ được Người cho ở bên hữu và gọi vào hưởng phúc Nước Trời. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_1_monday: makeEarlyWeekdayRecord({
    key: 'advent_week_1_monday',
    titleVi: 'Thứ Hai Tuần I Mùa Vọng',
    dow: 'monday',
    benedictusAntiphon:
      'Giê-ru-sa-lem hỡi, hãy ngước nhìn Đức Vua lẫm liệt oai phong; này Vị Cứu Tinh ngự đến giải thoát ngươi khỏi xiềng xích gông cùm.',
    magnificatAntiphon:
      'Chúa đã sai thiên thần báo tin cho Trinh Nữ Ma-ri-a, và Trinh Nữ thụ thai bởi quyền năng Chúa Thánh Thần.',
    collect:
      'Lạy Chúa là Đấng chúng con tôn thờ, xin cho chúng con hằng tha thiết đợi chờ Đức Ki-tô ngự đến, để khi đến gõ cửa, Người thấy chúng con đang tỉnh thức cầu nguyện, và hân hoan ca tụng Người. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_1_tuesday: makeEarlyWeekdayRecord({
    key: 'advent_week_1_tuesday',
    titleVi: 'Thứ Ba Tuần I Mùa Vọng',
    dow: 'tuesday',
    benedictusAntiphon:
      'Từ cội rễ Gie-sê, sẽ đâm ra một nhánh nhỏ, vinh quang Chúa sẽ phủ khắp hoàn cầu, hết mọi người sẽ được chiêm ngưỡng Vị Cứu Tinh của Chúa.',
    magnificatAntiphon:
      'Hãy tìm Chúa lúc Người còn cho gặp, kêu cầu đi khi Người đang ở gần. Ha-lê-lui-a.',
    collect:
      'Lạy Chúa, xin nghe lời chúng con cầu khẩn, mà ban ơn trợ giúp cho những người đang vất vả lầm than. Ước chi sự hiện diện của Đức Ki-tô Con Chúa giáng trần làm cho chúng con được nức lòng phấn khởi, và gìn giữ chúng con khỏi sa vòng tội lỗi. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_1_wednesday: makeEarlyWeekdayRecord({
    key: 'advent_week_1_wednesday',
    titleVi: 'Thứ Tư Tuần I Mùa Vọng',
    dow: 'wednesday',
    benedictusAntiphon:
      'Vị sẽ đến sau tôi thì cao trọng hơn tôi, ngay cởi dép cho Người, tôi cũng còn chưa đáng.',
    magnificatAntiphon:
      'Từ Xi-on, thánh luật ban xuống, từ Giê-ru-sa-lem, lời Chúa phán truyền.',
    collect:
      'Lạy Thiên Chúa là Cha nhân lành, xin đổ ơn thần lực mà chuẩn bị tâm hồn chúng con; để tới ngày Con Chúa đến xét xử trần gian, chúng con đáng được Người cho vào dự tiệc thiên quốc và được thưởng thức bánh bởi trời do chính Người thết đãi. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_1_thursday: makeEarlyWeekdayRecord({
    key: 'advent_week_1_thursday',
    titleVi: 'Thứ Năm Tuần I Mùa Vọng',
    dow: 'thursday',
    benedictusAntiphon:
      'Tôi đợi chờ Chúa cứu độ tôi và khi Người gần tới, lòng tôi càng hy vọng.',
    magnificatAntiphon:
      'Bà Ê-li-sa-bét được đầy ơn Thánh Thần liền kêu lớn tiếng: Em là người có phúc nhất trong giới phụ nữ, và người con em đang cưu mang cũng được chúc phúc.',
    collect:
      'Lạy Chúa, xin biểu dương uy quyền, và lấy thần lực mà nâng đỡ chúng con, để mặc dầu tội lỗi chúng con cản trở, Chúa vẫn mở lượng khoan hồng sớm thực hiện chương trình cứu độ chúng con. Chúng con cầu xin nhờ Đức Giê-su Ki-tô, Con Chúa, là Thiên Chúa và là Chúa chúng con, Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_1_friday: makeEarlyWeekdayRecord({
    key: 'advent_week_1_friday',
    titleVi: 'Thứ Sáu Tuần I Mùa Vọng',
    dow: 'friday',
    benedictusAntiphon:
      'Này Thiên Chúa làm người, thuộc hoàng tộc Đa-vít, sẽ ngự đến và lên ngôi cửu trùng. Ha-lê-lui-a.',
    magnificatAntiphon:
      'Ta đã gọi Con Ta ra khỏi Ai-cập, Người sẽ đến cứu độ dân Người.',
    collect:
      'Lạy Chúa Giê-su, xin biểu dương uy quyền và ngự đến, vì chỉ mình Chúa mới có thể giải thoát và cứu độ chúng con khỏi mọi cơn nguy khốn chính tội lỗi chúng con đã gây nên. Chúa hằng sống và hiển trị cùng Thiên Chúa Cha, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_1_saturday: makeEarlyWeekdayRecord({
    key: 'advent_week_1_saturday',
    titleVi: 'Thứ Bảy Tuần I Mùa Vọng',
    dow: 'saturday',
    benedictusAntiphon:
      'Xi-on hỡi, đừng sợ hãi chi: Này Chúa ngươi đã gần ngự đến.',
    magnificatAntiphon:
      'Ông Gio-an Tẩy Giả xuất hiện trong hoang địa và lên tiếng giảng rằng: Anh em hãy sám hối vì Nước Trời đã đến gần.',
    collect:
      'Lạy Thiên Chúa toàn năng, Chúa đã sai Con Một giáng trần để cứu loài người khỏi vòng tội lỗi, này chúng con đang tha thiết đợi trông tình thương Chúa từ trời cao đổ xuống. Xin ban ơn giải thoát để chúng con thành những người thật sự tự do. Chúng con cầu xin nhờ Đức Giê-su Ki-tô, Con Chúa, là Thiên Chúa và là Chúa chúng con, Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),

  // =========================================================================
  // TUẦN II MÙA VỌNG (Chúa Nhật II – Thứ Bảy Tuần II)
  // =========================================================================
  advent_week_2_sunday: makeSundayRecord({
    key: 'advent_week_2_sunday',
    titleVi: 'Chúa Nhật II Mùa Vọng',
    phase: 'EARLY_ADVENT',
    oddWeek: false,
    morningPsalmAntiphons: [
      'Này Chúa sẽ ngự đến trên đám mây trời, với quyền năng lớn lao. Ha-lê-lui-a.',
      'Giê-ru-sa-lem hỡi, hãy vui mừng hớn hở, vì Đấng Cứu Độ sắp đến thăm ngươi. Ha-lê-lui-a.',
      'Ta sẽ đặt ơn cứu độ tại Xi-on, và ban vinh quang Ta cho Ít-ra-en. Ha-lê-lui-a.',
    ],
    benedictusAntiphon:
      'Đang ngồi tù, ông Gio-an được nghe biết những việc Đức Ki-tô làm, liền sai hai môn đệ tới hỏi: "Thầy có phải là Đấng Thiên Chúa sai đến không, hay chúng tôi còn phải đợi ai khác?"',
    eveningIPsalmAntiphons: [
      'Này đây, Đức Chúa sẽ ngự đến trong ánh hào quang, Người sẽ mở mắt cho các tôi tớ Người thấy rõ. Ha-lê-lui-a.',
      'Này đây, Đức Chúa sẽ ngự trên mây trời mà đến đầy quyền năng vinh hiển. Ha-lê-lui-a.',
      'Xi-on là thành trì kiên cố của ta, Đức Chúa đặt ơn cứu độ làm tường lũy bao quanh; hãy mở rộng các cổng thành ra, vì Thiên Chúa ở cùng ta. Ha-lê-lui-a.',
    ],
    eveningIMagnificatAntiphon:
      'Lạy Chúa, xin đến cứu độ chúng con trong bình an, để chúng con được vui mừng trước Nhan Thánh Chúa với một tấm lòng chân thành.',
    eveningIIPsalmAntiphons: [
      'Này đây Chúa quyền uy cao cả sẽ ngự trên mây trời mà đến. Ha-lê-lui-a.',
      'Chỉ nay mai là Chúa xuất hiện, Người chẳng lừa dối đâu. Nếu có chậm, hãy cứ đợi chờ, vì Người sẽ đến, chứ không còn trì hoãn. Ha-lê-lui-a.',
      'Chúa là Vua lãnh đạo chúng ta, sẽ ngự đến cứu độ dân Người.',
    ],
    magnificatAntiphon:
      'Ngài là Đấng phải đến sau tôi, nhưng đã có trước tôi; tôi không đáng cởi quai dép cho Ngài.',
    collect:
      'Lạy Thiên Chúa toàn năng ái tuất, xin đừng để chúng con mải mê thế sự, mà chẳng còn hăm hở đi đón mừng Con Chúa, nhưng xin dạy chúng con biết ham thích những sự trên trời, hầu được cùng Người vui hưởng phúc trường sinh. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_2_monday: makeEarlyWeekdayRecord({
    key: 'advent_week_2_monday',
    titleVi: 'Thứ Hai Tuần II Mùa Vọng',
    dow: 'monday',
    benedictusAntiphon:
      'Này đây Đức Vua ngự đến, là Chúa Tể hoàn cầu; chính Người sẽ cất đi cái ách nô lệ trên vai chúng ta.',
    magnificatAntiphon:
      'Kìa Đấng Cứu Độ ngự đến từ trời cao, Người sẽ cất bỏ xiềng xích khỏi dân Người và dẫn đưa họ vào tự do.',
    collect:
      'Lạy Chúa Cha từ ái, ước chi lời chúng con khẩn cầu vọng tới Tôn Nhan. Xin khơi dậy trong lòng các tôi tớ Chúa đây những ước muốn trong sạch ngay thẳng, hầu giúp chúng con chuẩn bị mừng mầu nhiệm Con Chúa giáng trần. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_2_tuesday: makeEarlyWeekdayRecord({
    key: 'advent_week_2_tuesday',
    titleVi: 'Thứ Ba Tuần II Mùa Vọng',
    dow: 'tuesday',
    benedictusAntiphon:
      'Giê-ru-sa-lem hỡi, trên ngươi Đức Chúa sẽ tỏa sáng, và vinh quang Người sẽ xuất hiện nơi ngươi.',
    magnificatAntiphon:
      'Có tiếng người hô trong hoang địa: Hãy dọn sẵn con đường cho Đức Chúa, sửa lối cho thẳng để Thiên Chúa chúng ta đi.',
    collect:
      'Lạy Thiên Chúa toàn năng, Chúa đã hứa gửi đến cho toàn thể loài người một Đấng Cứu Tinh. Xin cho chúng con được vui mừng hoan hỷ chờ đón ngày giáng sinh vinh hiển của Người. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_2_wednesday: makeEarlyWeekdayRecord({
    key: 'advent_week_2_wednesday',
    titleVi: 'Thứ Tư Tuần II Mùa Vọng',
    dow: 'wednesday',
    benedictusAntiphon:
      'Này Ta sai sứ giả của Ta đi trước mặt con, để dọn đường cho con đến.',
    magnificatAntiphon:
      'Xi-on hỡi, ngươi sẽ được đổi mới và sẽ thấy Đấng Công Chính của ngươi, Người sắp đến nơi ngươi.',
    collect:
      'Lạy Thiên Chúa toàn năng, Chúa truyền dạy chúng con phải dọn đường cho Đức Ki-tô ngự đến. Này chúng con đang đợi trông Người ban sinh lực dồi dào cho hồn an xác mạnh, thì xin đừng để chúng con vì đợi trông mà mệt mỏi chán chường. Chúng con cầu xin nhờ Đức Giê-su Ki-tô, Con Chúa, là Thiên Chúa và là Chúa chúng con, Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_2_thursday: makeEarlyWeekdayRecord({
    key: 'advent_week_2_thursday',
    titleVi: 'Thứ Năm Tuần II Mùa Vọng',
    dow: 'thursday',
    benedictusAntiphon:
      'Thầy có phải là Đấng phải đến không, hay chúng tôi còn phải đợi ai khác? Hãy về thuật lại cho ông Gio-an những điều mắt thấy tai nghe: người mù được thấy, kẻ chết trỗi dậy, kẻ nghèo được nghe loan báo Tin Mừng. Ha-lê-lui-a.',
    magnificatAntiphon:
      'Đấng đến sau tôi vốn có trước tôi, tôi không xứng đáng cởi quai dép cho Người.',
    collect:
      'Lạy Chúa, xin thôi thúc tâm hồn chúng con lo dọn đường cho Con Một Chúa, để nhờ mầu nhiệm giáng lâm của Người, lòng trí chúng con được trở nên trong sạch mà phụng thờ Chúa. Chúng con cầu xin nhờ Đức Giê-su Ki-tô, Con Chúa, là Thiên Chúa và là Chúa chúng con, Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_2_friday: makeEarlyWeekdayRecord({
    key: 'advent_week_2_friday',
    titleVi: 'Thứ Sáu Tuần II Mùa Vọng',
    dow: 'friday',
    benedictusAntiphon:
      'Hãy nói với những người bạc nhược: Can đảm lên, Chúa là Thiên Chúa của anh em đây rồi, chính Người sẽ ngự đến.',
    magnificatAntiphon:
      'Hãy hát lên mừng Chúa một bài ca mới, từ tận cùng cõi đất hãy cất tiếng ngợi khen Người.',
    collect:
      'Lạy Thiên Chúa toàn năng, xin làm cho dân Chúa biết kiên trì tỉnh thức mà đợi chờ Con Một Chúa quang lâm. Ước gì chúng con biết hăm hở cầm đèn sáng trong tay ra đón Người, như chính Người là Đấng cứu độ chúng con đã phán dạy. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hợp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_2_saturday: makeEarlyWeekdayRecord({
    key: 'advent_week_2_saturday',
    titleVi: 'Thứ Bảy Tuần II Mùa Vọng',
    dow: 'saturday',
    benedictusAntiphon:
      'Giê-ru-sa-lem hỡi, hãy ngước mắt nhìn xem quyền năng Đức Vua: kìa Đấng Cứu Độ sắp đến để cởi trói cho ngươi.',
    magnificatAntiphon:
      'Trước Ta, không có một Thiên Chúa nào hết, và sau Ta cũng không, vì mọi người sẽ quỳ lạy và tán dương Ta.',
    collect:
      'Lạy Thiên Chúa toàn năng, ước chi vầng hồng chiếu tỏa vinh quang Chúa, là Thánh Tử Giê-su Ki-tô, rực sáng trong tâm hồn chúng con, để khi Người xuất hiện và đánh tan mọi bóng tối mịt mù, thiên hạ sẽ thấy rõ chúng con là con cái ánh sáng. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),

  // =========================================================================
  // TUẦN III MÙA VỌNG (Chúa Nhật III Gaudete – Thứ Bảy Tuần III)
  // =========================================================================
  advent_week_3_sunday: makeSundayRecord({
    key: 'advent_week_3_sunday',
    titleVi: 'Chúa Nhật III Mùa Vọng (Chúa Nhật Vui Mừng)',
    phase: 'EARLY_ADVENT',
    oddWeek: true,
    morningPsalmAntiphons: [
      'Chúa sẽ đến và không trì hoãn, sẽ phơi bày ra ánh sáng những gì bí ẩn nơi tối tăm, và thiên hạ sẽ thấy Chúa tỏ tường. Ha-lê-lui-a.',
      'Các núi đồi, chúng con sẽ bạt xuống, đường quanh co, sẽ uốn thật ngay, nơi lồi lõm sẽ san cho bằng. Lạy Chúa, kính xin Ngài ngự đến và đừng trì hoãn nữa. Ha-lê-lui-a.',
      'Này Ta sẽ cứu độ Xi-on, và Giê-ru-sa-lem sẽ làm danh thánh Ta rạng rỡ. Ha-lê-lui-a.',
    ],
    benedictusAntiphon:
      'Ông Gio-an nói rằng: "Tôi là tiếng người kêu trong hoang địa, hãy san phẳng đường lối để Chúa đi."',
    eveningIPsalmAntiphons: [
      'Giê-ru-sa-lem hỡi, nào hớn hở tưng bừng, vì Đấng Cứu Tinh sẽ ngự đến thăm ngươi. Ha-lê-lui-a.',
      'Ta là Chúa, ngày Ta chiến thắng đã gần kề, chẳng còn xa nữa đâu. Này Ta đến cứu độ, chứ không trì hoãn.',
      'Muôn lạy Chúa, xin sai Con Chiên là chính Con Một Ngài đến lãnh đạo trần gian. Người sẽ từ Thạch-sơn miền hoang địa, tới ngọn núi Xi-on.',
    ],
    eveningIMagnificatAntiphon:
      'Có một người được Thiên Chúa sai đến tên là Gio-an. Ông đến để làm chứng về ánh sáng.',
    eveningIIPsalmAntiphons: [
      'Này Chúa sẽ ngự đến, để ngồi chung với hàng thủ lãnh và ngự trên ngôi báu vinh quang.',
      'Núi đem lại cảnh hòa bình trăm họ, đồi rước về nền công lý vạn dân, vì Chúa uy quyền đang ngự đến, Người là ánh sáng của trần gian.',
      'Ta hãy sống chính trực và luôn trung thành với Thiên Chúa, hãy trông chờ ngày hồng phúc vẫn hằng mong đợi, tức là ngày Chúa sẽ quang lâm.',
    ],
    magnificatAntiphon:
      'Trước Ta, không có một Thiên Chúa nào hết, và sau Ta cũng không, vì mọi người sẽ quỳ lạy và tán dương Ta.',
    collect:
      'Lạy Thiên Chúa từ bi nhân hậu, này dân Chúa đem tất cả niềm tin mà đợi chờ ngày lễ sinh nhật Đấng Cứu Thế. Xin hướng niềm vui chúng con về chính nguồn hoan lạc của mầu nhiệm Giáng Sinh cao cả, để tâm hồn chúng con hoàn toàn đổi mới, mà họp mừng ngày cứu độ đã gần kề. Chúng con cầu xin nhờ Đức Giê-su Ki-tô, Con Chúa, là Thiên Chúa và là Chúa chúng con, Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_3_monday: makeEarlyWeekdayRecord({
    key: 'advent_week_3_monday',
    titleVi: 'Thứ Hai Tuần III Mùa Vọng',
    dow: 'monday',
    benedictusAntiphon:
      'Từ trời cao, Chúa Tể muôn loài sẽ ngự đến, tay Người cầm quyền năng và vương quốc.',
    magnificatAntiphon:
      'Em thật có phúc, vì đã tin rằng Chúa sẽ thực hiện những gì Người đã nói với em. Ha-lê-lui-a.',
    collect:
      'Lạy Chúa, xin ghé tai nghe lời dân Chúa khẩn cầu, và cho ánh sáng Con Chúa giáng trần chiếu soi tâm hồn tăm tối của chúng con. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_3_tuesday: makeEarlyWeekdayRecord({
    key: 'advent_week_3_tuesday',
    titleVi: 'Thứ Ba Tuần III Mùa Vọng',
    dow: 'tuesday',
    benedictusAntiphon:
      'Thức dậy đi, thức dậy đi, Giê-ru-sa-lem hỡi! Nào thiếu nữ Xi-on bị tù đày, xích xiềng buộc cổ hãy đập tan.',
    magnificatAntiphon:
      'Trước khi hai ông bà về chung sống, bà Ma-ri-a đã có thai, do quyền năng Chúa Thánh Thần. Ha-lê-lui-a.',
    collect:
      'Lạy Chúa, Chúa đã sai Con Một giáng trần để biến đổi chúng con thành thụ tạo mới; xin thương đoái nhìn dân Chúa đang kêu cầu, mà cứu giúp chúng con thoát cảnh lầm than, và cho chúng con được hưởng ơn cứu độ nhờ sự hiện diện của Con Một Chúa. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_3_wednesday: makeEarlyWeekdayRecord({
    key: 'advent_week_3_wednesday',
    titleVi: 'Thứ Tư Tuần III Mùa Vọng',
    dow: 'wednesday',
    benedictusAntiphon:
      '“Hãy an ủi, an ủi dân Ta.” Chúa các ngươi tôn thờ truyền dạy thế.',
    magnificatAntiphon:
      'Lạy Chúa, Ngài là Đấng Chúa Trời sẽ sai đến mà cứu độ dân Ngài như chúng con hằng mong mỏi đợi trông.',
    collect:
      'Lạy Thiên Chúa toàn năng, chúng con sắp được họp mừng ngày lễ Con Một Chúa giáng sinh. Xin cho ngày đại lễ ấy đem lại cho chúng con ơn chữa lành ở đời này và phần thưởng trường sinh ở đời sau. Chúng con cầu xin nhờ Đức Giê-su Ki-tô, Con Chúa, là Thiên Chúa và là Chúa chúng con, Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_3_thursday: makeEarlyWeekdayRecord({
    key: 'advent_week_3_thursday',
    titleVi: 'Thứ Năm Tuần III Mùa Vọng',
    dow: 'thursday',
    benedictusAntiphon:
      'Hãy làm cho những bàn tay rã rời nên mạnh mẽ, cho những đầu gối bủn rủn được vững vàng; đừng sợ, kìa Thiên Chúa chúng ta sắp đến cứu độ ta.',
    magnificatAntiphon:
      'Đức Chúa là Đấng thiết lập luật pháp cho ta, Đức Chúa là Đức Vua của ta, chính Người sẽ đến cứu độ ta.',
    collect:
      'Lạy Chúa, chúng con là tôi tớ Chúa, xin hết lòng trông đợi Con Một Chúa giáng trần, để được ơn phù trì nâng đỡ cả đời này lẫn đời sau. Chúng con cầu xin nhờ Đức Giê-su Ki-tô, Con Chúa, là Thiên Chúa và là Chúa chúng con, Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_3_friday: makeEarlyWeekdayRecord({
    key: 'advent_week_3_friday',
    titleVi: 'Thứ Sáu Tuần III Mùa Vọng',
    dow: 'friday',
    benedictusAntiphon:
      'Chúa sẽ ngự đến và không trì hoãn nữa, Người sẽ đưa ra ánh sáng những gì ẩn khuất trong tối tăm và tỏ mình cho muôn dân được thấy.',
    magnificatAntiphon:
      'Lạy Chúa, xin ngự đến viếng thăm chúng con trong bình an, để chúng con được vui mừng trước Nhan Thánh Chúa với một tấm lòng chân thành.',
    collect:
      'Lạy Chúa, xin biểu dương uy quyền và ngự đến, để nhờ ơn Chúa phù trì, chúng con thắng vượt mọi chướng ngại do tội lỗi gây ra và sớm đạt tới ơn cứu độ Chúa ban. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_week_3_saturday: makeEarlyWeekdayRecord({
    key: 'advent_week_3_saturday',
    titleVi: 'Thứ Bảy Tuần III Mùa Vọng',
    dow: 'saturday',
    benedictusAntiphon:
      'Việc ấy sẽ xảy ra cách nào? Sứ thần đáp: Thánh Thần sẽ ngự xuống trên bà, và quyền năng Đấng Tối Cao sẽ rợp bóng trên bà.',
    magnificatAntiphon:
      'Lạy Chúa, xin nhớ lại lòng thương xót Chúa, như đã hứa cùng cha ông chúng con.',
    collect:
      'Lạy Chúa, Chúa đã thấy dân Chúa đang kiên trì trông đợi ngày lễ sinh nhật Đấng Cứu Thế. Xin thương ban cho chúng con đạt tới niềm vui lớn lao của ơn cứu độ và cử hành đại lễ này với tâm hồn tràn ngập hân hoan. Chúng con cầu xin nhờ Đức Giê-su Ki-tô, Con Chúa, là Thiên Chúa và là Chúa chúng con, Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),

  // =========================================================================
  // CHÚA NHẬT IV MÙA VỌNG
  // =========================================================================
  advent_week_4_sunday: makeSundayRecord({
    key: 'advent_week_4_sunday',
    titleVi: 'Chúa Nhật IV Mùa Vọng',
    phase: 'LATE_ADVENT',
    oddWeek: false,
    morningPsalmAntiphons: [
      'Hãy thổi tù và tại Xi-on, vì ngày của Chúa đã gần kề; này Người đến để cứu độ chúng ta. Ha-lê-lui-a.',
      'Chúa đã gần ngự đến, hãy ra nghênh giá mà tâu lạy rằng: Vương quốc Ngài sẽ lan rộng bao la, triều đại Ngài sẽ vô cùng vô tận. Ngài chính là Thiên Chúa toàn năng, Đấng nắm quyền thống trị, Vua đem lại hoà bình. Ha-lê-lui-a.',
      'Lạy Chúa, Con Chúa là Ngôi Lời toàn năng, sẽ rời bỏ ngai vàng thiên cung mà ngự đến. Ha-lê-lui-a.',
    ],
    benedictusAntiphon:
      'Kính chào Bà, Bà đầy ân sủng, Đức Chúa ở cùng Bà, Bà được chúc phúc giữa các người phụ nữ. Ha-lê-lui-a.',
    eveningIPsalmAntiphons: [
      'Đấng thiên hạ trông chờ, nay đã gần tới; vinh quang Chúa sẽ tràn ngập đền thờ Người. Ha-lê-lui-a.',
      'Lạy Chúa, xin ngự đến, và đừng trì hoãn; xin thứ tha mọi tội lỗi cho dân Ngài. Ha-lê-lui-a.',
      'Nay đã tới hạn kỳ Thiên Chúa sai Con Một xuống trần gian.',
    ],
    eveningIMagnificatAntiphon:
      'Lạy Đức Ki-tô là mầm non từ gốc tổ Gie-sê, Ngài chiêu tập muôn dân dưới hiệu kỳ, trước Nhan Thánh, vua quan đều câm miệng, cả muôn phương hằng cầu khẩn danh Ngài. Xin đến mà giải thoát, đừng trì hoãn làm chi.',
    eveningIIPsalmAntiphons: [
      'Hãy nhìn xem Đấng giáng trần cứu nhân độ thế, Người vinh hiển dường bao!',
      'Đường quanh co, chúng tôi xin uốn lại thật ngay, chỗ gồ ghề, nguyện san cho bằng phẳng: Lạy Chúa, kính xin Ngài ngự đến, và đừng trì hoãn nữa. Ha-lê-lui-a.',
      'Vương quốc Người sẽ lan rộng bao la, cảnh thái hòa sẽ thiên thu vạn đại. Ha-lê-lui-a.',
    ],
    magnificatAntiphon:
      'Lạy Đức Ki-tô, Ngài nắm giữ chìa khóa Đa-vít và phủ việt nhà Ít-ra-en: Ngài đã mở, nào có ai đóng được, Ngài đóng rồi, ai có thể mở ra? Xin Ngài đến đem ơn giải thoát, cho tù nhân khỏi hết xích xiềng, thoát cảnh ngục tù tăm tối thảm thương.',
    collect:
      'Lạy Chúa, Chúa đã dùng lời thiên sứ truyền tin mà cho chúng con biết thật Đức Ki-tô, Con Chúa, đã xuống thế làm người. Xin đổ ơn thánh đầy lòng chúng con, để nhờ công ơn Con Chúa chịu khổ hình thập giá, Chúa cũng cho chúng con được sống lại hiển vinh. Chúng con cầu xin nhờ Đức Giê-su Ki-tô, Con Chúa, là Thiên Chúa và là Chúa chúng con, Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),

  // =========================================================================
  // TUẦN BÁT NHẬT CHUẨN BỊ LỄ GIÁNG SINH (17/12 – 24/12 — 7 ĐIỆP CA Ô)
  // =========================================================================
  advent_12_17: makeLateAdventRecord({
    key: 'advent_12_17',
    titleVi: 'Ngày 17 tháng 12 — Mùa Vọng',
    morningPsalmAntiphons: LATE_ADVENT_WEEKDAY_PSALM_ANTIPHONS.thursday,
    oorResponsory: OOR_RESP_BY_DOW.saturday,
    morningReading: WEEKDAY_READINGS_BY_DOW.saturday.morning,
    morningResponsory: WEEKDAY_MORNING_RESPONSORY,
    eveningReading: {
      citation: '1 Tx 5, 23-24',
      text: 'Nguyện chính Thiên Chúa là nguồn mạch bình an, thánh hóa toàn diện con người anh em, để thần trí, tâm hồn và thân xác anh em được gìn giữ vẹn toàn, không gì đáng trách, trong ngày Đức Giê-su Ki-tô, Chúa chúng ta, quang lâm. Đấng kêu gọi anh em là Đấng trung thành: Người sẽ thực hiện điều đó.',
    },
    eveningResponsory: WEEKDAY_EVENING_RESPONSORY,
    midday: WEEKDAY_READINGS_BY_DOW.saturday.midday,
    morningIntercessions: {
      intro:
        'Từ ngàn xưa Chúa Cha đã sắp đặt chương trình cứu độ dân Người. Chúng ta hãy dâng lời nguyện xin :',
      response: 'Lạy Chúa, xin gìn giữ chúng con.',
      intentions: [
        'Chúa đã hứa ban Đức Ki-tô, Đấng thánh hoá mọi người, - xin làm cho Giáo Hội ngày càng nên thánh.',
        'Xin uốn nắn lòng người biết sẵn sàng đón nghe Lời Chúa, - và củng cố tín hữu trong cuộc đời thánh thiện.',
        'Xin Thánh Thần Chúa giữ gìn chúng con trong tình bác ái, - để trong ngày Con Chúa ngự đến, chúng con đáng được Người xót thương.',
        'Lạy Chúa nhân từ, xin giúp chúng con được vững lòng bền chí, - mãi đến ngày Chúa Ki-tô vinh hiển giáng lâm.',
      ],
    },
    eveningIntercessions: {
      intro:
        'Chúa Ki-tô đem lại niềm vui đầy tràn cho những ai mong đợi Người. Ta hãy dâng lên Người những lời khẩn cầu tha thiết :',
      response: 'Lạy Chúa Giê-su, xin ngự đến và đừng trì hoãn.',
      intentions: [
        'Lạy Chúa Ki-tô, Đấng hiện hữu từ muôn thuở, này chúng con hoan hỷ trông chờ, - xin Chúa đến cứu chuộc chúng con.',
        'Mọi người sống trên trần thế đều do Chúa dựng nên, - xin Chúa đến và ra tay cứu độ.',
        'Chúng con là loài phải chết, nhưng Chúa đã chẳng nề mang lấy thân phận chúng con, - xin Chúa đến giải thoát chúng con khỏi tay tử thần.',
        'Chúa đã đến làm cho chúng con được sống dồi dào, - xin Chúa đến, và ban cho chúng con được sống muôn đời hạnh phúc.',
        'Chúa đã muốn quy tụ hết mọi người trong Nước Chúa, - xin Chúa đến tập họp những người đang mong chờ được chiêm ngưỡng Thánh Nhan.',
      ],
    },
    benedictusAntiphon:
      'Hãy biết rằng: Nước Trời đã gần tới; xin bảo thật anh em: chắc không còn lâu nữa.',
    magnificatAntiphon:
      'Lạy Ngôi Lời khôn ngoan thượng trí, phát xuất từ miệng Đấng Tối Cao, Ngài điều khiển mọi nơi và an bài mọi sự, mạnh mẽ nhưng dịu dàng. Xin đến mà chỉ dạy đường cứu độ chúng con.',
    collect:
      'Lạy Chúa là Đấng tạo thành và cứu chuộc nhân loại, Chúa đã muốn Ngôi Lời mặc lấy xác phàm trong lòng Đức Trinh Nữ Ma-ri-a. Giờ đây, xin nhận lời chúng con cầu khẩn: ước gì Con Một Chúa đã làm người như chúng con, cũng cho chúng con được làm con Chúa như Người. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_12_18: makeLateAdventRecord({
    key: 'advent_12_18',
    titleVi: 'Ngày 18 tháng 12 — Mùa Vọng',
    morningPsalmAntiphons: LATE_ADVENT_WEEKDAY_PSALM_ANTIPHONS.friday,
    oorResponsory: OOR_RESP_BY_DOW.sunday,
    morningReading: SUNDAY_MORNING_READING,
    morningResponsory: WEEKDAY_MORNING_RESPONSORY,
    eveningReading: SUNDAY_EVENING_READING,
    eveningResponsory: WEEKDAY_EVENING_RESPONSORY,
    midday: SUNDAY_MIDDAY,
    morningIntercessions: {
      intro:
        'Đức Giê-su Ki-tô là Đấng sẽ phán xét kẻ sống và người chết. Chúng ta hãy thưa Người rằng :',
      response: 'Lạy Chúa Giê-su, xin ngự đến.',
      intentions: [
        'Lạy Chúa Ki-tô, Chúa đến cứu độ người tội lỗi, - xin gìn giữ chúng con khỏi mọi cơn cám dỗ ngặt nghèo.',
        'Chúng con tin Chúa sẽ trở lại uy nghi mà phán xét muôn người, - xin tỏ cho chúng con thấy quyền năng Chúa cứu độ chúng nhân.',
        'Xin trợ giúp chúng con luôn can đảm tuân giữ giới răn Chúa, - để sống đời bác ái, mà đợi chờ Chúa trở lại trần gian.',
        'Lạy Chúa đáng muôn đời chúc tụng, xin dạy chúng con sống tiết độ hiền hoà, - hầu được phúc thấy Chúa trở lại vinh quang.',
      ],
    },
    eveningIntercessions: {
      intro:
        'Chúa Giê-su là đường đi, là sự thật, là nguồn sống. Ta hãy tha thiết nài van Người mau đến cứu chuộc ta, và hãy thưa rằng :',
      response: 'Xin Chúa đến ở cùng chúng con.',
      intentions: [
        'Lạy Chúa Giê-su là Con Đấng Tối Cao, chính sứ thần Gáp-ri-en đã báo cho Trinh Nữ Ma-ri-a biết tin Chúa mặc lấy xác phàm, - xin ngự đến lãnh đạo dân Chúa mãi mãi.',
        'Lạy Đấng Thánh Chúa Trời sai đến, trước nhan Chúa, vị tiền hô đã nhảy mừng lúc còn trong dạ mẹ, - xin ngự đến ban niềm vui cứu độ cho khắp cõi trần hoàn.',
        'Lạy Chúa Giê-su là Đấng cứu chuộc loài người, chính thiên sứ đã cho thánh Giu-se biết được danh hiệu của Chúa, - xin ngự đến cứu thoát dân Chúa khỏi xích xiềng tội lỗi.',
        'Lạy Chúa là ánh sáng trần gian, ông Si-mê-on và mọi người công chính đã từng đợi trông Chúa, - xin ngự đến an ủi chúng con.',
        'Lạy Chúa là vầng hồng bất biến, tự trời cao đã thăm viếng chúng con, như lời ông Da-ca-ri-a đã tiên báo, - xin ngự đến chiếu soi những ai ngồi trong bóng tối tử thần.',
      ],
    },
    benedictusAntiphon:
      'Anh em hãy tỉnh thức, vì Chúa đã gần kề.',
    magnificatAntiphon:
      'Lạy Chúa là Thủ Lãnh nhà Ít-ra-en, Ngài đã xuất hiện trong ánh lửa bụi gai cho Mô-sê chiêm ngưỡng, ban lề luật cho ông trên đỉnh núi Xi-nai. Xin ngự đến mà ra tay cứu chuộc loài người.',
    collect:
      'Lạy Thiên Chúa toàn năng, này chúng con đang quằn quại dưới ách nô lệ tội lỗi từ ngàn xưa lưu truyền. Xin cho mầu nhiệm giáng sinh của Con Chúa đem lại cho chúng con ơn giải thoát và canh tân như chúng con hằng mong đợi. Chúng con cầu xin nhờ Đức Giê-su Ki-tô, Con Chúa, là Thiên Chúa và là Chúa chúng con, Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_12_19: makeLateAdventRecord({
    key: 'advent_12_19',
    titleVi: 'Ngày 19 tháng 12 — Mùa Vọng',
    morningPsalmAntiphons: [
      'Chúa toàn năng sẽ từ Xi-on ngự đến mà cứu độ dân Người.',
      'Vì lòng mến Xi-on, tôi sẽ không nín lặng tới ngày Đấng Công Chính xuất hiện tựa hừng đông.',
      'Thánh Thần Chúa ngự xuống trên tôi, sai tôi đem Tin Mừng cho người nghèo khổ.',
    ],
    oorResponsory: OOR_RESP_BY_DOW.monday,
    morningReading: WEEKDAY_READINGS_BY_DOW.monday.morning,
    eveningReading: WEEKDAY_READINGS_BY_DOW.monday.evening,
    midday: WEEKDAY_READINGS_BY_DOW.monday.midday,
    morningIntercessions: {
      intro:
        'Những ai trở về với Đức Ki-tô, đều được Người giải thoát khỏi tay tử thần. Vì thế, ta hãy hướng về Người mà tha thiết nguyện xin :',
      response: 'Lạy Chúa Giê-su, xin ngự đến.',
      intentions: [
        'Lạy Chúa, khi chúng con rao truyền Chúa sẽ quang lâm, - xin thanh tẩy lòng trí chúng con khỏi mọi tư tưởng hão huyền.',
        'Xin ban cho Hội Thánh Chúa đã thành lập, - được luôn can đảm tuyên xưng Chúa giữa muôn dân.',
        'Lạy Chúa, Chúa đã ban lề luật như ánh sáng soi đường dẫn lối chúng con, - xin thương bảo vệ đoàn dân đang hết lòng tin tưởng nơi Chúa.',
        'Nhờ Giáo Hội, Chúa đã ban cho chúng con biết tin mừng Chúa đến trần gian, - xin cho chúng con sẵn sàng nghênh đón Chúa với cả tấm lòng thành.',
      ],
    },
    eveningIntercessions: WEEKDAY_INTERCESSIONS_BY_DOW.monday.evening,
    benedictusAntiphon:
      'Đấng cứu độ trần gian sẽ xuất hiện như ánh mặt trời, và ngự xuống lòng Đức Trinh Nữ như sương sa ngọn cỏ. Ha-lê-lui-a.',
    magnificatAntiphon:
      'Lạy Đức Ki-tô là mầm non từ gốc tổ Gie-sê, Ngài chiêu tập muôn dân dưới hiệu kỳ, trước Nhan Thánh, vua quan đều câm miệng, cả muôn phương hằng cầu khẩn danh Ngài. Xin đến mà giải thoát, đừng trì hoãn làm chi.',
    collect:
      'Lạy Chúa, qua điềm lạ Đức Trinh Nữ sinh con, Chúa đã tỏ cho trần gian thấy vầng hồng chiếu tỏa vinh quang Chúa là chính Đức Giê-su Ki-tô. Xin giúp chúng con biết họp mừng mầu nhiệm giáng sinh với một niềm kính tin toàn vẹn và một lòng vâng phục thẳm sâu. Chúng con cầu xin nhờ Đức Giê-su Ki-tô, Con Chúa, là Thiên Chúa và là Chúa chúng con, Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_12_20: makeLateAdventRecord({
    key: 'advent_12_20',
    titleVi: 'Ngày 20 tháng 12 — Mùa Vọng',
    morningPsalmAntiphons: [
      'Tâm hồn con, lạy Chúa, nguyện xin hướng lên Ngài, xin đến giải thoát con, vì bên Ngài con đang ẩn náu.',
      'Lạy Chúa, xin thưởng công những kẻ trông đợi Ngài, xin cho lời tiên báo của ngôn sứ được mau thể hiện.',
      'Lạy Chúa, xin mau mau trở lại, đừng chậm đến với dân con Ngài.',
    ],
    oorResponsory: OOR_RESP_BY_DOW.tuesday,
    morningReading: WEEKDAY_READINGS_BY_DOW.tuesday.morning,
    eveningReading: WEEKDAY_READINGS_BY_DOW.tuesday.evening,
    midday: WEEKDAY_READINGS_BY_DOW.tuesday.midday,
    morningIntercessions: WEEKDAY_INTERCESSIONS_BY_DOW.tuesday.morning,
    eveningIntercessions: WEEKDAY_INTERCESSIONS_BY_DOW.tuesday.evening,
    benedictusAntiphon:
      'Thiên thần Gáp-ri-en được Chúa Trời sai đến nhà Trinh Nữ Ma-ri-a: Trinh Nữ đã đính hôn với một người tên là Giu-se.',
    magnificatAntiphon:
      'Lạy Đức Ki-tô, Ngài nắm giữ chìa khóa Đa-vít và phủ việt nhà Ít-ra-en: Ngài đã mở, nào có ai đóng được, Ngài đóng rồi, ai có thể mở ra? Xin Ngài đến đem ơn giải thoát, cho tù nhân khỏi hết xích xiềng, thoát cảnh ngục tù tăm tối thảm thương.',
    collect:
      'Lạy Chúa, trong ngày truyền tin, Chúa đã muốn cho Đức Trinh Nữ đón nhận Ngôi Lời vĩnh cửu của Chúa, được đầy tràn ánh sáng của Thánh Thần và trở nên cung điện của Đấng Tối Cao. Xin giúp chúng con học đòi gương khiêm nhường của Đức Trinh Nữ mà luôn luôn thuận theo ý Chúa. Chúng con cầu xin nhờ Đức Giê-su Ki-tô, Con Chúa, là Thiên Chúa và là Chúa chúng con, Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_12_21: makeLateAdventRecord({
    key: 'advent_12_21',
    titleVi: 'Ngày 21 tháng 12 — Mùa Vọng',
    morningPsalmAntiphons: [
      'Đấng nắm quyền thống trị sẽ từ Xi-on ngự đến, tôn danh Người là "Thiên Chúa ở cùng ta".',
      'Cứ vững tâm bền chí rồi sẽ thấy Chúa phù trợ anh em.',
      'Tôi hằng trông ngóng Chúa, luôn hy vọng vào Thiên Chúa, Đấng cứu độ tôi.',
    ],
    oorResponsory: OOR_RESP_BY_DOW.wednesday,
    morningReading: WEEKDAY_READINGS_BY_DOW.wednesday.morning,
    eveningReading: WEEKDAY_READINGS_BY_DOW.wednesday.evening,
    midday: WEEKDAY_READINGS_BY_DOW.wednesday.midday,
    morningIntercessions: {
      intro:
        'Vì yêu thương loài người, Đức Giê-su Ki-tô đã chẳng quản viếng thăm ta. Nào ta hân hoan nhắc lại lời nguyện cầu :',
      response: 'Lạy Chúa Giê-su, xin ngự đến.',
      intentions: [
        'Chúa khước từ vinh hiển nơi Chúa Cha mà mặc lấy xác phàm hèn mọn, - xin giải thoát chúng con khỏi tội lỗi, là căn cớ làm cho loài người phải hư vong.',
        'Một mai Chúa trở lại trần gian, các bậc thánh sẽ làm hiển danh Chúa, - giờ đây ước gì chúng con cũng được thấy Chúa luôn tỏ lòng từ bi khoan hậu với tội nhân.',
        'Lạy Chúa Ki-tô, chúng con hãnh diện vì được ca ngợi Chúa, - xin Chúa thương thăm viếng và ban ơn cứu độ chúng con.',
        'Chúa đã ban đức tin mà hướng dẫn chúng con vào ánh sáng, - xin tuôn đổ ơn thánh hoá đầy tràn để chúng con làm đẹp ý Chúa luôn mãi.',
      ],
    },
    eveningIntercessions: {
      intro:
        'Chúng ta hãy khiêm tốn khẩn cầu Đức Giê-su Ki-tô, Đấng cứu chuộc loài người khỏi vòng tội lỗi, và chúng ta hãy tin tưởng kêu xin rằng :',
      response: 'Lạy Chúa Giê-su, xin ngự đến.',
      intentions: [
        'Lạy Chúa, xin quy tụ các dân trên toàn cõi địa cầu, - và củng cố giao ước muôn đời Chúa đã từng ký kết với họ.',
        'Lạy Chúa Giê-su là Chiên Thiên Chúa, Chúa đã đến xoá bỏ tội trần gian, - xin thanh tẩy chúng con khỏi vết nhơ tội tình.',
        'Chúa đã đến trần gian mà cứu chuộc những gì hư hỏng, - thì khi trở lại, xin cũng đừng trị tội những kẻ Chúa đã thương cứu chuộc xưa kia.',
        'Chúa là Đấng chúng con tin tưởng, - xin cho chúng con được chung hưởng niềm vui muôn đời trong ngày Chúa quang lâm.',
        'Ngày Chúa đến xét xử kẻ sống và kẻ chết, - xin thương nhận anh chị em chúng con đã qua đời vào hàng chư thánh hiển vinh.',
      ],
    },
    benedictusAntiphon:
      'Không có gì phải sợ! Chỉ trong năm ngày nữa, Chúa đến giữa anh em.',
    magnificatAntiphon:
      'Lạy Đức Ki-tô là vầng đông xuất hiện, là hào quang tỏa ánh sáng muôn đời, gương mặt trời chiếu tỏ đường công chính: xin Ngài thương ngự đến sáng soi những kẻ ngồi dưới bóng đêm thần chết.',
    collect:
      'Lạy Chúa, Chúa đã làm cho chúng con được hân hoan vì Con Một Chúa giáng sinh làm người. Giờ đây, xin nhận lời dân Chúa cầu khẩn mà cho chúng con được ân thưởng phúc trường sinh, khi Con Chúa trở lại đầy quyền uy rực rỡ. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_12_22: makeLateAdventRecord({
    key: 'advent_12_22',
    titleVi: 'Ngày 22 tháng 12 — Mùa Vọng',
    morningPsalmAntiphons: [
      'Chúa ngự giá từ đỉnh Li-băng, Người rực rỡ khác nào ánh sáng.',
      'Trời cao hỡi, xin cho Vị Công Chính mau giáng trần, tựa sương mát nhỏ sa. Tự ngàn mây, xin Người đến như mưa nhuần tuôn đổ, đất hãy mở ra, cho xuất hiện Đấng cứu đời.',
      'Này Ít-ra-en, hãy sẵn sàng ra nghênh giá Chúa, Người sắp ngự đến rồi!',
    ],
    oorResponsory: OOR_RESP_BY_DOW.thursday,
    morningReading: WEEKDAY_READINGS_BY_DOW.thursday.morning,
    eveningReading: WEEKDAY_READINGS_BY_DOW.thursday.evening,
    midday: WEEKDAY_READINGS_BY_DOW.thursday.midday,
    morningIntercessions: {
      intro:
        'Chúa Cha đã thương sai Con Một xuống trần để cứu chuộc nhân loại. Ta hãy thành khẩn kêu xin rằng :',
      response: 'Lạy Chúa, xin tỏ lòng thương xót chúng con.',
      intentions: [
        'Lạy Chúa là Cha chí nhân, miệng chúng con chân thành tuyên xưng Đức Ki-tô là Chúa cứu độ, - xin chớ để cách ăn nết ở của chúng con lại phản bội Người.',
        'Chúa đã sai Con Một đến cứu nhân độ thế, - xin cho nhân loại thoát mọi khổ đau ưu phiền.',
        'Khi Con Chúa đến, cả trái đất hớn hở tưng bừng, - xin cho chúng con hưởng trọn niềm vui của Chúa.',
        'Xin Chúa khoan nhân dạy chúng con luôn sống tiết độ và vị tha trên cõi đời này, - mà mong đợi phúc trường sinh và ngày quang lâm của Con Một Chúa.',
      ],
    },
    eveningIntercessions: {
      intro:
        'Đức Ki-tô đã xuống thế làm người vì chúng ta. Nào ta thành khẩn nguyện cầu rằng :',
      response: 'Lạy Chúa Giê-su, xin ngự đến.',
      intentions: [
        'Chúa đã thương cứu độ trần gian, - xin thanh tẩy hồn xác chúng con khỏi vết nhơ tội lỗi.',
        'Khi xuống trần, Chúa đã không hổ thẹn gọi chúng con là anh em của Chúa, - xin đừng để chúng con thành xa lạ với Chúa bao giờ.',
        'Chúa đã quyết tình cứu chuộc chúng con, - xin mở lượng khoan hồng khi Chúa đến xét xử.',
        'Chúa một niềm từ bi nhân hậu với loài người, - xin ban tặng chúng con triều thiên vinh quang bất diệt.',
        'Xin giơ tay đón nhận anh chị em chúng con đã ly trần, - và đem họ về sống bên Chúa mãi mãi.',
      ],
    },
    benedictusAntiphon:
      'Tai tôi vừa nghe tiếng em chào, thì đứa con trong bụng đã nhảy lên vui sướng. Ha-lê-lui-a.',
    magnificatAntiphon:
      'Lạy Đức Vua muôn dân hằng trông đợi, là Đá Góc Tường liên kết đôi bên nên một: xin ngự đến mà cứu độ con người, chính là kẻ tay Ngài đã dùng bùn đất dựng nên.',
    collect:
      'Lạy Chúa, Chúa không nỡ để nhân loại rơi vào cõi chết, nhưng đã thương sai Con Một giáng trần cứu họ. Xin cho những ai đến thờ lạy Chúa Hài Nhi cũng được thông phần vào đời sống của một Vị Cứu Tinh nhân từ như vậy. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_12_23: makeLateAdventRecord({
    key: 'advent_12_23',
    titleVi: 'Ngày 23 tháng 12 — Mùa Vọng',
    morningPsalmAntiphons: [
      'Hãy nổi hiệu tù và tại Xi-on, vì ngày Chúa đã gần: Này Người đến cứu độ chúng ta. Ha-lê-lui-a.',
      'Chúa đã gần ngự đến, hãy ra nghênh giá mà tâu lạy rằng: Vương quốc Ngài sẽ lan rộng bao la, triều đại Ngài sẽ vô cùng vô tận. Ngài chính là Thiên Chúa toàn năng, Đấng nắm quyền thống trị, Vua đem lại hòa bình. Ha-lê-lui-a.',
      'Lạy Chúa, Con Chúa là Ngôi Lời toàn năng, sẽ rời bỏ ngai vàng thiên cung mà ngự đến. Ha-lê-lui-a.',
    ],
    eveningPsalmAntiphons: [
      'Hãy nhìn xem Đấng giáng trần cứu nhân độ thế, Người vinh hiển dường bao!',
      'Đường quanh co, chúng tôi xin uốn lại thật ngay, chỗ gồ ghề, nguyện san cho bằng phẳng: Lạy Chúa, kính xin Ngài ngự đến, và đừng trì hoãn nữa. Ha-lê-lui-a.',
      'Vương quốc Người sẽ lan rộng bao la, cảnh thái hòa sẽ thiên thu vạn đại. Ha-lê-lui-a.',
    ],
    oorResponsory: OOR_RESP_BY_DOW.friday,
    morningReading: WEEKDAY_READINGS_BY_DOW.friday.morning,
    eveningReading: WEEKDAY_READINGS_BY_DOW.friday.evening,
    midday: WEEKDAY_READINGS_BY_DOW.friday.midday,
    morningIntercessions: {
      intro:
        'Chúa Ki-tô ngự xuống trần gian, hầu biến đổi chúng ta thành người công chính. Nào ta cùng hoan hỷ nguyện xin :',
      response: 'Lạy Chúa Giê-su, xin ngự đến.',
      intentions: [
        'Các ngôn sứ đã từng tiên báo Chúa giáng sinh làm người, - xin làm cho chúng con ngày thêm vững bước trên con đường đức hạnh.',
        'Chúng con hằng tuyên xưng Chúa là Vị Cứu Tinh, - xin cho chúng con cũng được hưởng nhờ ơn cứu độ.',
        'Chúa đã đến an ủi bao tâm hồn đau khổ, - xin chữa chúng con khỏi bệnh hoạn tật nguyền.',
        'Chúa đã đến mang ơn hoà giải cho con người, - ngày Chúa đến xét xử trần gian, xin đừng trách phạt chúng con, như chúng con đáng tội.',
      ],
    },
    eveningIntercessions: {
      intro:
        'Đấng cứu chuộc chúng ta ngự đến đem Tin Mừng cho người nghèo khổ. Nào ta hoan hỷ kêu xin Người :',
      response: 'Xin cho mọi người được thấy vinh quang Chúa.',
      intentions: [
        'Xin Chúa đến cùng những dân chưa nhận biết Chúa, - để toàn thể thế giới được hưởng ơn cứu độ.',
        'Nguyện Thánh Danh được loan truyền đến tận cùng trái đất, - để mọi người tìm thấy đường lối Chúa mà theo.',
        'Chúa đã giáng trần hầu cứu độ muôn dân, - xin thương trở lại và đừng luận phạt những ai cậy trông Chúa.',
        'Chúa đã đến trần gian hầu giải thoát và ban cho chúng con được tự do, - xin Chúa giúp chúng con giữ vững ân huệ ấy suốt đời.',
        'Chúa đã thương mặc lấy xác phàm và sẽ trở lại trần gian để phán xét thiên hạ, - xin cho những ai đã qua đời được hưởng phúc trường sinh.',
      ],
    },
    benedictusAntiphon:
      'Đây ứng nghiệm hết mọi điều thiên sứ đã nói về Trinh Nữ Ma-ri-a.',
    magnificatAntiphon:
      'Muôn lạy Đức Em-ma-nu-en, Đấng nắm giữ vương quyền và ban hành luật pháp, khắp nơi trông đợi Ngài giải thoát muôn dân. Xin dủ thương ngự xuống gian trần cho chúng con hưởng ơn cứu độ.',
    collect:
      'Lạy Thiên Chúa toàn năng hằng hữu, giờ đây ngày lễ Con Một Chúa giáng sinh đã gần kề. Xin cho Ngôi Lời Chúa — Đấng đã mặc lấy xác phàm trong lòng Đức Trinh Nữ Ma-ri-a và đến cư ngụ giữa chúng con — mở lượng hải hà thương xót chúng con là kẻ tôi tớ bất xứng. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
  advent_12_24: makeLateAdventRecord({
    key: 'advent_12_24',
    titleVi: 'Ngày 24 tháng 12 — Mùa Vọng (Áp Lễ Giáng Sinh)',
    invitatoryAntiphon: ADVENT_INVITATORY.dec24,
    morningPsalmAntiphons: [
      'Hỡi Bê-lem, thuộc miền đất Giu-đa, ngươi đâu phải một châu thành bé nhỏ, từ nơi ngươi, xuất thân một lãnh tụ trị vì Ít-ra-en là dân Ta.',
      'Hãy đứng thẳng và ngẩng đầu lên, vì anh em sắp được giải thoát.',
      '"Mai là ngày Ta cứu độ các ngươi" — Chúa Tể càn khôn đã ngỏ lời như vậy.',
    ],
    oorResponsory: OOR_RESP_BY_DOW.saturday,
    morningReading: WEEKDAY_READINGS_BY_DOW.saturday.morning,
    eveningReading: SUNDAY_EVENING_READING,
    midday: WEEKDAY_READINGS_BY_DOW.saturday.midday,
    morningIntercessions: {
      intro:
        'Đấng cứu chuộc chúng ta là Đức Ki-tô sẽ ngự đến đầy oai phong rực rỡ. Ta hãy tha thiết nguyện xin rằng :',
      response: 'Lạy Chúa Giê-su, xin ngự đến.',
      intentions: [
        'Lạy Chúa Ki-tô, trong ngày Chúa giáng lâm vinh hiển, xin nhìn đến phận hèn chúng con, - mà làm cho chúng con đáng hưởng hồng ân Chúa ban tặng.',
        'Chúa đến đem Tin Mừng cho khắp trần gian, - xin cho cả cuộc đời chúng con hằng rao giảng ơn Chúa cứu độ.',
        'Chúc tụng Chúa là Đấng hằng sống và bá chủ muôn loài, nguyện xin Chúa cho lòng chúng con vui mừng hoan hỷ, - đang khi mong chờ Chúa trở lại vinh quang.',
        'Này chúng con đang mỏi mắt trông chờ Chúa đến, - xin tặng ban muôn vàn ân huệ mà an ủi chúng con.',
      ],
    },
    eveningIntercessions: SUNDAY_INTERCESSIONS_ODD.evening,
    benedictusAntiphon:
      'Khi tới ngày mãn nguyệt khai hoa, Đức Ma-ri-a đã sinh hạ con trai đầu lòng.',
    magnificatAntiphon:
      'Khi vầng đông nhuộm đỏ chân trời, các ngươi sẽ thấy Vua muôn vua được Chúa Cha sai đến, Người oai hùng xuất hiện như tân lang rời bỏ khuê phòng.',
    collect:
      'Lạy Chúa Giê-su, xin mau đến chứ đừng trì hoãn nữa! Xin ngự đến nâng đỡ ủi an những ai đặt hết tin tưởng vào tình thương của Chúa. Chúa hằng sống và hiển trị cùng Thiên Chúa Cha, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.',
  }),
};

/**
 * Computes the exact canonical Advent Day Key for any Advent date.
 *
 * Rules per Roman Rite / Các Giờ Kinh Phụng Vụ (HĐGMVN):
 * - December 17–24:
 *   - On weekdays (Mon–Sat): maps directly by calendar date (`advent_12_17`..`advent_12_24`).
 *   - On Sunday IV of Advent (falls Dec 18–24): maps to `advent_week_4_sunday`
 *     (while Evening Prayer uses the corresponding calendar date's Great O-Antiphon).
 *   - On Sunday III of Advent (if Dec 17 is Sunday): maps to `advent_week_3_sunday`
 *     (while Evening Prayer uses Dec 17's O-Antiphon `O Sapientia`).
 * - First Sunday of Advent through December 16:
 *   - Maps strictly by `(seasonWeek, dayOfWeek)` -> `advent_week_{1|2|3}_{sunday..saturday}`.
 *   - Never collapses Week II or Week III weekdays into Week I.
 */
export function getAdventDayKey(params: {
  seasonWeek: number;
  month: number;
  day: number;
  dayOfWeek: number;
}): AdventDayKey | null {
  const { seasonWeek, month, day, dayOfWeek } = params;
  if (dayOfWeek < 0 || dayOfWeek > 6) return null;

  // Late Advent: December 17–24
  if (month === 12 && day >= 17 && day <= 24) {
    if (dayOfWeek === 0) {
      return day === 17 || seasonWeek === 3
        ? 'advent_week_3_sunday'
        : 'advent_week_4_sunday';
    }
    return `advent_12_${day}` as AdventDayKey;
  }

  // Early Advent: Sunday Week I through December 16
  const dowSlug = WEEKDAY_SLUGS[dayOfWeek];
  if (seasonWeek === 4 && dayOfWeek === 0) {
    return 'advent_week_4_sunday';
  }
  if (seasonWeek >= 1 && seasonWeek <= 3) {
    return `advent_week_${seasonWeek}_${dowSlug}` as AdventDayKey;
  }

  return null;
}

/**
 * Returns the Great O-Antiphon record for December 17–23 (and Dec 24 Vigil) when applicable.
 * Used both for Dec 17–24 weekdays AND for Sunday III/IV Advent Vespers falling inside Dec 17–24.
 */
export function getAdventOAntiphonForDate(month: number, day: number): string | null {
  if (month !== 12 || day < 17 || day > 24) return null;
  const key = `advent_12_${day}` as AdventDayKey;
  return ADVENT_PROPER_BY_KEY[key]?.evening.magnificatAntiphon ?? null;
}

export function getAdventDayProper(key: AdventDayKey): AdventDayProperRecord {
  return ADVENT_PROPER_BY_KEY[key];
}

// =========================================================================
// Canonical Benedictus & Magnificat fallback verses (in case Psalter lacks them)
// =========================================================================

const FALLBACK_BENEDICTUS_BLOCKS: StructuredLiturgyBlock[] = [
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 1,
    lines: [
      'Chúc tụng Đức Chúa là Thiên Chúa Ít-ra-en,',
      'Đã viếng thăm cứu chuộc dân Người.',
      'Từ dòng dõi trung thần Đa-vít,',
      'Người đã cho xuất hiện',
      'Vị Cứu Tinh quyền thế để giúp ta.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 2,
    lines: [
      'Như Người đã dùng miệng các vị thánh ngôn sứ',
      'Mà phán hứa tự ngàn xưa:',
      'Sẽ cứu ta thoát khỏi địch thù,',
      'Thoát tay mọi kẻ hằng ghen ghét;',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 3,
    lines: [
      'Sẽ trọn bề nhân nghĩa với tổ tiên',
      'Và nhớ lại lời xưa giao ước;',
      'Chúa đã thề với tổ phụ Áp-ra-ham',
      'Rằng sẽ giải phóng ta khỏi tay địch thù,',
      'Và cho ta chẳng còn sợ hãi,',
      'Để ta sống thánh thiện công chính trước nhan Người,',
      'Mà phụng thờ Người suốt cả đời ta.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 4,
    lines: [
      'Hài nhi hỡi, con sẽ mang tước hiệu',
      'Là ngôn sứ của Đấng Tối Cao:',
      'Con sẽ đi trước Chúa, mở lối cho Người,',
      'Bảo cho dân Chúa biết: Người sẽ cứu độ',
      'Là tha cho họ hết mọi tội khiên.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 5,
    lines: [
      'Thiên Chúa ta đầy lòng trắc ẩn,',
      'Cho Vầng Đông tự chốn cao vời viếng thăm ta,',
      'Soi sáng những ai ngồi nơi tăm tối',
      'Và trong bóng tử thần,',
      'dẫn ta bước vào đường nẻo bình an.',
    ],
  },
];

const FALLBACK_MAGNIFICAT_BLOCKS: StructuredLiturgyBlock[] = [
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 1,
    lines: [
      'Linh hồn tôi ngợi khen Đức Chúa,',
      'Thần trí tôi hớn hở reo mừng',
      'Vì Thiên Chúa, Đấng cứu độ tôi.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 2,
    lines: [
      'Phận nữ tỳ hèn mọn,',
      'Người đoái thương nhìn tới;',
      'Từ nay hết mọi đời',
      'Sẽ khen tôi diễm phúc.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 3,
    lines: [
      'Đấng Toàn Năng đã làm cho tôi',
      'Biết bao điều cao cả,',
      'Danh Người thật chí thánh chí tôn!',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 4,
    lines: [
      'Đời nọ tới đời kia,',
      'Chúa hằng thương xót',
      'Những ai kính sợ Người.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 5,
    lines: [
      'Chúa giơ tay biểu dương sức mạnh,',
      'Dẹp tan phường lòng trí kiêu căng.',
      'Chúa hạ bệ những ai quyền thế,',
      'Người nâng cao mọi kẻ khiêm nhường.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 6,
    lines: [
      'Kẻ đói nghèo, Chúa ban của đầy dư,',
      'Người giàu có, lại đuổi về tay trắng.',
      'Chúa độ trì Ít-ra-en, tôi tớ của Người,',
      'Như đã hứa cùng cha ông chúng ta,',
      'Vì Người nhớ lại lòng thương xót',
      'Dành cho tổ phụ Áp-ra-ham',
      'Và cho con cháu đến muôn đời.',
    ],
  },
];

const FALLBACK_INVITATORY_PSALM_BLOCKS: StructuredLiturgyBlock[] = [
  {
    type: 'rubric',
    label: 'Tv 94',
    text: 'Tv 94',
  },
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
      'giữ chủ quyền muôn ngọn núi vút cao. *',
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
      'như tại Mê-ri-ba, như ngày ở Ma-xa trong sa mạc,',
      'nơi tổ phụ các ngươi đã từng thách thức',
      'và dám thử thách Ta dù đã thấy những việc Ta làm.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 5,
    lines: [
      'Suốt bốn mươi năm, dòng giống này làm Ta chán ngán,',
      'Ta đã nói: Đây là dân tâm hồn lầm lạc,',
      'chúng nào biết đến đường lối của Ta!',
      'Nên Ta mới thịnh nộ thề rằng:',
      'Chúng sẽ không được vào chốn yên nghỉ của Ta."',
    ],
  },
];

function buildHymnBlocks(stanzas: readonly (readonly string[])[]): StructuredLiturgyBlock[] {
  return stanzas.map((lines, idx) => ({
    type: 'verse' as const,
    role: idx % 2 === 0 ? ('CHOIR_1' as const) : ('CHOIR_2' as const),
    stanza: idx + 1,
    lines: [...lines],
  }));
}

function buildShortResponsoryBlocks(
  resp: AdventResponsory,
  isMorningOrEvening: boolean
): StructuredLiturgyBlock[] {
  if (isMorningOrEvening) {
    return [
      {
        type: 'rubric',
        label: 'RESPONSORY_XD',
        text: resp.firstLine,
      },
      {
        type: 'rubric',
        label: 'RESPONSORY_X',
        text: resp.secondLine,
      },
    ];
  }
  return [
    {
      type: 'response',
      role: 'PRESIDER',
      leader: resp.firstLine,
      people: resp.secondLine,
    },
  ];
}

function buildIntercessionsBlocks(intercessions: AdventIntercessions): StructuredLiturgyBlock[] {
  return [
    {
      type: 'paragraph',
      text: `${intercessions.intro}\n${intercessions.response}\n${intercessions.intentions.join('\n')}`,
    },
  ];
}

const PSALM_SECTION_TITLE_RE = /^(?:Ca\s+[Vv][iị]nh|T[Vv]\s*\d+|Thánh\s+[Vv]ịnh\s*\d+|Tc\s+(?!Tin\s+Mừng))/i;
const INVITATORY_TV94_TITLE_RE = /^T[Vv]\s*94(?:\s|$|\()/i;
const GOSPEL_CANTICLE_BODY_RE = /^(?:Thánh\s+ca\s+Tin\s+Mừng|Benedictus|Magnificat)/i;
const GIAO_DAU_RE = /^Giáo\s+đầu/i;
const HYMN_RE = /^(?:Thánh\s+thi|Giờ\s+(?:Ba|Sáu|Chín)\s*[·•:\-–—]?\s*Thánh\s+thi)/i;
const COLLECT_RE = /^Lời\s+nguyện/i;
const KET_THUC_RE = /^\*?Kết\s+thúc/i;

/**
 * Composes a complete, liturgically accurate Advent hour by preserving 100% of the
 * 4-Week Psalter psalmody (`Ca vịnh`, Psalms, OT/NT Canticles) from `psalterSections`
 * while cleanly overlaying the exact day-proper Advent slots from `ADVENT_PROPER_BY_KEY`.
 */
function logAdventHourSources(info: {
  dayKey: AdventDayKey;
  activeHour: LiturgicalHourType;
  hymn: string;
  antiphons: string;
  canticleAntiphon?: string;
  reading: string;
  responsory: string;
  intercessions?: string;
  prayer: string;
}): void {
  if (typeof console !== 'undefined' && typeof console.debug === 'function') {
    console.debug('[LiturgyAssemble][Advent]', info);
  }
}

export function composeAdventHourWithPsalter(params: {
  psalterSections: AdventHourSection[];
  activeHour: LiturgicalHourType;
  dayKey: AdventDayKey;
  /** Effective liturgical month/day (already shifted +1 day for First Vespers) */
  effectiveMonth: number;
  effectiveDay: number;
  /** Calendar month/day (used to pick the exact O-Antiphon on Dec 17–23 First Vespers) */
  calendarMonth: number;
  calendarDay: number;
  /** Liturgical day of week (0 = Sunday .. 6 = Saturday) for Dec 17–23 weekday psalmody antiphons. */
  dayOfWeek?: number;
  /** Optional Tier 1 Solemnity/Feast proper psalm antiphons (overrides Seasonal & Psalter antiphons). */
  solemnityOrFeastAntiphons?: readonly string[] | null;
  /** Liturgical Year Sunday Cycle (A / B / C) for CN.1–CN.4 Benedictus & Magnificat I/II antiphons. */
  sundayCycle?: LiturgicalYearCycle;
}): AdventHourSection[] {
  const {
    psalterSections,
    activeHour,
    dayKey,
    effectiveMonth,
    effectiveDay,
    calendarMonth,
    calendarDay,
    dayOfWeek,
    solemnityOrFeastAntiphons,
    sundayCycle,
  } = params;

  const effectiveDayKey: AdventDayKey =
    effectiveMonth === 12 &&
    effectiveDay >= 17 &&
    effectiveDay <= 24 &&
    dayOfWeek !== 0 &&
    activeHour !== 'EVENING_PRAYER_1' &&
    dayKey !== 'advent_week_4_sunday' &&
    dayKey !== 'advent_week_3_sunday'
      ? (`advent_12_${effectiveDay}` as AdventDayKey)
      : dayKey;

  const isDec17To23WeekdayKey =
    effectiveDayKey === 'advent_12_17' ||
    effectiveDayKey === 'advent_12_18' ||
    effectiveDayKey === 'advent_12_19' ||
    effectiveDayKey === 'advent_12_20' ||
    effectiveDayKey === 'advent_12_21' ||
    effectiveDayKey === 'advent_12_22' ||
    effectiveDayKey === 'advent_12_23';

  const lateAdventWeekdayAntiphons: PsalmodyAntiphonTuple | undefined =
    isDec17To23WeekdayKey && typeof dayOfWeek === 'number' && dayOfWeek >= 1 && dayOfWeek <= 6
      ? LATE_ADVENT_WEEKDAY_PSALM_ANTIPHONS[
          WEEKDAY_SLUGS[dayOfWeek] as Exclude<AdventWeekdaySlug, 'sunday'>
        ]
      : undefined;

  const adventSundayKeyMap: Partial<Record<AdventDayKey, YearCycleAntiphonKey>> = {
    advent_week_1_sunday: 'ADVENT_1',
    advent_week_2_sunday: 'ADVENT_2',
    advent_week_3_sunday: 'ADVENT_3',
    advent_week_4_sunday: 'ADVENT_4',
  };
  const adventCycleKey = adventSundayKeyMap[effectiveDayKey];

  const proper = ADVENT_PROPER_BY_KEY[effectiveDayKey];
  const isLateAdventPhase =
    proper.phase === 'LATE_ADVENT' ||
    (calendarMonth === 12 && calendarDay >= 17 && calendarDay <= 24) ||
    (effectiveMonth === 12 && effectiveDay >= 17 && effectiveDay <= 24);
  const hymnPhase: 'EARLY_ADVENT' | 'LATE_ADVENT' = isLateAdventPhase
    ? 'LATE_ADVENT'
    : 'EARLY_ADVENT';
  const idPrefix = `advent-${effectiveDayKey}-${activeHour.toLowerCase()}`;

  // Extract Invitatory Tv 94 separately so it stays immediately after Giáo đầu and is never repeated in Ca vịnh
  const psalterTv94Section = psalterSections.find((s) =>
    INVITATORY_TV94_TITLE_RE.test((s.title ?? '').trim())
  );

  // Extract Psalter psalmody sections (preserving all Psalms + OT/NT Canticles verbatim, excluding Invitatory Tv 94)
  const psalterPsalmSections = psalterSections.filter((s) => {
    const title = (s.title ?? '').trim();
    return PSALM_SECTION_TITLE_RE.test(title) && !INVITATORY_TV94_TITLE_RE.test(title);
  });

  // Extract Psalter Giáo đầu opening response blocks (Lạy Chúa Trời, xin mở miệng con...)
  const psalterGiaoDau = psalterSections.find((s) => GIAO_DAU_RE.test((s.title ?? '').trim()));
  const psalterGiaoDauOpeningBlocks = (psalterGiaoDau?.blocks ?? []).filter(
    (b) => b.type !== 'antiphon'
  );

  // Extract Psalter Benedictus / Magnificat canticle body verses (if present)
  const psalterGospelBodySec = psalterSections.find((s) =>
    GOSPEL_CANTICLE_BODY_RE.test((s.title ?? '').trim())
  );

  // Extract clean closing section (if valid response, avoiding stray "Tuần II" footer text)
  const psalterClosing = psalterSections.find(
    (s) =>
      KET_THUC_RE.test((s.title ?? '').trim()) &&
      s.blocks.some((b) => b.type === 'response')
  );
  const defaultClosingSection: AdventHourSection = psalterClosing ?? {
    id: `${idPrefix}-closing`,
    title: 'Kết thúc',
    blocks: [
      {
        type: 'response',
        role: 'PRESIDER',
        leader: 'Nào ta chúc tụng Chúa.',
        people: 'Tạ ơn Chúa.',
      },
    ],
  };

  // -------------------------------------------------------------------------
  // 1. OFFICE OF READINGS (Kinh Sách)
  // -------------------------------------------------------------------------
  if (activeHour === 'OFFICE_OF_READINGS') {
    const resolvedOorAntiphons = resolvePsalmodyAntiphonsByPriority({
      solemnityOrFeastAntiphons,
      seasonalProperAntiphons: proper.officeOfReadingsPsalmAntiphons,
      seasonalLabel: proper.titleVi,
    });
    const composedOorPsalms = composePsalmodySectionsWithAntiphons(
      psalterPsalmSections,
      resolvedOorAntiphons
    );
    // Dec 17–24 uses fixed date-based OOR responsories in KPV (including when Dec 20 falls on Sunday IV Advent)
    const dec17To24OorKey =
      effectiveMonth === 12 && effectiveDay >= 17 && effectiveDay <= 24
        ? (`advent_12_${effectiveDay}` as AdventDayKey)
        : null;
    const dynamicOorResponsory =
      dec17To24OorKey && ADVENT_PROPER_BY_KEY[dec17To24OorKey]
        ? ADVENT_PROPER_BY_KEY[dec17To24OorKey].officeOfReadingsResponsory
        : proper.officeOfReadingsResponsory;
    const out: AdventHourSection[] = [
      {
        id: `${idPrefix}-hymn`,
        title: 'Thánh thi',
        blocks: buildHymnBlocks(ADVENT_HYMNS[hymnPhase].OFFICE_OF_READINGS),
      },
      ...composedOorPsalms,
      {
        id: `${idPrefix}-responsory`,
        title: 'Xướng đáp',
        blocks: buildShortResponsoryBlocks(dynamicOorResponsory, false),
      },
      {
        id: `${idPrefix}-collect`,
        title: 'Lời nguyện',
        blocks: [{ type: 'paragraph', text: proper.collect }],
      },
    ];
    logAdventHourSources({
      dayKey: effectiveDayKey,
      activeHour,
      hymn: `ADVENT_HYMNS.${hymnPhase}.OFFICE_OF_READINGS`,
      antiphons: solemnityOrFeastAntiphons ? 'solemnityOrFeast' : `${effectiveDayKey}.officeOfReadingsPsalmAntiphons`,
      reading: 'psalter/lectionary',
      responsory: dec17To24OorKey && ADVENT_PROPER_BY_KEY[dec17To24OorKey] ? `${dec17To24OorKey}.officeOfReadingsResponsory` : `${effectiveDayKey}.officeOfReadingsResponsory`,
      prayer: `${effectiveDayKey}.collect`,
    });
    return out;
  }

  // -------------------------------------------------------------------------
  // 2. MIDDAY PRAYER (Giờ Ba / Giờ Sáu / Giờ Chín)
  // -------------------------------------------------------------------------
  if (
    activeHour === 'MIDDAY_TERCE' ||
    activeHour === 'MIDDAY_SEXT' ||
    activeHour === 'MIDDAY_NONE'
  ) {
    const middaySlot =
      activeHour === 'MIDDAY_TERCE'
        ? proper.midday.terce
        : activeHour === 'MIDDAY_SEXT'
          ? proper.midday.sext
          : proper.midday.none;
    const middayHymnTitle =
      activeHour === 'MIDDAY_TERCE'
        ? 'Thánh thi · Giờ Ba'
        : activeHour === 'MIDDAY_SEXT'
          ? 'Thánh thi · Giờ Sáu'
          : 'Thánh thi · Giờ Chín';
    // Replace Ordinary Time Psalter Midday antiphons with the single proper Advent Midday antiphon
    // while preserving the 4-Week Psalter psalm bodies verbatim (GILH §121, §123).
    const singleMiddayAntiphon = ADVENT_SINGLE_MIDDAY_ANTIPHONS[activeHour];
    const composedMiddayPsalms: AdventHourSection[] = psalterPsalmSections.map((sec, idx) => {
      const pureContent = extractPsalmContentBlocks(sec.blocks);
      if (idx === 0) {
        return {
          ...sec,
          blocks: [
            {
              type: 'antiphon',
              label: 'ĐC:',
              text: singleMiddayAntiphon,
            },
            ...pureContent,
          ],
        };
      }
      return {
        ...sec,
        blocks: pureContent,
      };
    });
    // Per canonical KPV rules: ONLY Dec 17-24 (LATE_ADVENT) uses "Vòng luân chuyển thời gian tuyệt mỹ..."
    // Early Advent (before Dec 17) uses the 3 standard Midday hymns (Giờ Ba / Giờ Sáu / Giờ Chín).
    const middayHymnBlocks =
      hymnPhase === 'LATE_ADVENT'
        ? buildHymnBlocks(ADVENT_HYMNS.LATE_ADVENT.MIDDAY)
        : MIDDAY_HYMNS_BY_HOUR[activeHour].blocksVi;
    const out: AdventHourSection[] = [
      {
        id: `${idPrefix}-hymn`,
        title: middayHymnTitle,
        blocks: middayHymnBlocks,
      },
      ...composedMiddayPsalms,
      {
        id: `${idPrefix}-reading`,
        title: `Lời Chúa (${middaySlot.reading.citation})`,
        citation: middaySlot.reading.citation,
        blocks: [{ type: 'paragraph', text: middaySlot.reading.text }],
      },
      {
        id: `${idPrefix}-responsory`,
        title: 'Xướng đáp',
        blocks: buildShortResponsoryBlocks(middaySlot.responsory, false),
      },
      {
        id: `${idPrefix}-collect`,
        title: 'Lời nguyện',
        blocks: [{ type: 'paragraph', text: proper.collect }],
      },
      defaultClosingSection,
    ];
    logAdventHourSources({
      dayKey: effectiveDayKey,
      activeHour,
      hymn: hymnPhase === 'LATE_ADVENT' ? 'ADVENT_HYMNS.LATE_ADVENT.MIDDAY' : `MIDDAY_HYMNS_BY_HOUR.${activeHour}`,
      antiphons: `ADVENT_SINGLE_MIDDAY_ANTIPHONS.${activeHour}`,
      reading: `${effectiveDayKey}.${activeHour}.reading (${middaySlot.reading.citation})`,
      responsory: `${effectiveDayKey}.${activeHour}.responsory`,
      prayer: `${effectiveDayKey}.collect`,
    });
    return out;
  }

  // -------------------------------------------------------------------------
  // 3. MORNING PRAYER (Kinh Sáng)
  // -------------------------------------------------------------------------
  if (activeHour === 'MORNING_PRAYER') {
    // Strictly separate Psalm Bodies (from 4-Week Psalter) and 3 Morning Antiphons
    // resolved by 3-tier GILH priority (Solemnity/Feast > Seasonal/Sunday/Dec 17-24 > Psalter Default).
    const resolvedMorningAntiphons = resolvePsalmodyAntiphonsByPriority({
      solemnityOrFeastAntiphons,
      seasonalProperAntiphons: lateAdventWeekdayAntiphons ?? proper.morning.psalmAntiphons,
      seasonalLabel: proper.titleVi,
    });
    const composedMorningPsalms = composePsalmodySectionsWithAntiphons(
      psalterPsalmSections,
      resolvedMorningAntiphons
    );

    const giaoDauBlocks: StructuredLiturgyBlock[] = [
      ...(psalterGiaoDauOpeningBlocks.length > 0
        ? psalterGiaoDauOpeningBlocks
        : [
            {
              type: 'response' as const,
              role: 'PRESIDER' as const,
              leader: 'Lạy Chúa Trời, xin mở miệng con,',
              people: 'cho con cất tiếng ngợi khen Ngài.',
            },
          ]),
      {
        type: 'antiphon',
        label: 'ĐC:',
        text: proper.invitatoryAntiphon,
      },
    ];

    const tv94Section: AdventHourSection = psalterTv94Section ?? {
      id: `${idPrefix}-tv94`,
      title: 'Tv 94',
      blocks: FALLBACK_INVITATORY_PSALM_BLOCKS.filter((b) => b.type !== 'rubric'),
    };

    const benedictusBodyBlocks =
      psalterGospelBodySec && psalterGospelBodySec.blocks.some((b) => b.type === 'verse')
        ? psalterGospelBodySec.blocks.filter((b) => b.type !== 'antiphon')
        : FALLBACK_BENEDICTUS_BLOCKS;

    const out: AdventHourSection[] = [
      {
        id: `${idPrefix}-invitatory`,
        title: 'Giáo đầu',
        blocks: giaoDauBlocks,
      },
      tv94Section,
      {
        id: `${idPrefix}-hymn`,
        title: 'Thánh thi',
        blocks: buildHymnBlocks(ADVENT_HYMNS[hymnPhase].MORNING_PRAYER),
      },
      ...composedMorningPsalms,
      {
        id: `${idPrefix}-reading`,
        title: `Lời Chúa (${proper.morning.shortReading.citation})`,
        citation: proper.morning.shortReading.citation,
        blocks: [{ type: 'paragraph', text: proper.morning.shortReading.text }],
      },
      {
        id: `${idPrefix}-responsory`,
        title: 'Xướng đáp',
        blocks: buildShortResponsoryBlocks(proper.morning.responsory, true),
      },
      {
        id: `${idPrefix}-benedictus-antiphon`,
        title: 'Tc Tin Mừng',
        blocks: [
          {
            type: 'antiphon',
            label: adventCycleKey && sundayCycle ? `ĐC (Năm ${sundayCycle}):` : 'ĐC:',
            text:
              (adventCycleKey && sundayCycle
                ? getYearCycleGospelAntiphon({
                    key: adventCycleKey,
                    sundayCycle,
                    activeHour: 'MORNING_PRAYER',
                  })
                : null) ?? proper.morning.benedictusAntiphon,
          },
        ],
      },
      {
        id: `${idPrefix}-benedictus-body`,
        title: 'Thánh ca Tin Mừng "Chúc tụng Đức Chúa"',
        blocks: benedictusBodyBlocks,
      },
      {
        id: `${idPrefix}-intercessions`,
        title: 'Lời cầu',
        blocks: buildIntercessionsBlocks(proper.morning.intercessions),
      },
      {
        id: `${idPrefix}-collect`,
        title: 'Lời nguyện',
        blocks: [{ type: 'paragraph', text: proper.collect }],
      },
    ];
    const usedCycleBenedictus = Boolean(
      adventCycleKey &&
        sundayCycle &&
        getYearCycleGospelAntiphon({
          key: adventCycleKey,
          sundayCycle,
          activeHour: 'MORNING_PRAYER',
        })
    );
    logAdventHourSources({
      dayKey: effectiveDayKey,
      activeHour,
      hymn: `ADVENT_HYMNS.${hymnPhase}.MORNING_PRAYER`,
      antiphons: solemnityOrFeastAntiphons
        ? 'solemnityOrFeast'
        : lateAdventWeekdayAntiphons && typeof dayOfWeek === 'number'
          ? `LATE_ADVENT_WEEKDAY_PSALM_ANTIPHONS[${WEEKDAY_SLUGS[dayOfWeek]}]`
          : `${effectiveDayKey}.morning.psalmAntiphons`,
      canticleAntiphon: usedCycleBenedictus
        ? `yearCycle(${sundayCycle})`
        : `${effectiveDayKey}.morning.benedictusAntiphon`,
      reading: `${effectiveDayKey}.morning.shortReading (${proper.morning.shortReading.citation})`,
      responsory: `${effectiveDayKey}.morning.responsory`,
      intercessions: `${effectiveDayKey}.morning.intercessions`,
      prayer: `${effectiveDayKey}.collect`,
    });
    return out;
  }

  // -------------------------------------------------------------------------
  // 4. EVENING PRAYER I & II (Kinh Chiều I / Kinh Chiều II)
  // -------------------------------------------------------------------------
  // Select First Vespers (eveningI) when activeHour === EVENING_PRAYER_1, otherwise Second Vespers / Weekday (evening).
  const eveningProper =
    activeHour === 'EVENING_PRAYER_1' && proper.eveningI ? proper.eveningI : proper.evening;

  // Strictly separate Psalm Bodies (from 4-Week Psalter) and 3 Evening Antiphons
  // resolved by 3-tier GILH priority (Solemnity/Feast > Seasonal/Sunday/Dec 17-24 > Psalter Default).
  const resolvedEveningAntiphons = resolvePsalmodyAntiphonsByPriority({
    solemnityOrFeastAntiphons,
    seasonalProperAntiphons:
      activeHour === 'EVENING_PRAYER_1'
        ? eveningProper.psalmAntiphons
        : (lateAdventWeekdayAntiphons ?? eveningProper.psalmAntiphons),
    seasonalLabel: proper.titleVi,
  });
  const resolvedEveningPsalmSections = composePsalmodySectionsWithAntiphons(
    psalterPsalmSections,
    resolvedEveningAntiphons
  );

  // Determine Magnificat antiphon: during Dec 17–23 (or Dec 24), always apply the
  // calendar evening's Great O-Antiphon (even on Sunday III/IV First or Second Vespers).
  const oAntiphonMonth = activeHour === 'EVENING_PRAYER_1' ? calendarMonth : effectiveMonth;
  const oAntiphonDay = activeHour === 'EVENING_PRAYER_1' ? calendarDay : effectiveDay;
  const oAntiphon = getAdventOAntiphonForDate(oAntiphonMonth, oAntiphonDay);
  const cycleMagnificatAntiphon =
    !oAntiphon && adventCycleKey && sundayCycle
      ? getYearCycleGospelAntiphon({
          key: adventCycleKey,
          sundayCycle,
          activeHour: activeHour === 'EVENING_PRAYER_1' ? 'EVENING_PRAYER_1' : 'EVENING_PRAYER_2',
        })
      : null;
  const magnificatAntiphon =
    oAntiphon ?? cycleMagnificatAntiphon ?? eveningProper.magnificatAntiphon;

  const rawMagnificatBodyBlocks =
    psalterGospelBodySec && psalterGospelBodySec.blocks.some((b) => b.type === 'verse')
      ? psalterGospelBodySec.blocks.filter((b) => b.type !== 'antiphon')
      : FALLBACK_MAGNIFICAT_BLOCKS;
  const magnificatBodyBlocks = rawMagnificatBodyBlocks.reduce<StructuredLiturgyBlock[]>(
    (acc, block) => {
      if (
        (block.type === 'paragraph' || block.type === 'rubric') &&
        typeof block.text === 'string' &&
        /^(?:chúa["”]?\s*)?\(?magnificat\)?$/i.test(block.text.trim())
      ) {
        return acc;
      }
      if (block.type === 'verse' && Array.isArray(block.lines)) {
        const cleanedLines = block.lines.filter(
          (ln) => !/^(?:chúa["”]?\s*)?\(?magnificat\)?$/i.test((ln ?? '').trim())
        );
        if (cleanedLines.length > 0) {
          acc.push({ ...block, lines: cleanedLines });
        }
        return acc;
      }
      acc.push(block);
      return acc;
    },
    []
  );

  const out: AdventHourSection[] = [
    {
      id: `${idPrefix}-hymn`,
      title: 'Thánh thi',
      blocks: buildHymnBlocks(ADVENT_HYMNS[hymnPhase].EVENING_PRAYER),
    },
    ...resolvedEveningPsalmSections,
    {
      id: `${idPrefix}-reading`,
      title: `Lời Chúa (${eveningProper.shortReading.citation})`,
      citation: eveningProper.shortReading.citation,
      blocks: [{ type: 'paragraph', text: eveningProper.shortReading.text }],
    },
    {
      id: `${idPrefix}-responsory`,
      title: 'Xướng đáp',
      blocks: buildShortResponsoryBlocks(eveningProper.responsory, true),
    },
    {
      id: `${idPrefix}-magnificat-antiphon`,
      title: 'Tc Tin Mừng',
      blocks: [
        {
          type: 'antiphon',
          label: cycleMagnificatAntiphon && sundayCycle ? `ĐC (Năm ${sundayCycle}):` : 'ĐC:',
          text: magnificatAntiphon,
        },
      ],
    },
    {
      id: `${idPrefix}-magnificat-body`,
      title: 'Thánh ca Tin Mừng “Linh hồn tôi ngợi khen Đức Chúa” (Magnificat)',
      citation: 'Lc 1,46-55',
      blocks: magnificatBodyBlocks.length > 0 ? magnificatBodyBlocks : FALLBACK_MAGNIFICAT_BLOCKS,
    },
    {
      id: `${idPrefix}-intercessions`,
      title: 'Lời cầu',
      blocks: buildIntercessionsBlocks(eveningProper.intercessions),
    },
    {
      id: `${idPrefix}-collect`,
      title: 'Lời nguyện',
      blocks: [{ type: 'paragraph', text: proper.collect }],
    },
  ];

  // Ensure Collect is present
  if (!out.some((s) => COLLECT_RE.test(s.title))) {
    out.push({
      id: `${idPrefix}-collect-fallback`,
      title: 'Lời nguyện',
      blocks: [{ type: 'paragraph', text: proper.collect }],
    });
  }

  const epSlot = activeHour === 'EVENING_PRAYER_1' && proper.eveningI ? 'eveningI' : 'evening';
  logAdventHourSources({
    dayKey: effectiveDayKey,
    activeHour,
    hymn: `ADVENT_HYMNS.${hymnPhase}.EVENING_PRAYER`,
    antiphons: solemnityOrFeastAntiphons
      ? 'solemnityOrFeast'
      : activeHour !== 'EVENING_PRAYER_1' && lateAdventWeekdayAntiphons && typeof dayOfWeek === 'number'
        ? `LATE_ADVENT_WEEKDAY_PSALM_ANTIPHONS[${WEEKDAY_SLUGS[dayOfWeek]}]`
        : `${effectiveDayKey}.${epSlot}.psalmAntiphons`,
    canticleAntiphon: oAntiphon
      ? `O-Antiphon(${oAntiphonMonth}/${oAntiphonDay})`
      : cycleMagnificatAntiphon
        ? `yearCycle(${sundayCycle})`
        : `${effectiveDayKey}.${epSlot}.magnificatAntiphon`,
    reading: `${effectiveDayKey}.${epSlot}.shortReading (${eveningProper.shortReading.citation})`,
    responsory: `${effectiveDayKey}.${epSlot}.responsory`,
    intercessions: `${effectiveDayKey}.${epSlot}.intercessions`,
    prayer: `${effectiveDayKey}.collect`,
  });

  return out;
}
