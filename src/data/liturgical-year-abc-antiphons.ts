/**
 * Authoritative Vietnamese Liturgy of the Hours (Các Giờ Kinh Phụng Vụ — HĐGMVN)
 * Three-Year Sunday Cycle (Năm A / Năm B / Năm C) Gospel Canticle Antiphons
 * (Benedictus at Morning Prayer, Magnificat at Evening Prayer I & II)
 * plus Proper Transition Antiphons (Christmas Vigil, Pentecost Vigil, CN.2GS,
 * and BVM Mother of the Church).
 */

import type { LiturgicalHourType, LiturgicalSeasonCode } from '../types/liturgy';

export type LiturgicalYearCycle = 'A' | 'B' | 'C';

export type YearCycleAntiphonKey =
  | 'ADVENT_1'
  | 'ADVENT_2'
  | 'ADVENT_3'
  | 'ADVENT_4'
  | 'HOLY_FAMILY'
  | 'BAPTISM_OF_LORD'
  | 'LENT_1'
  | 'LENT_2'
  | 'LENT_3'
  | 'LENT_4'
  | 'LENT_5'
  | 'PALM_SUNDAY'
  | 'EASTER_2'
  | 'EASTER_3'
  | 'EASTER_4'
  | 'EASTER_5'
  | 'EASTER_6'
  | 'EASTER_7'
  | 'ASCENSION';

export interface CycleHourAntiphons {
  EVENING_PRAYER_1: Record<LiturgicalYearCycle, string>;
  MORNING_PRAYER: Record<LiturgicalYearCycle, string>;
  EVENING_PRAYER_2: Record<LiturgicalYearCycle, string>;
}

/**
 * Complete canonical HĐGMVN Gospel Canticle Antiphons by Liturgical Year (A / B / C).
 */
export const LITURGICAL_YEAR_ABC_ANTIPHONS: Record<YearCycleAntiphonKey, CycleHourAntiphons> = {
  // =========================================================================
  // MÙA VỌNG (CN. 1A/B/C → CN. 4A/B/C)
  // =========================================================================
  ADVENT_1: {
    EVENING_PRAYER_1: {
      A: 'Kìa Chúa đến cùng với muôn ngàn chư thánh, ngày hôm ấy trời đất sáng ngời ánh quang minh. Ha-lê-lui-a.',
      B: 'Anh em hãy coi chừng, hãy tỉnh thức và cầu nguyện, vì anh em không biết khi nào thời ấy đến. Ha-lê-lui-a.',
      C: 'Bấy giờ thiên hạ sẽ thấy Con Người đầy quyền năng và vinh quang ngự trong đám mây mà đến. Ha-lê-lui-a.',
    },
    MORNING_PRAYER: {
      A: 'Nếu chủ nhà biết được vào canh nào kẻ trộm sẽ đến, chắc ông phải canh thức, không để nó khoét vách nhà mình.',
      B: 'Anh em phải canh thức vì anh em không biết khi nào chủ nhà đến, khi chập tối hay lúc nửa đêm, lúc gà gáy hay khi tảng sáng.',
      C: 'Hãy đứng thẳng và ngẩng đầu lên, vì anh em sắp được giải thoát.',
    },
    EVENING_PRAYER_2: {
      A: 'Thưa bà Ma-ri-a, Thánh Thần sẽ ngự xuống trên Bà: xin đừng sợ, Bà sẽ cưu mang Con Thiên Chúa. Ha-lê-lui-a.',
      B: 'Thưa bà Ma-ri-a, xin đừng sợ, vì Bà đẹp lòng Thiên Chúa, này Bà sẽ thụ thai và sinh hạ một con trai. Ha-lê-lui-a.',
      C: 'Lạy Mẹ Ma-ri-a, Mẹ đã tin vào Chúa, Mẹ hạnh phúc dường bao: những gì Chúa đã phán cùng Mẹ thì Chúa sẽ hoàn thành. Ha-lê-lui-a.',
    },
  },

  ADVENT_2: {
    EVENING_PRAYER_1: {
      A: 'Hãy đến giải thoát chúng con, lạy Chúa là Chúa Tể càn khôn, xin tỏ cho chúng con thấy ánh Tôn Nhan, và chúng con sẽ được cứu độ.',
      B: 'Có tiếng người hô trong hoang địa: Hãy dọn sẵn con đường cho Chúa, sửa lối cho thẳng để Người đi.',
      C: 'Hỡi Giê-ru-sa-lem, hãy đứng lên và nhìn về phương Đông: kìa niềm vui Thiên Chúa ban sắp đến cùng ngươi.',
    },
    MORNING_PRAYER: {
      A: 'Có tiếng người hô trong hoang địa: Hãy dọn sẵn con đường cho Chúa, sửa lối cho thẳng để Người đi.',
      B: 'Ông Gio-an xuất hiện trong hoang địa vừa làm phép rửa vừa rao giảng. Ông kêu gọi người ta chịu phép rửa tỏ lòng sám hối hầu được ơn tha tội.',
      C: 'Có lời Thiên Chúa phán cùng con ông Da-ca-ri-a là Gio-an đang ở trong hoang địa. Ông Gio-an liền đi rao giảng và kêu gọi người ta chịu phép rửa tỏ lòng sám hối hầu được ơn tha tội.',
    },
    EVENING_PRAYER_2: {
      A: 'Ông Gio-an nói rằng: Tôi chỉ làm phép rửa cho anh em bằng nước, để giục lòng anh em sám hối. Còn Đấng đến sau tôi thì quyền thế hơn tôi: chính Người sẽ làm phép rửa cho anh em bằng Thánh Thần và lửa.',
      B: 'Ông Gio-an loan báo rằng: Đấng đến sau tôi thì quyền thế hơn tôi. Tôi không đáng cúi xuống cởi dây dép cho Người.',
      C: 'Mọi thung lũng phải lấp cho đầy, mọi núi đồi phải bạt cho thấp, rồi hết mọi người phàm sẽ thấy ơn Thiên Chúa cứu độ.',
    },
  },

  ADVENT_3: {
    EVENING_PRAYER_1: {
      A: 'Hãy bảo những kẻ nhát đảm rằng: Can đảm lên, đừng sợ! Kìa Thiên Chúa chúng ta sắp ngự đến cứu độ chúng ta.',
      B: 'Có một người được Thiên Chúa sai đến tên là Gio-an. Ông đến để làm chứng về ánh sáng.',
      C: 'Anh em hãy vui luôn trong niềm vui của Chúa! Tôi nhắc lại: hãy vui lên, vì Chúa đã gần đến.',
    },
    MORNING_PRAYER: {
      A: 'Đang ngồi tù, ông Gio-an được nghe biết những việc Đức Ki-tô làm, liền sai hai môn đệ tới hỏi: "Thầy có phải là Đấng Thiên Chúa sai đến không, hay là chúng tôi còn phải đợi ai khác?"',
      B: 'Ông Gio-an nói rằng: "Tôi là tiếng người kêu trong hoang địa, hãy san phẳng đường lối để Chúa đi."',
      C: 'Ông Gio-an nói với mọi người rằng: "Phần tôi, tôi làm phép rửa cho anh em bằng nước, nhưng Đấng quyền thế hơn tôi đang đến, chính Người sẽ làm phép rửa cho anh em bằng Thánh Thần và lửa."',
    },
    EVENING_PRAYER_2: {
      A: 'Thầy có phải là Đấng Thiên Chúa sai đến không, hay là chúng tôi còn phải đợi ai khác? Hãy về tường thuật cho Gio-an những điều anh em đã chứng kiến: người mù được thấy, kẻ chết được sống lại, người nghèo khó được nghe Tin Mừng. Ha-lê-lui-a.',
      B: 'Phần tôi, tôi làm phép rửa bằng nước. Nhưng có một Đấng đang ở giữa các ông mà các ông không biết, Người sẽ đến sau tôi.',
      C: 'Ông Gio-an trả lời rằng: Đấng quyền thế hơn tôi đang đến, tay Người cầm nia rê sạch lúa trong sân, thóc mẩy thì thu vào kho lẫm.',
    },
  },

  ADVENT_4: {
    // Note: Evening Prayer I & II of Advent IV always fall on Dec 17–24 and therefore
    // prioritize the calendar day's Great O-Antiphon (and Dec 24 evening = Christmas Vigil).
    EVENING_PRAYER_1: {
      A: 'Này đây Trinh Nữ sẽ thụ thai và sinh hạ một con trai, người ta sẽ gọi tên con trẻ là Em-ma-nu-en, nghĩa là Thiên Chúa ở cùng chúng ta.',
      B: 'Này tôi là tôi tớ Chúa, tôi xin vâng như lời sứ thần truyền.',
      C: 'Em thật có phúc vì đã tin rằng Chúa sẽ thực hiện những gì Người đã nói với em.',
    },
    MORNING_PRAYER: {
      A: 'Này ông Giu-se, thuộc hoàng tộc Đa-vít, đừng ngại cưới bà Ma-ri-a về, vì người con bà đang cưu mang là do quyền năng Chúa Thánh Thần. Ha-lê-lui-a.',
      B: 'Thiên sứ Gáp-ri-ên được Thiên Chúa sai đến gặp một trinh nữ đã đính hôn với ông Giu-se là người trong hoàng tộc Đa-vít. Trinh nữ ấy tên là Ma-ri-a. Ha-lê-lui-a.',
      C: 'Bà Ma-ri-a trỗi dậy vội vã đi lên miền núi, đến một thành trong xứ Giu-đa. Bà vào nhà ông Da-ca-ri-a và chào bà Ê-li-sa-bét.',
    },
    EVENING_PRAYER_2: {
      A: 'Này ông Giu-se, con vua Đa-vít, đừng ngại đón bà Ma-ri-a vợ ông về, vì người con bà cưu mang là do quyền năng Chúa Thánh Thần.',
      B: 'Bà Ma-ri-a thưa cùng sứ thần: Vâng, tôi đây là nữ tỳ của Chúa, xin Chúa cứ làm cho tôi như lời sứ thần nói.',
      C: 'Phúc thay Mẹ là Đấng đã tin rằng lời Chúa phán cùng Mẹ sẽ được thực hiện.',
    },
  },

  // =========================================================================
  // MÙA GIÁNG SINH (T.GIA A/B/C & CPR.A/B/C)
  // =========================================================================
  HOLY_FAMILY: {
    EVENING_PRAYER_1: {
      A: 'Sứ thần Chúa hiện ra báo mộng cho ông Giu-se rằng: "Này ông, dậy đem Hài Nhi và Mẹ Người trốn sang Ai-cập, và cứ ở đó cho đến khi tôi báo lại."',
      B: 'Cha mẹ Đức Giê-su đem Người lên Giê-ru-sa-lem, để tiến dâng cho Chúa, như đã chép trong Luật Chúa.',
      C: 'Khi đã làm xong mọi việc theo Luật Chúa, ông Giu-se và bà Ma-ri-a cùng với Hài Nhi Giê-su trở về thành Na-da-rét thuộc miền Ga-li-lê.',
    },
    MORNING_PRAYER: {
      A: 'Này đây sứ thần Chúa hiện ra với ông Giu-se bên Ai-cập báo mộng cho ông rằng: "Thức dậy đi! Đem Hài Nhi và Mẹ Người về đất Ít-ra-en, vì những kẻ tìm giết Hài Nhi đã chết rồi."',
      B: 'Cha mẹ Đức Giê-su rất đỗi ngạc nhiên vì những điều thiên hạ nói về Người. Ha-lê-lui-a.',
      C: 'Này con, tại sao con làm thế? Cha con và mẹ đã đau khổ tìm con! — Sao lại phải tìm con? Nào cha mẹ không biết rằng con phải ở trong nhà Cha con sao?',
    },
    EVENING_PRAYER_2: {
      A: 'Ông Giu-se đến ở tại một thành kia gọi là Na-da-rét để ứng nghiệm lời Thiên Chúa phán xưa qua miệng các ngôn sứ: "Người sẽ được gọi là người Na-da-rét."',
      B: 'Trẻ Giê-su lớn dần và mạnh khỏe, đầy đức khôn ngoan, được Thiên Chúa đặc biệt yêu vì.',
      C: 'Đức Giê-su theo cha mẹ trở về Na-da-rét và vâng phục các ngài. Riêng mẹ Người thì hằng ghi nhớ trong lòng tất cả những điều ấy.',
    },
  },

  BAPTISM_OF_LORD: {
    EVENING_PRAYER_1: {
      A: 'Đức Giê-su từ Ga-li-lê đến sông Gio-đan, gặp ông Gio-an để xin ông làm phép rửa cho mình. Nhưng ông Gio-an một mực can Người.',
      B: 'Đấng Cứu Tinh đã chịu phép rửa nhằm đổi mới con người cũ chúng ta, đã dùng nước chữa trị loài người hư hỏng để phục hồi bản năng sa ngã, và nhờ Đức Ki-tô, ta sẽ hưởng ơn cứu chuộc.',
      C: 'Ông Gio-an trả lời mọi người rằng: Phần tôi, tôi làm phép rửa cho anh em bằng nước, nhưng Đấng quyền thế hơn tôi đang đến, Người sẽ làm phép rửa cho anh em bằng Thánh Thần và lửa.',
    },
    MORNING_PRAYER: {
      A: 'Đức Giê-su vừa chịu phép rửa xong, từ dưới nước bước lên, thì các tầng trời mở ra, và Người thấy Thần Khí Thiên Chúa đáp xuống như chim bồ câu và ngự trên Người. Ha-lê-lui-a.',
      B: 'Đức Ki-tô chịu phép rửa là cả trần gian được thánh hóa, chúng ta được tha tội, được thanh tẩy nhờ nước và Thánh Thần. Ha-lê-lui-a.',
      C: 'Khi Đức Giê-su chịu phép rửa và đang cầu nguyện, thì trời mở ra, và Thánh Thần ngự xuống trên Người dưới hình dáng chim bồ câu. Ha-lê-lui-a.',
    },
    EVENING_PRAYER_2: {
      A: 'Và có tiếng từ trời phán rằng: "Đây là Con yêu dấu của Ta, Ta hài lòng về Người." Ha-lê-lui-a.',
      B: 'Chúa Giê-su Ki-tô đã yêu thương chúng ta, đã chịu chết mà giải thoát ta khỏi tội lỗi và làm cho ta trở thành một dân nước chuyên lo việc tế tự, phụng thờ Thiên Chúa là Cha của Người.',
      C: 'Có tiếng từ trời phán rằng: "Con là Con yêu dấu của Cha, Cha hài lòng về Con." Ha-lê-lui-a.',
    },
  },

  // =========================================================================
  // MÙA CHAY & LỄ LÁ (1MC.A/B/C → 5MC.A/B/C & L.LÁ A/B/C)
  // =========================================================================
  LENT_1: {
    EVENING_PRAYER_1: {
      A: 'Đức Giê-su được Thần Khí dẫn vào hoang địa để chịu quỷ cám dỗ. Người ăn chay ròng rã bốn mươi đêm ngày.',
      B: 'Thần Khí liền đẩy Đức Giê-su vào hoang địa. Người ở đó bốn mươi ngày, chịu Xa-tan cám dỗ, sống giữa loài dã thú và có các thiên sứ hầu hạ Người.',
      C: 'Đầy Thánh Thần, Đức Giê-su từ sông Gio-đan trở về và được Thần Khí dẫn đi trong hoang địa suốt bốn mươi ngày.',
    },
    MORNING_PRAYER: {
      A: 'Người ta sống không chỉ nhờ cơm bánh, nhưng còn nhờ mọi lời miệng Thiên Chúa phán ra.',
      B: 'Đức Giê-su đến miền Ga-li-lê rao giảng Tin Mừng của Thiên Chúa. Người nói: "Thời kỳ đã mãn, và Nước Thiên Chúa đã đến gần rồi. Anh em phải sám hối, và tin vào Tin Mừng."',
      C: 'Trong những ngày ấy, Đức Giê-su không ăn gì cả, và khi hết thời gian này, Người cảm thấy đói.',
    },
    EVENING_PRAYER_2: {
      A: 'Xéo đi Xa-tan! Đã có lời chép rằng: "Ngươi phải quỳ lạy Đức Chúa là Thiên Chúa của ngươi, và chỉ thờ phượng một mình Người." Các thiên sứ liền đến gần Người mà hầu hạ.',
      B: 'Muôn lạy Đấng Cứu Tinh hằng hữu, dám xin Người canh giữ luôn luôn, đừng để tên cám dỗ xảo quyệt bắt giữ được chúng con: vì Ngài đã trở thành Đấng hằng thương phù trợ.',
      C: 'Sau khi đã cám dỗ Người hết cách, ma quỷ rời xa Người, chờ thời cơ thuận tiện.',
    },
  },

  LENT_2: {
    EVENING_PRAYER_1: {
      A: 'Đức Giê-su đem các ông Phê-rô, Gia-cô-bê và Gio-an đi theo mình. Người đưa các ông đi riêng ra một chỗ, tới một ngọn núi cao, rồi biến đổi hình dạng trước mắt các ông.',
      B: 'Đức Giê-su biến đổi hình dạng trước mắt các môn đệ; y phục Người trở nên rực rỡ, trắng tinh, không có thợ nào ở trần gian giặt trắng được như vậy.',
      C: 'Đang lúc Đức Giê-su cầu nguyện, dung mạo Người bỗng đổi khác, y phục Người trở nên trắng tinh chói lòa.',
    },
    MORNING_PRAYER: {
      A: 'Từ đám mây có tiếng phán rằng: "Đây là Con Ta yêu dấu làm vui thỏa lòng Ta, hãy vâng nghe lời Người."',
      B: 'Ông Phê-rô thưa cùng Đức Giê-su rằng: "Thưa Thầy, chúng con ở đây thật là hạnh phúc! Chúng con xin dựng ba lều: một cho Thầy, một cho ông Mô-sê, và một cho ông Ê-li-a."',
      C: 'Chúa chúng ta là Đức Giê-su Ki-tô đã tiêu diệt thần chết. Chính Người đã rao giảng Tin Mừng làm sáng tỏ phúc trường sinh bất tử.',
    },
    EVENING_PRAYER_2: {
      A: 'Điều anh em vừa thấy, đừng nói lại với ai cho tới lúc Con Người từ cõi chết sống lại.',
      B: 'Bỗng có một đám mây đến bao phủ các ngài, và từ đám mây có tiếng phán rằng: "Đây là Con yêu dấu của Ta, hãy vâng nghe lời Người."',
      C: 'Từ đám mây có tiếng phán rằng: "Đây là Con yêu dấu của Ta, hãy vâng nghe lời Người." Tiếng ấy vừa chấm dứt thì chỉ còn thấy một mình Đức Giê-su.',
    },
  },

  LENT_3: {
    EVENING_PRAYER_1: {
      A: 'Ai uống nước tôi cho, sẽ không bao giờ khát nữa; nhưng nước tôi cho sẽ trở thành nơi người ấy một mạch nước vọt lên đem lại sự sống đời đời.',
      B: 'Đức Giê-su nói với những người bán bồ câu rằng: "Đem tất cả những thứ này ra khỏi đây, đừng biến nhà Cha tôi thành nơi buôn bán."',
      C: 'Nếu các ông không sám hối, thì các ông cũng sẽ chết hết như vậy.',
    },
    MORNING_PRAYER: {
      A: 'Giờ đã đến, và chính là lúc này đây, giờ những người thờ phượng đích thực sẽ thờ phượng Chúa Cha theo Thần Khí và sự thật, vì Chúa Cha tìm kiếm những ai thờ phượng Người như vậy.',
      B: 'Chúa nói: "Cứ phá hủy đền thờ này đi, nội ba ngày tôi sẽ xây dựng lại." Khi nói về đền thờ như thế, Người nói về thân xác của Người.',
      C: 'Chúng ta được nên công chính nhờ đức tin, nên giờ đây chúng ta sống bình an với Thiên Chúa nhờ Đức Giê-su Ki-tô, Chúa chúng ta.',
    },
    EVENING_PRAYER_2: {
      A: 'Số người tin còn đông hơn nữa, họ nói với người phụ nữ rằng: Bây giờ chúng tôi tin không còn phải vì lời chị nói, nhưng chính chúng tôi đã nghe và biết rằng: Người thật là Đấng cứu độ trần gian.',
      B: 'Trong lúc Đức Giê-su ở Giê-ru-sa-lem vào dịp lễ Vượt Qua, có nhiều kẻ tin vào danh Người, bởi đã từng chứng kiến các dấu lạ Người làm.',
      C: 'Xin ông để nó lại cho đến hết năm nay, tôi sẽ vun xới chung quanh, may ra sau này nó có quả.',
    },
  },

  LENT_4: {
    EVENING_PRAYER_1: {
      A: 'Đức Giê-su phán: Bao lâu tôi còn ở thế gian, tôi là ánh sáng thế gian. Người liền bôi bùn vào mắt anh mù và bảo: "Anh hãy đến hồ Si-lô-ác mà rửa."',
      B: 'Như ông Mô-sê đã giương cao con rắn trong sa mạc, Con Người cũng sẽ phải được giương cao như vậy, để ai tin vào Người thì được sống muôn đời.',
      C: 'Tôi sẽ đứng lên, đi về cùng cha tôi và thưa với người: Thưa cha, con thật đắc tội với Trời và với cha.',
    },
    MORNING_PRAYER: {
      A: 'Có người tên là Giê-su, đã làm một chút bùn xức vào mắt tôi. Tôi đi, tôi rửa và tôi nhìn thấy.',
      B: 'Thiên Chúa yêu trần gian đến nỗi tặng ban cả Con Một, để ai tin vào Con Một của Người thì khỏi phải chết, nhưng được sống muôn đời.',
      C: 'Mau đem áo đẹp nhất mặc cho cậu, xỏ nhẫn vào tay, xỏ dép vào chân, vì con ta đây đã chết mà nay sống lại, đã thất lạc mà nay lại tìm thấy.',
    },
    EVENING_PRAYER_2: {
      A: 'Chưa đời nào nghe nói có ai làm cho một kẻ mù bẩm sinh lại có thể nhìn thấy ngoại trừ Con Thiên Chúa là Đức Ki-tô.',
      B: 'Kẻ sống theo sự thật, thì đến cùng ánh sáng, để thiên hạ thấy rõ: mọi việc họ làm đều là của Thiên Chúa.',
      C: 'Này con, con hằng ở với cha, mọi sự của cha cũng đều là của con. Nhưng chúng ta phải mở tiệc ăn mừng, vì em con đã chết mà nay lại sống, đã thất lạc mà nay lại tìm thấy.',
    },
  },

  LENT_5: {
    EVENING_PRAYER_1: {
      A: 'Đức Giê-su phán với cô Mác-ta rằng: "Thầy đã chẳng nói với chị là nếu chị tin, chị sẽ được thấy vinh quang của Thiên Chúa sao?"',
      B: 'Nếu hạt lúa gieo vào lòng đất không chết đi, thì nó vẫn trơ trọi một mình; còn nếu chết đi, nó mới sinh được nhiều hạt khác.',
      C: 'Ai trong các ông sạch tội, thì cứ việc lấy đá mà ném trước đi.',
    },
    MORNING_PRAYER: {
      A: 'Tôi là sự phục sinh và là sự sống. Ai tin vào tôi, thì dầu đã chết rồi cũng sẽ được sống, và tất cả những ai đang sống và tin vào tôi sẽ không chết bao giờ.',
      B: 'Ai phục vụ Thầy thì hãy theo Thầy; và Thầy ở đâu, kẻ phục vụ Thầy cũng sẽ ở đó.',
      C: 'Nghe vậy họ bỏ đi hết, kẻ trước người sau, bắt đầu từ những người lớn tuổi. Chỉ còn lại một mình Đức Giê-su, và người phụ nữ thì đứng trước mặt Người.',
    },
    EVENING_PRAYER_2: {
      A: 'Con vẫn tin rằng: Thầy là Đức Ki-tô, Con Thiên Chúa, Đấng phải đến thế gian.',
      B: 'Phần tôi, một khi được đưa lên khỏi mặt đất, tôi sẽ kéo mọi người lên với tôi.',
      C: 'Này chị, họ đâu cả rồi? Không người nào lên án chị sao? — Thưa Ngài, không ai cả. Đức Giê-su liền nói: — Tôi cũng vậy, tôi không lên án chị đâu. Chị về đi, từ nay đừng phạm tội nữa.',
    },
  },

  PALM_SUNDAY: {
    EVENING_PRAYER_1: {
      A: 'Chúa Ki-tô đã hạ mình, vâng lời cho đến nỗi bằng lòng chịu chết, chết trên cây thập tự. Chính vì thế, Thiên Chúa đã siêu tôn Người.',
      B: 'Khi Đức Giê-su tiến vào thành thánh, đám đông tung hô: "Hoan hô Con vua Đa-vít! Chúc tụng Đấng ngự đến nhân danh Chúa!"',
      C: 'Lạy Cha, nếu Cha muốn, xin cất chén này xa con. Tuy vậy, xin đừng làm theo ý con, mà làm theo ý Cha.',
    },
    MORNING_PRAYER: {
      A: 'Cầm ngành lá sáng tươi, ta thờ lạy Chúa đang ngự đến. Hãy ra nghênh đón Người, miệng ca hát tung hô: "Chúc tụng Chúa muôn đời vinh hiển!"',
      B: 'Người đi trước, kẻ theo sau cùng reo hò vang dậy: "Hoan hô! Hoan hô! Chúc tụng Đấng ngự đến nhân danh Chúa! Vạn vạn phúc triều đại đang tới, triều đại vua Đa-vít tổ phụ chúng ta!"',
      C: 'Đoàn môn đệ vui mừng hoan hỷ cùng reo vang ca tụng Thiên Chúa: "Vạn vạn tuế Đức Vua, Đấng ngự đến nhân danh Chúa! Hòa bình cõi trời cao, vinh quang chốn cửu trùng!"',
    },
    EVENING_PRAYER_2: {
      A: 'Chúa nói cùng môn đệ: Lời Kinh Thánh chép rằng: "Ta sẽ đánh chết người chăn chiên và cả bầy chiên sẽ tan tác." Nhưng sau ngày sống lại, Thầy sẽ đến miền Ga-li-lê trước anh em; ở đấy anh em sẽ gặp Thầy.',
      B: 'Vạn vạn tuế Thánh Hoàng, Con Đa-vít đại vương, Vị Cứu Tinh nhân hậu ngôn sứ từng loan báo đến chuộc tội muôn dân.',
      C: 'Thầy bảo thật anh em: cần phải ứng nghiệm nơi bản thân Thầy lời Kinh Thánh đã ghi: "Người bị liệt vào hàng phạm pháp." Thật vậy, những gì đã chép về Thầy đều phải được ứng nghiệm.',
    },
  },

  // =========================================================================
  // MÙA PHỤC SINH & LỄ THĂNG THIÊN (CN2PS A/B/C → CN7PS A/B/C & THĂNG THIÊN A/B/C)
  // =========================================================================
  EASTER_2: {
    EVENING_PRAYER_1: {
      A: 'Tám ngày sau, các cửa đều đóng kín, Đức Giê-su đến đứng giữa các môn đệ và nói: "Bình an cho anh em!" Ha-lê-lui-a.',
      B: 'Vào chiều ngày thứ nhất trong tuần, nơi các môn đệ ở, các cửa đều đóng kín, Đức Giê-su đến đứng giữa các ông và nói: "Bình an cho anh em!" Ha-lê-lui-a.',
      C: 'Lạy Chúa, Đức Giê-su phán cùng ông Tô-ma: "Hãy đặt ngón tay vào đây, và hãy nhìn xem tay Thầy; đừng cứng lòng nữa, nhưng hãy tin!" Ha-lê-lui-a.',
    },
    MORNING_PRAYER: {
      A: 'Chúa Giê-su bảo ông Tô-ma: "Hãy đặt tay vào mà nhận ra những dấu đinh. Đừng cứng lòng nữa, nhưng hãy tin." Ha-lê-lui-a.',
      B: 'Chúa Giê-su bảo ông Tô-ma: "Hãy đặt ngón tay vào đây và nhìn xem tay Thầy; đừng cứng lòng nữa, nhưng hãy tin." Ông Tô-ma thưa: "Lạy Chúa của con, lạy Thiên Chúa của con!" Ha-lê-lui-a.',
      C: 'Chúa Giê-su bảo ông Tô-ma: "Hãy đưa bàn tay ra và đặt vào cạnh sườn Thầy. Đừng cứng lòng nữa, nhưng hãy tin." Ha-lê-lui-a.',
    },
    EVENING_PRAYER_2: {
      A: 'Này anh Tô-ma, vì đã thấy Thầy, nên anh mới tin. Ai không thấy mà tin, mới là người có phúc. Ha-lê-lui-a.',
      B: 'Vì đã thấy Thầy nên anh tin; phúc thay những người không thấy mà tin! Ha-lê-lui-a.',
      C: 'Những dấu lạ này đã được ghi chép để anh em tin rằng Đức Giê-su là Đấng Ki-tô, Con Thiên Chúa, và để nhờ tin mà được sống nhờ danh Người. Ha-lê-lui-a.',
    },
  },

  EASTER_3: {
    EVENING_PRAYER_1: {
      A: 'Xin Thầy ở lại với chúng con, vì ngày đã xế chiều và trời đã gần tối. Ha-lê-lui-a.',
      B: 'Chúa Giê-su hiện diện, đứng giữa các môn đệ và nói: "Chúc anh em được bình an!" Ha-lê-lui-a.',
      C: 'Chúa Giê-su nói cùng môn đệ: "Đem một ít cá mới bắt được tới đây." Ông Si-mon Phê-rô bỏ thuyền, rồi kéo lưới lên bờ, lưới đầy những cá lớn. Ha-lê-lui-a.',
    },
    MORNING_PRAYER: {
      A: 'Đức Ki-tô phải chịu khổ hình, rồi ngày thứ ba sẽ từ cõi chết sống lại. Ha-lê-lui-a.',
      B: 'Nhìn chân tay Thầy coi, chính Thầy đây mà! Cứ rờ xem. Ha-lê-lui-a.',
      C: 'Đức Giê-su tiến lại gần, lấy bánh trao cho các môn đệ, và cá Người cũng làm như thế. Đây là lần thứ ba, Người hiện ra với các môn đệ, sau khi trỗi dậy từ cõi chết. Ha-lê-lui-a.',
    },
    EVENING_PRAYER_2: {
      A: 'Khi đồng bàn với các môn đệ, Đức Giê-su cầm lấy bánh, dâng lời chúc tụng rồi bẻ ra trao cho các ông. Mắt các ông bừng mở và nhận ra Người. Ha-lê-lui-a.',
      B: 'Đức Ki-tô phải chịu khổ hình, rồi ngày thứ ba sẽ từ cõi chết sống lại; phải nhân danh Người mà rao giảng cho muôn dân biết rằng: họ phải sám hối để được ơn tha tội. Ha-lê-lui-a.',
      C: 'Này anh Si-mon, con ông Gio-an, anh có thương Thầy không? — Thưa Thầy, Thầy biết rõ mọi sự; Thầy biết con thương Thầy. Đức Giê-su bảo: Hãy chăn dắt đàn chiên của Thầy. Ha-lê-lui-a.',
    },
  },

  EASTER_4: {
    EVENING_PRAYER_1: {
      A: 'Chiên của tôi thì nghe tiếng tôi; tôi biết chúng và chúng theo tôi. Ha-lê-lui-a.',
      B: 'Tôi chính là mục tử nhân lành. Mục tử nhân lành hy sinh mạng sống mình cho đoàn chiên. Ha-lê-lui-a.',
      C: 'Tôi biết chiên của tôi và chiên tôi biết tôi; tôi ban cho chúng sự sống đời đời. Ha-lê-lui-a.',
    },
    MORNING_PRAYER: {
      A: 'Chúa nói: "Tôi là cửa, ai qua tôi mà vào thì sẽ được cứu và tìm được lương thực nuôi mình." Ha-lê-lui-a.',
      B: 'Tôi là người mục tử chăn dắt đoàn chiên. Tôi là đường, là sự thật và là sự sống. Tôi là người mục tử nhân lành, tôi biết chiên của tôi, và chiên tôi biết tôi. Ha-lê-lui-a.',
      C: 'Tôi ban cho chiên của tôi sự sống đời đời, không bao giờ chúng sẽ phải chết, và không ai cướp được chúng khỏi tay tôi. Ha-lê-lui-a.',
    },
    EVENING_PRAYER_2: {
      A: 'Tôi là người mục tử nhân lành: tôi đến cho đoàn chiên được sống và được sống dồi dào. Ha-lê-lui-a.',
      B: 'Tôi còn có những chiên khác không thuộc đoàn này. Tôi cũng phải đưa chúng về, chúng sẽ nghe tiếng tôi, và chỉ có một đoàn chiên và một người mục tử. Ha-lê-lui-a.',
      C: 'Điều Cha tôi đã ban cho tôi thì lớn hơn tất cả, và không ai cướp được khỏi tay Cha. Ha-lê-lui-a.',
    },
  },

  EASTER_5: {
    EVENING_PRAYER_1: {
      A: 'Anh em đừng xao xuyến! Hãy tin vào Thiên Chúa và tin vào Thầy. Trong nhà Cha Thầy, có nhiều chỗ ở. Ha-lê-lui-a.',
      B: 'Thầy là cây nho thật, và Cha Thầy là người trồng nho. Ai ở lại trong Thầy và Thầy ở lại trong người ấy, thì người ấy sinh nhiều hoa trái. Ha-lê-lui-a.',
      C: 'Giờ đây Con Người được tôn vinh, và Thiên Chúa cũng được tôn vinh nơi Người. Ha-lê-lui-a.',
    },
    MORNING_PRAYER: {
      A: 'Thầy là đường, là sự thật và là sự sống, không ai có thể đến với Chúa Cha mà không phải qua Thầy. Ha-lê-lui-a.',
      B: 'Chúa nói: "Ai kết hợp với Thầy và Thầy kết hợp với người ấy, người ấy sẽ sinh hoa kết quả dồi dào." Ha-lê-lui-a.',
      C: 'Chúa nói: "Thầy ban cho anh em một điều răn mới, là phải yêu thương nhau như chính Thầy đã yêu thương anh em." Ha-lê-lui-a.',
    },
    EVENING_PRAYER_2: {
      A: '"Thưa Thầy, xin tỏ cho chúng con thấy Chúa Cha, như thế là chúng con mãn nguyện." Đức Giê-su trả lời: "Thầy ở với anh em bấy lâu rồi. Thế mà, anh Phi-líp-phê, anh chưa biết Thầy ư? Ai xem thấy Thầy là xem thấy Chúa Cha." Ha-lê-lui-a.',
      B: 'Anh em hãy mang lại nhiều hoa trái và trở thành môn đệ của Thầy; điều làm Chúa Cha được tôn vinh là anh em sinh nhiều hoa trái. Ha-lê-lui-a.',
      C: 'Mọi người sẽ nhận biết anh em là môn đệ của Thầy nếu anh em có lòng yêu thương nhau. Ha-lê-lui-a.',
    },
  },

  EASTER_6: {
    EVENING_PRAYER_1: {
      A: 'Nếu anh em yêu mến Thầy, anh em sẽ giữ các điều răn của Thầy. Thầy sẽ xin Chúa Cha và Người sẽ ban cho anh em một Đấng Bảo Trợ khác. Ha-lê-lui-a.',
      B: 'Chúa Cha đã yêu mến Thầy thế nào, Thầy cũng yêu mến anh em như vậy. Anh em hãy ở lại trong tình thương của Thầy. Ha-lê-lui-a.',
      C: 'Ai yêu mến Thầy, thì sẽ giữ lời Thầy. Cha Thầy sẽ yêu mến người ấy. Cha Thầy và Thầy sẽ đến và ở lại với người ấy. Ha-lê-lui-a.',
    },
    MORNING_PRAYER: {
      A: 'Thầy sẽ không để anh em mồ côi; Thầy ra đi và đến với anh em; lòng anh em sẽ được vui mừng. Ha-lê-lui-a.',
      B: 'Thầy đã nói với anh em các điều ấy để anh em được hưởng niềm vui của Thầy, và niềm vui của anh em được trọn vẹn. Ha-lê-lui-a.',
      C: 'Thánh Thần mà Chúa Cha sẽ phái đến nhân danh Thầy, sẽ dạy bảo anh em mọi điều và sẽ làm cho anh em nhớ lại mọi điều Thầy đã nói với anh em. Ha-lê-lui-a.',
    },
    EVENING_PRAYER_2: {
      A: 'Ai yêu mến Thầy thì sẽ được Cha Thầy yêu mến; Thầy cũng sẽ yêu mến người ấy, và sẽ tỏ mình ra cho người ấy. Ha-lê-lui-a.',
      B: 'Đây là điều răn của Thầy: Anh em hãy yêu thương nhau như Thầy đã yêu thương anh em. Không có tình thương nào cao cả hơn tình thương của người đã hy sinh tính mạng vì bạn hữu của mình. Ha-lê-lui-a.',
      C: 'Thầy để lại bình an cho anh em, Thầy ban cho anh em phúc bình an của Thầy. Thầy không ban theo kiểu thế gian. Anh em đừng xao xuyến, đừng sợ hãi. Ha-lê-lui-a.',
    },
  },

  EASTER_7: {
    EVENING_PRAYER_1: {
      A: 'Lạy Cha, giờ đã đến! Xin Cha tôn vinh Con Cha để Con Cha tôn vinh Cha. Ha-lê-lui-a.',
      B: 'Lạy Cha chí thánh, xin gìn giữ các môn đệ trong danh Cha mà Cha đã ban cho Con, để họ nên một như chúng ta. Ha-lê-lui-a.',
      C: 'Lạy Cha, những kẻ Cha đã ban cho Con, Con muốn rằng Con ở đâu, thì họ cũng ở đó với Con. Ha-lê-lui-a.',
    },
    MORNING_PRAYER: {
      A: 'Sự sống đời đời là họ nhận biết Cha, Thiên Chúa duy nhất và chân thật, và nhận biết Đấng Cha đã sai đến, là Giê-su Ki-tô. Ha-lê-lui-a.',
      B: 'Lạy Cha, xin lấy sự thật mà thánh hiến họ; lời Cha là sự thật. Ha-lê-lui-a.',
      C: 'Lạy Cha, xin cho tất cả nên một, như Cha ở trong Con và Con ở trong Cha, để thế gian tin rằng Cha đã sai Con. Ha-lê-lui-a.',
    },
    EVENING_PRAYER_2: {
      A: 'Những người Cha trao phó cho Con, Con đã cho họ biết thánh danh Cha; giờ đây Con sắp đến cùng Cha, Con cầu xin cho họ. Ha-lê-lui-a.',
      B: 'Như Cha đã sai Con đến thế gian, thì Con cũng sai họ đến thế gian. Ha-lê-lui-a.',
      C: 'Con đã cho họ biết danh Cha, và sẽ còn cho biết nữa, để tình Cha đã yêu thương Con ở trong họ, và Con cũng ở trong họ nữa. Ha-lê-lui-a.',
    },
  },

  ASCENSION: {
    EVENING_PRAYER_1: {
      A: 'Lạy Cha, Con đã cho các người Cha giao phó nhận biết danh Cha; nay Con sắp về cùng Cha, xin Cha gìn giữ họ trong danh Cha. Ha-lê-lui-a.',
      B: 'Những người Cha trao phó cho Con, Con đã cho họ biết thánh danh Cha, giờ đây Con sắp đến cùng Cha, Con cầu xin cho họ, chứ không cho thế gian. Ha-lê-lui-a.',
      C: 'Thầy sẽ gửi đến cho anh em điều Cha Thầy đã hứa. Còn anh em, hãy ở lại trong thành, cho đến khi nhận được quyền năng từ trời cao ban xuống. Ha-lê-lui-a.',
    },
    MORNING_PRAYER: {
      A: 'Thầy đi lên Cha Thầy, là Cha của anh em, lên Thiên Chúa của Thầy cũng là Thiên Chúa của anh em. Và này đây, Thầy ở cùng anh em mọi ngày cho đến tận thế. Ha-lê-lui-a.',
      B: 'Thầy đi lên Cha Thầy, là Cha của anh em, lên Thiên Chúa của Thầy cũng là Thiên Chúa của anh em. Anh em hãy đi khắp tứ phương thiên hạ, loan báo Tin Mừng cho mọi loài thụ tạo. Ha-lê-lui-a.',
      C: 'Thầy đi lên Cha Thầy, là Cha của anh em, lên Thiên Chúa của Thầy cũng là Thiên Chúa của anh em. Đang khi chúc lành cho các ông, Người rời khỏi các ông và được đem lên trời. Ha-lê-lui-a.',
    },
    EVENING_PRAYER_2: {
      A: 'Lạy Vua vinh hiển là Chúa Tể càn khôn, Ngài đã chiến thắng và hôm nay ngự chốn cửu trùng. Xin đừng để chúng con mồ côi cô độc, nhưng xin cử Thánh Thần Chân Lý đến cùng chúng con như Chúa Cha đã hứa. Ha-lê-lui-a.',
      B: 'Chúa Giê-su nói chuyện với các môn đệ xong, thì được đưa lên trời và ngự bên hữu Thiên Chúa. Còn các ông thì ra đi rao giảng khắp nơi, có Chúa cùng hoạt động với các ông. Ha-lê-lui-a.',
      C: 'Lạy Vua vinh hiển là Chúa Tể càn khôn, Ngài đã lên trời trong ánh quang huy; các môn đệ bái lạy Người, rồi trở lại Giê-ru-sa-lem, lòng đầy hoan hỷ, và hằng ở trong Đền Thờ mà chúc tụng Thiên Chúa. Ha-lê-lui-a.',
    },
  },
};

/**
 * Special transition antiphons & proper prayers (Christmas Vigil, Pentecost Vigil,
 * 2nd Sunday after Christmas, and BVM Mother of the Church).
 */
export const SPECIAL_TRANSITION_LITURGY = {
  CHRISTMAS_VIGIL_EVENING_1: {
    titleVi: 'Kinh Chiều I · Vọng Lễ Chúa Giáng Sinh',
    magnificatAntiphon:
      'Khi mặt trời mọc lên trên khung trời, các ngươi sẽ thấy Vua trên các vua từ lòng Chúa Cha xuất hiện, như tân lang bước ra khỏi phòng loan.',
    readingCitation: 'Gl 4, 4-5',
    readingText:
      'Khi thời gian tới hồi viên mãn, Thiên Chúa đã sai Con mình tới, sinh làm con một người đàn bà, và sống dưới Lề Luật, để chuộc những ai sống dưới Lề Luật, hầu chúng ta nhận được ơn làm nghĩa tử.',
    responsoryLeader: 'Nội hôm nay, các ngươi sẽ biết Chúa ngự đến,',
    responsoryPeople: 'rồi sớm mai, các ngươi sẽ thấy vinh quang của Người.',
    collect:
      'Lạy Chúa, hằng năm Chúa vẫn cho chúng con được hoan hỷ đón chờ ngày kỷ niệm ơn cứu chuộc. Hôm nay chúng con vui mừng đón rước Con Một Chúa là Đấng Cứu Thế, mai ngày khi Người trở lại làm Thẩm Phán, xin cho chúng con được vững lòng nghênh đón Người. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời. Amen.',
  },
  PENTECOST_VIGIL_EVENING_1: {
    titleVi: 'Kinh Chiều I · Vọng Lễ Chúa Thánh Thần Hiện Xuống',
    magnificatAntiphon:
      'Ngày cuối cùng, là ngày long trọng nhất của tuần lễ, Đức Giê-su đứng lên và lớn tiếng nói rằng: "Ai khát, hãy đến với tôi, hãy đến mà uống! Từ lòng kẻ tin vào tôi, sẽ tuôn chảy những dòng nước hằng sống." Ha-lê-lui-a.',
    readingCitation: 'Rm 8, 9.11',
    readingText:
      'Thần Khí của Thiên Chúa ngự trong anh em. Nhưng ai không có Thần Khí của Đức Ki-tô, thì không thuộc về Đức Ki-tô. Lại nữa, nếu Thần Khí ngự trong anh em, Thần Khí của Đấng đã làm cho Đức Giê-su sống lại từ cõi chết, thì Đấng đã làm cho Đức Giê-su sống lại từ cõi chết, cũng sẽ dùng Thần Khí của Người đang ngự trong anh em, mà làm cho thân xác phải chết của anh em được sự sống mới.',
    collect:
      'Lạy Thiên Chúa toàn năng, xin cho ánh sáng vinh quang Chúa chiếu tỏa trên chúng con, và xin ban cho những ai đã được tái sinh nhờ ân sủng Chúa, được tràn đầy sức mạnh Thánh Thần của Đức Ki-tô, Đấng là ánh sáng phát xuất từ ánh sáng. Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời. Amen.',
  },
  SECOND_SUNDAY_AFTER_CHRISTMAS: {
    titleVi: 'Chúa Nhật II sau Lễ Giáng Sinh (CN.2GS)',
    benedictusAntiphon:
      'Ngôi Lời đã trở nên người phàm và cư ngụ giữa chúng ta. Chúng ta đã được nhìn thấy vinh quang của Người, vinh quang mà Chúa Cha ban cho Người, là Con Một đầy tràn ân sủng và sự thật. Ha-lê-lui-a.',
    magnificatAntiphon:
      'Vua Thiên Quốc đã giáng trần làm con một người trinh nữ, hầu đem kẻ phàm nhân tội lỗi vào Nước Trời. Ha-lê-lui-a.',
    collect:
      'Lạy Thiên Chúa toàn năng hằng hữu, Chúa là ánh sáng dẫn đường cho những tâm hồn tin tưởng. Xin làm cho vinh quang Chúa tràn ngập khắp địa cầu, và xin tỏ mình ra cho mọi dân nước trong ánh sáng huy hoàng của Con Một Chúa. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời. Amen.',
  },
  MARY_MOTHER_OF_THE_CHURCH: {
    titleVi: 'Đức Trinh Nữ Maria, Mẹ Hội Thánh',
    benedictusAntiphon:
      'Đứng gần thập giá Đức Giê-su, có thân mẫu Người; Đức Giê-su thưa với thân mẫu rằng: "Thưa Bà, đây là con của Bà." Rồi Người nói với người môn đệ: "Đây là mẹ của anh."',
    magnificatAntiphon:
      'Các Tông Đồ đều đồng tâm nhất trí, chuyên cần cầu nguyện cùng với mấy người phụ nữ, với bà Ma-ri-a thân mẫu Đức Giê-su, và với anh em của Người.',
    collect:
      'Lạy Cha là Thiên Chúa từ bi nhân hậu, Con Một Cha đang khi chịu treo trên thập giá đã trối Đức Ma-ri-a thân mẫu Người làm Mẹ của chúng con. Xin cho Hội Thánh nhờ lời Mẹ yêu thương chuyển cầu, ngày càng sinh nhiều hoa trái thiêng liêng, vui mừng thấy đoàn con cái thánh thiện hơn, và quy tụ mọi gia đình các dân tộc về trong lòng Hội Thánh. Chúng con cầu xin nhờ Đức Giê-su Ki-tô Con Chúa, là Thiên Chúa và là Chúa chúng con, Người hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời. Amen.',
  },
} as const;

/**
 * Resolves the YearCycleAntiphonKey for a given liturgical day context (if it uses a 3-year A/B/C antiphon cycle).
 */
export function resolveYearCycleAntiphonKey(params: {
  season: LiturgicalSeasonCode | string;
  seasonWeek: number;
  dayOfWeek: number;
  displayedSlug: string;
}): YearCycleAntiphonKey | null {
  const { season, seasonWeek, dayOfWeek, displayedSlug } = params;

  if (displayedSlug === 'holy-family') return 'HOLY_FAMILY';
  if (displayedSlug === 'baptism-of-the-lord') return 'BAPTISM_OF_LORD';
  if (displayedSlug === 'palm-sunday') return 'PALM_SUNDAY';
  if (displayedSlug === 'ascension-of-the-lord') return 'ASCENSION';

  // Only Sundays use the 3-year cycle antiphons for Advent, Lent, and Easter weeks
  if (dayOfWeek !== 0) return null;

  if (season === 'ADVENT' && seasonWeek >= 1 && seasonWeek <= 4) {
    return `ADVENT_${seasonWeek}` as YearCycleAntiphonKey;
  }

  if (season === 'LENT') {
    if (seasonWeek >= 1 && seasonWeek <= 5) {
      return `LENT_${seasonWeek}` as YearCycleAntiphonKey;
    }
    if (seasonWeek === 6) {
      return 'PALM_SUNDAY';
    }
  }

  if (season === 'EASTER') {
    if (seasonWeek >= 2 && seasonWeek <= 7) {
      return `EASTER_${seasonWeek}` as YearCycleAntiphonKey;
    }
  }

  return null;
}

/**
 * Returns the exact official HĐGMVN Gospel Canticle Antiphon for the given celebration/Sunday,
 * liturgical year cycle (`A` | `B` | `C`), and liturgical hour (`EVENING_PRAYER_1` | `MORNING_PRAYER` | `EVENING_PRAYER_2`).
 */
export function getYearCycleGospelAntiphon(params: {
  key: YearCycleAntiphonKey;
  sundayCycle: LiturgicalYearCycle;
  activeHour: LiturgicalHourType;
}): string | null {
  const { key, sundayCycle, activeHour } = params;
  if (
    activeHour !== 'EVENING_PRAYER_1' &&
    activeHour !== 'MORNING_PRAYER' &&
    activeHour !== 'EVENING_PRAYER_2'
  ) {
    return null;
  }
  return LITURGICAL_YEAR_ABC_ANTIPHONS[key]?.[activeHour]?.[sundayCycle] ?? null;
}
