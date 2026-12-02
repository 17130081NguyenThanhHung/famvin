import type { VincentianPrayerItem } from '../types/heritage';

export const VINCENTIAN_BOOKLET_PDF_PATH =
  '/assets/aistudio/KINH_HANG_NGAY_Revised_v5_ee64f3ea.pdf';

/**
 * Verbatim daily prayers, maxims, devotions, and chant index extracted from
 * "KINH HANG NGAY Revised v5.pdf" (Congregation of the Mission / Vincentian Family).
 */
export const VINCENTIAN_BOOKLET_PRAYERS: VincentianPrayerItem[] = [
  {
    id: 'prayer-booklet-daily-offering',
    slug: 'kinh-dang-ngay-vinh-son',
    category: 'DAILY_PRAYER',
    branchCode: 'CM',
    translations: {
      vi: {
        title: 'Kinh Dâng Ngày',
        rubricInstruction: 'Sổ tay Kinh Hằng Ngày Gia đình Vinh Sơn (tr. 3).',
        blocks: [
          {
            type: 'paragraph',
            text: 'Lạy Chúa là Thiên Chúa Toàn Năng, Chúa đã cho chúng con sống đến sáng hôm nay, họp nhau trước nhan Chúa, trong Thánh Danh Chúa và hiệp cùng tất cả anh chị em chúng con, chúng con dâng lên Chúa ngày hôm nay, cùng mọi việc làm, mọi chiến đấu, đau khổ và vui mừng của chúng con và của toàn thể gia đình nhân loại. Xin cho kinh nguyện, tư tưởng, lời nói và việc làm của chúng con, nhờ ơn Chúa giúp, được sạch mọi tội lỗi và đẹp lòng Chúa. Xin Chúa khấn ban những ơn ích bởi những việc lành chúng con sẽ làm trong ngày hôm nay, để chỉ cho Hội Thánh, cho Tu Hội, cho gia đình chúng con, và cho tất cả những người chúng con muốn cầu nguyện. Chớ gì trọn đời sống chúng con, nhất là ngày hôm nay, nhờ Đức Giêsu Kitô Chúa chúng con, và Mẹ Thánh Người, được sáng Danh Chúa và cộng tác vào phần rỗi thế gian. Amen.',
          },
        ],
      },
      en: {
        title: 'Daily Offering',
        rubricInstruction: 'Vincentian Daily Prayers Booklet (p. 12).',
        blocks: [
          {
            type: 'paragraph',
            text: 'Eternal Father, I offer you everything I do this day. I offer you my prayers, thoughts, words, joys and sufferings / in union with the Eucharistic sacrifice of your Son Jesus Christ. May the Holy Spirit who guided and empowered Jesus be my guide and strength / so that I can be a witness to your love. I pray that all those who are baptized may mature in their faith / and manifest it through clear, coherent and courageous choices in life. I also pray that the evangelization of the poor of our Congregation of the Mission / may everywhere increase the spirit of missionary animation and cooperation. Amen',
          },
        ],
      },
    },
  },
  {
    id: 'prayer-booklet-st-vincent',
    slug: 'kinh-thanh-vinh-son',
    category: 'DAILY_PRAYER',
    branchCode: 'VINCENTIAN_FAMILY',
    translations: {
      vi: {
        title: 'Kinh Thánh Vinh Sơn',
        rubricInstruction: 'Sổ tay Kinh Hằng Ngày Gia đình Vinh Sơn (tr. 3).',
        blocks: [
          {
            type: 'paragraph',
            text: 'Lạy Chúa, để người nghèo được cứu độ và để hàng giáo sĩ được đào tạo tốt đẹp, Chúa đã đổ muôn ơn tông đồ xuống trên tôi tớ Chúa là Thánh Vinh Sơn Phaolô; chúng con là những người đang muốn học hỏi cuộc sống của thánh nhân. Vậy xin Chúa hằng ban cho chúng con được cháy lửa tình yêu của người, để chúng con biết yêu những gì người đã yêu mến và thực hành những gì người đã truyền dạy. Chúa là Đấng hằng sống và hiển trị muôn đời. Amen.',
          },
        ],
      },
      en: {
        title: 'St. Vincent De Paul Society Prayer',
        rubricInstruction: 'Vincentian Daily Prayers Booklet (p. 12).',
        blocks: [
          {
            type: 'paragraph',
            text: 'Lord Jesus,/ You who willed to become poor,/ give us eyes and a heart directed toward the poor;/ help us to recognize you in them,/ in their thirst, their hunger,/ their loneliness,/ and their misfortune./ Enkindle within our Vincentian Family: Unity,/ Simplicity,/ Humility,/ and the Fire of Love/ that burned in St. Vincent de Paul./ Strengthen us,/ so that,/ faithful to the practice of these virtues,/ we may contemplate you/ and serve you in the person of the poor,/ and may one day be united with you and them in your Kingdom. Amen',
          },
        ],
      },
    },
  },
  {
    id: 'prayer-booklet-after-meditation',
    slug: 'kinh-ket-thuc-nguyen-ngam',
    category: 'DAILY_PRAYER',
    branchCode: 'CM',
    translations: {
      vi: {
        title: 'Kinh Kết Thúc Nguyện Ngẫm',
        rubricInstruction: 'Đọc sau giờ nguyện gẫm buổi sáng (Sổ tay Kinh Hằng Ngày, tr. 3).',
        blocks: [
          {
            type: 'paragraph',
            text: 'Lạy Chúa, con xin chúc tụng Chúa đã đến hiện diện và ban ơn cho con trong giờ nguyện gẫm này. Nếu con đã không hưởng dùng ơn ấy cho đúng mức, thì xin Chúa tha thứ cho con. Xin Chúa củng cố những điều con vừa dốc lòng và ban sức mạnh giúp con thực thi trong đời sống, để chứng tỏ con yêu mến Chúa hơn, và phụng sự Chúa đắc lực hơn, qua những người anh em khốn khổ của chúng con. Amen.',
          },
        ],
      },
      en: {
        title: 'Prayer After Morning Meditation',
        rubricInstruction: 'Vincentian Daily Prayers Booklet (p. 12).',
        blocks: [
          {
            type: 'paragraph',
            text: 'I adore you, O my God, and love with all my heart. I thank you for having created me, called me into the Congregation of the Mission, and preserved me during the night past. I offer you all my actions of this day; grant that they may be done according to your holy will and for your greater glory. Keep me from sin and from every evil. May your grace be always with me and with all those who are dear to me. Amen',
          },
        ],
      },
    },
  },
  {
    id: 'prayer-booklet-vocations-cm',
    slug: 'kinh-cau-cho-on-thien-trieu',
    category: 'DAILY_PRAYER',
    branchCode: 'CM',
    translations: {
      vi: {
        title: 'Kinh Cầu Cho Ơn Thiên Triệu',
        rubricInstruction: 'Kinh cầu cho ơn thiên triệu Tu Hội Truyền Giáo (Sổ tay Kinh Hằng Ngày, tr. 3–4).',
        blocks: [
          {
            type: 'paragraph',
            text: 'Lạy Chúa là Đấng Israel trông đợi, là Đấng cứu dân trong thời nguy khốn, xin từ trời cao ghé mắt nhân từ nhìn xuống, đến thăm vườn nho này, lấy nước đổ tràn mương cho đâm trồi nảy lộc, xin cho trở nên muôn phần tốt tươi. Mảnh vườn chính bàn tay phải Chúa đã vun trồng, mùa màng thật bát ngát mà thợ gặt thì ít. Vậy chúng con nài xin Chúa là chủ mùa màng hãy sai thợ gặt đến; xin làm cho dân Chúa trở nên đông số, làm cho mọi người vui thỏa, để xây tường lũy Giêrusalem. Nhà đây là nhà của Chúa, chúng con nài xin Chúa, đừng để viên đá nào, không phải do bàn tay rất thánh đặt để, còn những kẻ Chúa đã gọi, thì xin gìn giữ họ, làm cho họ nên thánh trong sự thật. Amen.',
          },
        ],
      },
      en: {
        title: 'Prayer For Vocations Of The Congregation Of The Mission',
        rubricInstruction: 'Vincentian Daily Prayers Booklet (p. 13).',
        blocks: [
          {
            type: 'paragraph',
            text: 'O Hope of Israel, its savior in time of trouble, look down with kindness from Heaven. Take a close look at your vineyard, and provide whatever is necessary for it. Swell its streams, increase its fruit, and bring to maturity/ the vineyard which your right hand has planted. Indeed, the harvest is great/ but the laborers are few. We ask you, therefore, Lord of the Harvest: send laborers into your harvest. Multiply your people and increase their joy/ so that the walls of Jerusalem/ may be built up. This is your house, O Lord God, this is your house. Let there not be in it, I beg you, even one stone which your most holy hand/ has not placed there. Preserve in your name those whom you have called/ and make them truly holy. Amen.',
          },
        ],
      },
    },
  },
  {
    id: 'prayer-booklet-st-joseph',
    slug: 'kinh-thanh-giuse-vinh-son',
    category: 'DAILY_PRAYER',
    branchCode: 'CM',
    translations: {
      vi: {
        title: 'Kinh Thánh Giuse',
        rubricInstruction: 'Kèm lời cầu xin các Thánh và Chân phước Gia đình Vinh Sơn (Sổ tay Kinh Hằng Ngày, tr. 4–5).',
        blocks: [
          {
            type: 'paragraph',
            text: 'Lạy Thánh Giuse, xưa nay không ai kêu cầu Cha mà vô hiệu, Cha có thần thế trước mặt Đức Chúa Trời, đến nỗi người ta có thể nói rằng: “Trên trời, Thánh Giuse truyền lệnh hơn là van xin.” Lạy Cha hiền, xin cầu bầu cùng Chúa Giêsu cho chúng con. Khi ở thế gian này, Cha đã từng là Cha Nuôi và là vị bảo hộ trung thành của Chúa Con chí thánh, nay xin Cha bảo chữa cho chúng con bên tòa Chúa. Chúng con trao phó cho Cha vụ khó khăn này (chúng con trao phó cho Cha công cuộc xây dựng Tỉnh Dòng của chúng con). Xin Cha giải gỡ giúp chúng con, để thêm một vinh quang mới vào bao nhiêu vinh quang sẵn có của Cha.',
          },
          {
            type: 'paragraph',
            text: 'Lạy Thánh Giuse nhân từ, chúng con tin tưởng - vâng, chúng con tin tưởng, Cha có thể chấp nhận lời nguyện của chúng con, và giải thoát chúng con khỏi những khổ cực u sầu mà chúng con đang gặp phải. Hơn nữa, chúng con vững lòng trông cậy, Cha không bỏ qua điều gì giúp ích cho những người sầu khổ kêu cầu Cha, chúng con sấp mình dưới chân Cha, tha thiết nài xin Cha đoái thương đến những than van khóc lóc của chúng con. Xin Cha lấy tình thương như áo choàng che phủ chúng con, và chúc lành cho chúng con. Amen.',
          },
          {
            type: 'rubric',
            text: 'Các lời cầu tắt tiếp theo (tr. 4–5):',
          },
          {
            type: 'response',
            leader: 'Lạy Mẹ Maria Vô Nhiễm Nguyên tội',
            people: '- Xin cầu cho chúng con hằng chạy đến kêu xin Mẹ',
          },
          {
            type: 'response',
            leader: 'Lạy Thánh Giuse',
            people: '- Cầu cho chúng con',
          },
          {
            type: 'response',
            leader: 'Lạy Thánh Vinh Sơn',
            people: '- Cầu cho chúng con',
          },
          {
            type: 'response',
            leader: 'Lạy các Thánh Tử Đạo Việt Nam',
            people: '- Cầu cho chúng con',
          },
          {
            type: 'response',
            leader: 'Lạy các Thánh và các Chân phước trong gia đình Vinh Sơn',
            people: '- Cầu cho chúng con',
          },
          {
            type: 'response',
            leader: 'Lạy Chân phước Durando',
            people: '- Cầu cho chúng con',
          },
        ],
      },
      en: {
        title: 'Prayer To Saint Joseph For A Difficult Problem',
        rubricInstruction: 'Vincentian Daily Prayers Booklet (p. 13).',
        blocks: [
          {
            type: 'paragraph',
            text: 'O Glorious Saint Joseph, thou who hast power to render possible even things which are considered impossible, come to our aid in our present trouble and distress. Take this important and difficult affair under thy particular protection, that it may end happily.',
          },
          {
            type: 'paragraph',
            text: 'O dear Saint Joseph, all our confidence is in thee. Let it not be said that we would invoke thee in vain; and since thou art so powerful with Jesus and Mary, show that thy goodness equals thy power. Amen',
          },
        ],
      },
    },
  },
  {
    id: 'prayer-booklet-evening-thanksgiving',
    slug: 'act-of-thanksgiving-evening',
    category: 'DAILY_PRAYER',
    branchCode: 'CM',
    translations: {
      vi: {
        title: 'Act Of Thanksgiving (Evening) — Kinh Tạ Ơn Buổi Tối',
        rubricInstruction: 'Nguyên văn tiếng Anh trong Sổ tay Kinh Hằng Ngày Gia đình Vinh Sơn (tr. 12).',
        blocks: [
          {
            type: 'paragraph',
            text: 'I adore you, my God, and thank you for having created me, for having made me a Christian and preserved me this day. I love you with all my heart and I am sorry for having sinned against you, because you are infinite Love and infinite Goodness. Protect me during my rest and may your love be always with me. Amen',
          },
        ],
      },
      en: {
        title: 'Act Of Thanksgiving (Evening)',
        rubricInstruction: 'Vincentian Daily Prayers Booklet (p. 12).',
        blocks: [
          {
            type: 'paragraph',
            text: 'I adore you, my God, and thank you for having created me, for having made me a Christian and preserved me this day. I love you with all my heart and I am sorry for having sinned against you, because you are infinite Love and infinite Goodness. Protect me during my rest and may your love be always with me. Amen',
          },
        ],
      },
    },
  },
  {
    id: 'prayer-booklet-angelus',
    slug: 'kinh-truyen-tin-angelus',
    category: 'DAILY_PRAYER',
    branchCode: 'VINCENTIAN_FAMILY',
    translations: {
      vi: {
        title: 'Kinh Truyền Tin',
        rubricInstruction: 'Sổ tay Kinh Hằng Ngày Gia đình Vinh Sơn (tr. 6).',
        blocks: [
          {
            type: 'response',
            leader: 'X: Đức Chúa Trời sai Thánh Thiên Thần truyền tin cho Rất Thánh Đức Bà Maria,',
            people: 'Đ: Và Rất Thánh Đức Bà chịu thai bởi phép Đức Chúa Thánh Thần.',
          },
          {
            type: 'rubric',
            text: 'Kính mừng Maria ... Thánh Maria ...',
          },
          {
            type: 'response',
            leader: 'X: Này tôi là tôi tá Đức Chúa Trời,',
            people: 'Đ: Tôi xin vâng như lời Thánh Thiên Thần truyền.',
          },
          {
            type: 'rubric',
            text: 'Kính mừng Maria ... Thánh Maria ...',
          },
          {
            type: 'response',
            leader: 'X: Chốc ấy Ngôi Thứ Hai xuống thế làm người,',
            people: 'Đ: Và ở cùng chúng con.',
          },
          {
            type: 'rubric',
            text: 'Kính mừng Maria ... Thánh Maria ...',
          },
          {
            type: 'response',
            leader: 'X: Lạy Rất Thánh Đức Mẹ Chúa Trời xin cầu cho chúng con,',
            people: 'Đ: Đáng chịu lấy những sự Chúa Kitô đã hứa.',
          },
          {
            type: 'rubric',
            text: 'Lời nguyện:',
          },
          {
            type: 'paragraph',
            text: 'Lạy Chúa, chúng con xin Chúa ban ơn xuống trong linh hồn chúng con, là kẻ đã nhờ lời Thánh Thiên Thần truyền, mà biết thật Chúa Kitô là Con Chúa đã xuống thế làm người, thì xin vì công ơn Con Chúa chịu nạn chịu chết trên cây Thánh giá, cho chúng con ngày sau khi sống lại, được đến nơi vinh hiển, cũng vì công nghiệp Chúa Kitô là Chúa chúng con. Amen.',
          },
        ],
      },
      en: {
        title: 'The Angelus',
        rubricInstruction: 'Vincentian Daily Prayers Booklet (pp. 13–14).',
        blocks: [
          {
            type: 'response',
            leader: 'V. The Angel of the Lord declared unto Mary.',
            people: 'R. And she conceived by the Holy Spirit.',
          },
          {
            type: 'paragraph',
            text: 'Hail Mary, full of grace, the Lord is with you. Blessed are you among women and blessed is the fruit of your womb, Jesus.',
          },
          {
            type: 'paragraph',
            text: 'Holy Mary, Mother of God, pray for us sinners, now and at the hour of our death. Amen.',
          },
          {
            type: 'response',
            leader: 'V. Behold the handmaid of the Lord.',
            people: 'R. Be it done unto me according to your word.',
          },
          {
            type: 'rubric',
            text: 'Hail Mary…',
          },
          {
            type: 'response',
            leader: 'V. And the Word was made Flesh.',
            people: 'R. And dwelt among us.',
          },
          {
            type: 'rubric',
            text: 'Hail Mary…',
          },
          {
            type: 'response',
            leader: 'V. Pray for us, O Holy Mother of God.',
            people: 'R. That we may be made worthy of the promises of Christ.',
          },
          {
            type: 'rubric',
            text: 'Let us pray:',
          },
          {
            type: 'paragraph',
            text: 'Pour forth, we beseech you, O Lord, your grace into our hearts; that, we to whom the Incarnation of Christ, your Son, was made known by the message of an Angel, may by His Passion and Cross, be brought to the glory of His Resurrection. Through the same Christ our Lord. Amen.',
          },
        ],
      },
    },
  },
  {
    id: 'prayer-booklet-regina-caeli',
    slug: 'kinh-lay-nu-vuong-thien-dang',
    category: 'DAILY_PRAYER',
    branchCode: 'VINCENTIAN_FAMILY',
    translations: {
      vi: {
        title: 'Kinh Lạy Nữ Vương Thiên Đàng (kèm Ave Maris Stella)',
        rubricInstruction: 'Đọc trong Mùa Phục Sinh thay Kinh Truyền Tin (Sổ tay Kinh Hằng Ngày, tr. 6–7).',
        blocks: [
          {
            type: 'response',
            leader: 'X: Lạy Nữ Vương Thiên Đàng hãy vui mừng. Alleluia.',
            people: 'Đ: Vì Đấng Mẹ đã đáng cưu mang trong lòng. Alleluia.',
          },
          {
            type: 'response',
            leader: 'X: Người đã sống lại thật như lời đã phán hứa. Alleluia.',
            people: 'Đ: Xin cầu cùng Chúa cho chúng con. Alleluia.',
          },
          {
            type: 'response',
            leader: 'X: Lạy Đức Nữ Đồng Trinh Maria, hãy hỉ hoan khoái lạc. Alleluia.',
            people: 'Đ: Vì Chúa đã sống lại thật. Alleluia.',
          },
          {
            type: 'rubric',
            text: 'Lời nguyện:',
          },
          {
            type: 'paragraph',
            text: 'Lạy Chúa là Đấng đã làm cho thiên hạ được vui mừng quá bội, bởi Đức Chúa Giêsu Kitô là Con Chúa, cùng là Chúa chúng con đã sống lại; xin vì Đức Nữ Đồng Trinh Maria là Thánh Mẫu Người nguyện cầu, cho chúng con được hưởng phúc vui vẻ hằng sống đời đời. Vì công nghiệp Chúa Kitô là Chúa chúng con. Amen.',
          },
          {
            type: 'rubric',
            text: 'AVE MARIS STELLA',
          },
          {
            type: 'verse',
            text: 'Ave Maris Stella,\nDei Mater alma,\nAtque semper Virgo,\nFelix caeli porta.\nAve, Ave, Ave Maria\nAve, Ave, Ave Maria',
          },
        ],
      },
      en: {
        title: 'Queen Of Heaven',
        rubricInstruction: 'Prayed during Eastertide instead of The Angelus (Vincentian Daily Prayers Booklet, p. 14).',
        blocks: [
          {
            type: 'response',
            leader: 'V. Queen of Heaven, rejoice, alleluia.',
            people: 'R. The Son whom you merited to bear, alleluia,',
          },
          {
            type: 'response',
            leader: 'V. Has risen as He said, alleluia.',
            people: 'R. Pray for us to God, alleluia.',
          },
          {
            type: 'response',
            leader: 'V. Rejoice and be glad, O Virgin Mary, alleluia.',
            people: 'R. For the Lord is truly risen, alleluia.',
          },
          {
            type: 'rubric',
            text: 'Let us pray:',
          },
          {
            type: 'paragraph',
            text: 'O God, who gave joy to the world through the resurrection of your Son, our Lord Jesus Christ, grant we beseech you, that through the intercession of the Virgin Mary, his Mother, we may obtain the joys of everlasting life. Through the same Christ our Lord. Amen.',
          },
        ],
      },
    },
  },
  {
    id: 'prayer-booklet-st-vincent-maxims',
    slug: 'nhung-loi-nhan-nhu-cua-thanh-to-phu-vinh-son',
    category: 'COMMUNITY_RITE',
    branchCode: 'VINCENTIAN_FAMILY',
    translations: {
      vi: {
        title: 'Những Lời Nhắn Nhủ Của Thánh Tổ Phụ Vinh Sơn',
        rubricInstruction: '15 câu châm ngôn trích từ Tuyển tập Coste (SV) & Hiến Pháp (HP 1) — Sổ tay Kinh Hằng Ngày (tr. 1–2).',
        blocks: [
          {
            type: 'paragraph',
            text: '1. “Tình yêu sáng tạo đến vô tận” (SV XI, 145-146)',
          },
          {
            type: 'paragraph',
            text: '2. “Gia nghiệp của chúng ta là người nghèo” (SV XII, 4)',
          },
          {
            type: 'paragraph',
            text: '3. “Luật Bác ái trội vượt hơn mọi luật” (SV VI, 47)',
          },
          {
            type: 'paragraph',
            text: '4. “Phục vụ người nghèo phải được ưu tiên hơn mọi thứ” (SV IX, 215)',
          },
          {
            type: 'paragraph',
            text: '5. “Này anh em, chúng ta hãy ra đi, và hãy dùng một tình yêu mới để phục vụ người nghèo” (SV XI, 393)',
          },
          {
            type: 'paragraph',
            text: '6. “Thật nguy hiểm nếu sống trong tình trạng ở không, ở bình diện thể lý, cũng như ở bình diện tinh thần” (SV XI, 33)',
          },
          {
            type: 'paragraph',
            text: '7. “Đối với Thiên Chúa cũng như đối với tha nhân, cần phải đối xử cách đơn sơ” (SV XII, 302)',
          },
          {
            type: 'paragraph',
            text: '8. “Người thừa sai cần nâng đỡ kẻ khác qua biểu hiện bên ngoài” (SV XL, 305)',
          },
          {
            type: 'paragraph',
            text: '9. “Lòng nhiệt thành là sức mạnh của nhà truyền giáo, nó nhắm mục đích mở mang Nước Chúa” (SV XII, 307)',
          },
          {
            type: 'paragraph',
            text: '10. “Hãy cho tôi một con người cầu nguyện, người đó có thể làm được tất cả” (SV XI, 83)',
          },
          {
            type: 'paragraph',
            text: '11. “Thiên Chúa yêu thương những người nghèo, vì thế Người cũng yêu thương những ai yêu thương những người nghèo” (SV XI, 392)',
          },
          {
            type: 'paragraph',
            text: '12. “Tôi có xứng đáng dùng thức ăn mà tôi sắp dùng hay không” (SV XI, 201)',
          },
          {
            type: 'paragraph',
            text: '13. “Khi xảy ra phải làm một việc tốt lành nào đó, thì hãy nói với con Thiên Chúa: ‘lạy Chúa, nếu Chúa ở địa vị của con, thì trong trường hợp này, Chúa sẽ hành động như thế nào?’” (SV XI, 348)',
          },
          {
            type: 'paragraph',
            text: '14. “Mục đích của Tu Hội Truyền Giáo là bước theo Đức Kitô, Đấng rao giảng Tin Mừng cho người nghèo khó” (HP 1)',
          },
          {
            type: 'paragraph',
            text: '15. “Phải có đời sống nội tâm, phải cố gắng đạt tới đó bằng được, nếu chúng ta không có đời sống nội tâm, chúng ta chẳng có gì cả” (SV XII, 131)',
          },
        ],
      },
      en: {
        title: 'Maxims of Our Holy Founder Saint Vincent de Paul (Vietnamese Original)',
        rubricInstruction: '15 sayings of St. Vincent de Paul from the Vincentian Daily Prayers Booklet (pp. 1–2).',
        blocks: [
          {
            type: 'paragraph',
            text: '1. “Tình yêu sáng tạo đến vô tận” (SV XI, 145-146)',
          },
          {
            type: 'paragraph',
            text: '2. “Gia nghiệp của chúng ta là người nghèo” (SV XII, 4)',
          },
          {
            type: 'paragraph',
            text: '3. “Luật Bác ái trội vượt hơn mọi luật” (SV VI, 47)',
          },
          {
            type: 'paragraph',
            text: '4. “Phục vụ người nghèo phải được ưu tiên hơn mọi thứ” (SV IX, 215)',
          },
          {
            type: 'paragraph',
            text: '5. “Này anh em, chúng ta hãy ra đi, và hãy dùng một tình yêu mới để phục vụ người nghèo” (SV XI, 393)',
          },
          {
            type: 'paragraph',
            text: '6. “Thật nguy hiểm nếu sống trong tình trạng ở không, ở bình diện thể lý, cũng như ở bình diện tinh thần” (SV XI, 33)',
          },
          {
            type: 'paragraph',
            text: '7. “Đối với Thiên Chúa cũng như đối với tha nhân, cần phải đối xử cách đơn sơ” (SV XII, 302)',
          },
          {
            type: 'paragraph',
            text: '8. “Người thừa sai cần nâng đỡ kẻ khác qua biểu hiện bên ngoài” (SV XL, 305)',
          },
          {
            type: 'paragraph',
            text: '9. “Lòng nhiệt thành là sức mạnh của nhà truyền giáo, nó nhắm mục đích mở mang Nước Chúa” (SV XII, 307)',
          },
          {
            type: 'paragraph',
            text: '10. “Hãy cho tôi một con người cầu nguyện, người đó có thể làm được tất cả” (SV XI, 83)',
          },
          {
            type: 'paragraph',
            text: '11. “Thiên Chúa yêu thương những người nghèo, vì thế Người cũng yêu thương những ai yêu thương những người nghèo” (SV XI, 392)',
          },
          {
            type: 'paragraph',
            text: '12. “Tôi có xứng đáng dùng thức ăn mà tôi sắp dùng hay không” (SV XI, 201)',
          },
          {
            type: 'paragraph',
            text: '13. “Khi xảy ra phải làm một việc tốt lành nào đó, thì hãy nói với con Thiên Chúa: ‘lạy Chúa, nếu Chúa ở địa vị của con, thì trong trường hợp này, Chúa sẽ hành động như thế nào?’” (SV XI, 348)',
          },
          {
            type: 'paragraph',
            text: '14. “Mục đích của Tu Hội Truyền Giáo là bước theo Đức Kitô, Đấng rao giảng Tin Mừng cho người nghèo khó” (HP 1)',
          },
          {
            type: 'paragraph',
            text: '15. “Phải có đời sống nội tâm, phải cố gắng đạt tới đó bằng được, nếu chúng ta không có đời sống nội tâm, chúng ta chẳng có gì cả” (SV XII, 131)',
          },
        ],
      },
    },
  },
  {
    id: 'prayer-booklet-rosary',
    slug: 'lan-chuoi-man-coi',
    category: 'COMMUNITY_RITE',
    branchCode: 'VINCENTIAN_FAMILY',
    translations: {
      vi: {
        title: 'Lần Chuỗi Mân Côi (Năm Sự Vui, Thương, Mừng, Sáng)',
        rubricInstruction: 'Sổ tay Kinh Hằng Ngày Gia đình Vinh Sơn (tr. 7–9).',
        blocks: [
          { type: 'rubric', text: 'NĂM SỰ VUI' },
          {
            type: 'paragraph',
            text: 'Thứ nhất thì ngắm: Thiên thần truyền tin cho Đức Bà chịu thai, - ta hãy xin cho được ở khiêm nhường.',
          },
          {
            type: 'paragraph',
            text: 'Thứ hai thì ngắm: Đức Bà đi viếng Bà Thánh Isave, - ta hãy xin cho được lòng yêu người.',
          },
          {
            type: 'paragraph',
            text: 'Thứ ba thì ngắm: Đức Bà sinh Đức Chúa Giêsu nơi hang đá, - ta hãy xin cho được lòng khó khăn.',
          },
          {
            type: 'paragraph',
            text: 'Thứ tư thì ngắm: Đức Bà dâng Đức Chúa Giêsu trong đền Thánh, - ta hãy xin cho được vâng lời chịu lụy.',
          },
          {
            type: 'paragraph',
            text: 'Thứ năm thì ngắm: Đức Bà tìm được Đức Chúa Giêsu trong Đền Thánh, - ta hãy xin cho được giữ nghĩa cùng Chúa luôn.',
          },
          { type: 'rubric', text: 'NĂM SỰ THƯƠNG' },
          {
            type: 'paragraph',
            text: 'Thứ nhất thì ngắm: Đức Chúa Giêsu lo buồn đổ mồ hôi máu, - ta hãy xin cho được ăn năn tội nên.',
          },
          {
            type: 'paragraph',
            text: 'Thứ hai thì ngắm: Đức Chúa Giêsu chịu đánh đòn, - ta hãy xin cho được hãm mình chịu khó bằng lòng.',
          },
          {
            type: 'paragraph',
            text: 'Thứ ba thì ngắm: Đức Chúa Giêsu chịu đội mão gai, - ta hãy xin cho được chịu mọi sự si nhục bằng lòng.',
          },
          {
            type: 'paragraph',
            text: 'Thứ tư thì ngắm: Đức Chúa Giêsu vác Thánh Giá, - ta hãy xin cho được vác Thánh Giá theo chân Chúa.',
          },
          {
            type: 'paragraph',
            text: 'Thứ năm thì ngắm: Đức Chúa Giêsu chịu chết trên cây Thánh Giá, - ta hãy xin cho được đóng đanh tính xác thịt vào Thánh Giá Chúa.',
          },
          { type: 'rubric', text: 'NĂM SỰ MỪNG' },
          {
            type: 'paragraph',
            text: 'Thứ nhất thì ngắm: Đức Chúa Giêsu sống lại, - ta hãy xin cho được sống lại thật về phần linh hồn.',
          },
          {
            type: 'paragraph',
            text: 'Thứ hai thì ngắm: Đức Chúa Giêsu lên trời, - ta hãy xin cho được ái mộ những sự trên trời.',
          },
          {
            type: 'paragraph',
            text: 'Thứ ba thì ngắm: Đức Chúa Thánh Thần hiện xuống, - ta hãy xin cho được lòng đầy dẫy mọi ơn Đức Chúa Thánh Thần.',
          },
          {
            type: 'paragraph',
            text: 'Thứ tư thì ngắm: Đức Chúa Trời cho Đức Bà lên trời, - ta hãy xin ơn chết lành trong tay Đức Mẹ.',
          },
          {
            type: 'paragraph',
            text: 'Thứ năm thì ngắm: Đức Chúa Trời thưởng Đức Mẹ trên trời, - ta hãy xin Đức Mẹ phù hộ cho ta được thưởng cùng Đức Mẹ trên nước thiên đàng.',
          },
          { type: 'rubric', text: 'NĂM SỰ SÁNG' },
          {
            type: 'paragraph',
            text: 'Thứ nhất thì ngắm: Đức Chúa Giêsu chịu phép Rửa tại sông Giođan, - ta hãy xin cho được sống xứng đáng là con cái Chúa.',
          },
          {
            type: 'paragraph',
            text: 'Thứ hai thì ngắm: Đức Chúa Giêsu dự tiệc cưới Cana, - ta hãy xin cho được vững tin vào quyền năng của Ngài.',
          },
          {
            type: 'paragraph',
            text: 'Thứ ba thì ngắm: Đức Chúa Giêsu rao giảng Nước Trời và kêu gọi sám hối, - ta hãy xin cho được hoán cải và đón nhận Tin Mừng.',
          },
          {
            type: 'paragraph',
            text: 'Thứ tư thì ngắm: Đức Chúa Giêsu biến hình trên núi, - ta hãy xin cho được lắng nghe và thực hành lời Chúa.',
          },
          {
            type: 'paragraph',
            text: 'Thứ năm thì ngắm: Đức Chúa Giêsu lập bí tích Thánh Thể, - ta hãy xin cho được năng kết hiệp cùng Chúa Giêsu Thánh Thể.',
          },
        ],
      },
      en: {
        title: 'The Mysteries Of The Rosary',
        rubricInstruction: 'Vincentian Daily Prayers Booklet (pp. 15–18).',
        blocks: [
          { type: 'rubric', text: 'SIGN OF THE CROSS' },
          {
            type: 'paragraph',
            text: 'In the name of the Father, and of the Son, and of the Holy Spirit. Amen.',
          },
          { type: 'rubric', text: "APOSTLES' CREED" },
          {
            type: 'paragraph',
            text: 'I believe in God, the Father Almighty, Creator of heaven and earth, and in Jesus Christ, His only Son, our Lord, who was conceived by the Holy Spirit, born of the Virgin Mary, suffered under Pontius Pilate, was crucified, died and was buried; he descended into hell; on the third day he rose again from the dead; he ascended into heaven, and is seated at the right hand of God the Father almighty; from there he will come to judge the living and the dead. I believe in the Holy Spirit, the holy Catholic Church, the communion of saints, the forgiveness of sins, the resurrection of the body, and life everlasting. Amen.',
          },
          { type: 'rubric', text: 'OUR FATHER' },
          {
            type: 'paragraph',
            text: 'Our Father, who art in heaven, hallowed be thy Name. Thy kingdom come. Thy will be done on earth as it is in heaven.',
          },
          {
            type: 'paragraph',
            text: 'Give us this day our daily bread and forgive us our trespasses as we forgive those who trespass against us. And lead us not into temptation, but deliver us from evil. Amen.',
          },
          { type: 'rubric', text: 'HAIL MARY' },
          {
            type: 'paragraph',
            text: 'Hail Mary, full of grace, the Lord is with you. Blessed are you among women and blessed is the fruit of your womb, Jesus.',
          },
          {
            type: 'paragraph',
            text: 'Holy Mary, Mother of God, pray for us sinners, now and at the hour of our death. Amen.',
          },
          { type: 'rubric', text: 'GLORY BE' },
          {
            type: 'paragraph',
            text: 'Glory be to the Father, and to the Son, and to the Holy Spirit. As it was in the beginning, is now, and ever shall be world without end. Amen.',
          },
          { type: 'rubric', text: 'THE FATIMA ASPIRATION' },
          {
            type: 'paragraph',
            text: '“O my Jesus, forgive us our sins, save us from the fires of Hell: lead all souls to Heaven especially those who are most in need of your mercy.”',
          },
          { type: 'rubric', text: 'THE JOYFUL MYSTERIES' },
          { type: 'paragraph', text: '1. The Annunciation — Mary learns that she has been chosen to be the mother of Jesus.' },
          { type: 'paragraph', text: '2. The Visitation — Mary visits Elizabeth, who tells her that she will always be remembered.' },
          { type: 'paragraph', text: '3. The Nativity — Jesus is born in a stable in Bethlehem.' },
          { type: 'paragraph', text: '4. The Presentation — Mary and Joseph take the infant Jesus to the Temple to present him to God.' },
          { type: 'paragraph', text: '5. The Finding of Jesus in the Temple — Jesus is found in the Temple discussing his faith with the teachers.' },
          { type: 'rubric', text: 'THE SORROWFUL MYSTERIES' },
          { type: 'paragraph', text: '1. The Agony in the Garden — Jesus prays in the Garden of Gethsemane on the night before he dies.' },
          { type: 'paragraph', text: '2. The Scourging at the Pillar — Jesus is lashed with whips.' },
          { type: 'paragraph', text: '3. The Crowning with Thorns — Jesus is mocked and crowned with thorns.' },
          { type: 'paragraph', text: '4. The Carrying of the Cross — Jesus carries the cross that will be used to crucify him.' },
          { type: 'paragraph', text: '5. The Crucifixion — Jesus is nailed to the cross and dies.' },
          { type: 'rubric', text: 'THE GLORIOUS MYSTERIES' },
          { type: 'paragraph', text: '1. The Resurrection — God the Father raises Jesus from the dead.' },
          { type: 'paragraph', text: '2. The Ascension — Jesus returns to his Father in heaven.' },
          { type: 'paragraph', text: '3. The Coming of the Holy Spirit — The Holy Spirit comes to bring new life to the disciples.' },
          { type: 'paragraph', text: '4. The Assumption of Mary — At the end of her life on earth, Mary is taken body and soul into heaven.' },
          { type: 'paragraph', text: '5. The Coronation of Mary — Mary is crowned as Queen of Heaven and Earth.' },
          { type: 'rubric', text: 'THE LUMINOUS MYSTERIES' },
          { type: 'paragraph', text: '1. The Baptism of Jesus in the River Jordan — God proclaims that Jesus is his beloved Son.' },
          { type: 'paragraph', text: '2. The Wedding Feast at Cana — At Mary’s request, Jesus performs his first miracle.' },
          { type: 'paragraph', text: '3. The Proclamation of the Kingdom of God — Jesus calls all to conversion and service to the Kingdom.' },
          { type: 'paragraph', text: '4. The Transfiguration of Jesus — Jesus is revealed in glory to Peter, James, and John.' },
          { type: 'paragraph', text: '5. The Institution of the Eucharist — Jesus offers his Body and Blood at the Last Supper.' },
          { type: 'rubric', text: 'HAIL HOLY QUEEN' },
          {
            type: 'paragraph',
            text: 'Hail, holy Queen, Mother of Mercy; our life, our sweetness, and our hope. To you do we cry, poor banished children of Eve; to you do we send up our sighs, mourning and weeping in this valley of tears. Turn, then, most gracious advocate, your eyes of mercy towards us; and after this our exile, show unto us the blessed fruit of your womb, Jesus. O clement, O loving, O sweet Virgin Mary.',
          },
        ],
      },
    },
  },
  {
    id: 'prayer-booklet-divine-mercy',
    slug: 'lan-chuoi-long-thuong-xot-chua',
    category: 'COMMUNITY_RITE',
    branchCode: 'VINCENTIAN_FAMILY',
    translations: {
      vi: {
        title: 'Lần Chuỗi Lòng Thương Xót Chúa',
        rubricInstruction: 'Kèm Kinh Cầu Xin Lòng Thương Xót Chúa (1) & (2) — Sổ tay Kinh Hằng Ngày (tr. 10–11).',
        blocks: [
          { type: 'rubric', text: 'Mở đầu' },
          { type: 'paragraph', text: 'Kinh Lạy Cha' },
          { type: 'paragraph', text: 'Kinh Kính Mừng' },
          { type: 'paragraph', text: 'Kinh Tin Kính' },
          {
            type: 'rubric',
            text: 'Bài hát Ngợi ca lòng thương xót: (có thể hát sau mỗi 10 kinh)',
          },
          {
            type: 'verse',
            text: 'Ngợi ca lòng thương xót Chúa đã ban tặng con, hỡi trái tim từ nhân, con tín thác nơi Ngài. Chiều đồi núi Canve năm nào Ngài chết treo thân thập tự, Ngài đã hiến dâng máu đào để cứu chuộc con. Và dòng suối yêu thương chan hòa từ trái tim Cha tuôn tràn tẩy xóa bao lỗi tội, tái sinh đời con.',
          },
          { type: 'rubric', text: 'Đọc trước mỗi chục kinh' },
          {
            type: 'paragraph',
            text: 'Lạy Cha Hằng Hữu, con xin dâng lên Cha Mình và Máu, Linh Hồn và Thần Tính của Con rất yêu dấu Cha là Đức Giêsu Kitô, Chúa chúng con. Để đền vì tội lỗi chúng con và toàn thế giới.',
          },
          { type: 'rubric', text: 'Đọc 10 lần' },
          {
            type: 'response',
            leader: 'X. Vì cuộc Khổ nạn đau thương của Chúa Giêsu Kitô.',
            people: 'Đ. Xin Cha thương xót chúng con và toàn thế giới.',
          },
          { type: 'rubric', text: 'Hết 50 kinh, đọc 3 lần:' },
          {
            type: 'antiphon',
            label: 'Đọc 3 lần',
            text: 'Lạy Đấng Chí Thánh, Là Thiên Chúa Toàn Năng Hằng Hữu. Xin Cha thương xót chúng con và toàn thế giới.',
          },
          { type: 'rubric', text: 'Sau đó đọc 3 lần câu kết:' },
          {
            type: 'antiphon',
            label: 'Câu kết (3 lần)',
            text: 'Kính lạy máu và nước đã tuôn trào từ thánh tâm Chúa Giêsu như thác nguồn thương xót chúng con, con tín thác vào Chúa.',
          },
          { type: 'rubric', text: 'KINH CẦU XIN LÒNG THƯƠNG XÓT CHÚA (1)' },
          {
            type: 'paragraph',
            text: 'Ôi Thiên Chúa, Đấng đầy lòng trắc ẩn, Đấng duy nhất tốt lành. Con chạy đến van xin lòng thương xót Chúa, mặc dầu sự khốn nạn của con rất to lớn và việc xúc phạm con lại quá nhiều, con vẫn tín thác vào tình thương Chúa – bởi vì Chúa là Đấng xót thương. Từ xưa tới nay, con chưa từng nghe một người nào tín thác vào lòng thương xót Chúa mà bị thất vọng.',
          },
          {
            type: 'paragraph',
            text: 'Ôi Thiên Chúa từ bi, chỉ mình Chúa mới phán xét con. Chúa không bao giờ từ chối khi con thống hối ăn năn chạy tới lòng thương xót Chúa. Nơi mà chưa có một linh hồn nào bị từ chối, mặc dù họ là một linh hồn vô cùng tội lỗi. Lời Chúa Giêsu, con Cha, đã bảo đảm với con rằng: “Thà rằng trời đất này có biến ra không, nhưng lòng thương xót của Ta luôn ấp ủ mọi linh hồn tín thác.” Lạy Chúa Giêsu là bạn tri kỷ của những trái tim lẻ loi cô độc, Chúa là thiên đàng, là Đấng Cứu Độ, là niềm an bình trong những giây phút buồn phiền giữa biển hoang mang nghi ngại. Chúa là ánh sáng chiếu soi bước đường con đi. Chúa là tất cả của một linh hồn cô độc. Chúa biết sự yếu mềm của chúng con; và giống như một danh y tốt lành, Chúa an ủi và chữa lành mọi đau đớn của chúng con. Amen',
          },
          { type: 'rubric', text: 'KINH CẦU XIN LÒNG THƯƠNG XÓT CHÚA (2)' },
          {
            type: 'paragraph',
            text: 'Lạy Cha,/ Đấng đầy lòng trắc ẩn,/ Đấng duy nhất tốt lành,/ con chạy đến van xin Lòng Thương Xót của Cha,/ mặc dù tội lỗi con to lớn/ và sự xúc phạm thì quá nhiều./ Con vẫn tín thác vào Lòng Thương Xót của Cha,/ bởi vì Cha là Đấng xót thương./ Từ xưa tới nay,/ chưa từng nghe có người nào tín thác vào Cha mà bị thất vọng. Lạy Cha từ bi,/ chỉ mình Cha mới phán xét con,/ Cha không bao giờ từ chối/ khi con thống hối ăn năn/ chạy tới Lòng Thương Xót của Cha,/ nơi mà chưa một linh hồn nào bị từ chối,/ mặc dù họ là một linh hồn vô cùng tội lỗi./ Lời Chúa Giêsu,/ Con Cha đã bảo đảm với con rằng:/ “Thà rằng trời đất này biến ra không,/ nhưng Lòng Thương Xót của Ta luôn ấp ủ mọi linh hồn tín thác”.',
          },
          {
            type: 'paragraph',
            text: 'Lạy Chúa Giêsu,/ là bạn tri kỷ của những trái tim lẻ loi cô độc,/ Chúa là Thiên Đàng,/ là Đấng cứu rỗi,/ là sự an bình trong những giây phút buồn phiền/ giữa biển hoang mang nghi ngại./ Chúa là ánh sáng chiếu soi bước đường con đi./ Chúa là tất cả của mọi linh hồn cô độc./ Chúa biết sự yếu mềm của chúng con,/ và giống như một danh y tốt,/ Chúa an ủi và chữa lành những đau đớn của chúng con./ Amen.',
          },
        ],
      },
      en: {
        title: 'The Chaplet Of Divine Mercy',
        rubricInstruction: 'Vincentian Daily Prayers Booklet (pp. 18–20).',
        blocks: [
          { type: 'rubric', text: '1. Make the sign of the Cross' },
          { type: 'rubric', text: '2. Optional Opening Prayers:' },
          {
            type: 'paragraph',
            text: "O Jesus, eternal Truth, our Life, I call upon You and I beg Your mercy for poor sinners. O sweetest Heart of my Lord, full of pity and unfathomable mercy, I plead with You for poor sinners. O Most Sacred Heart, Fount of Mercy from which gush forth rays of inconceivable graces upon the entire human race, I beg of You light for poor sinners. O Jesus, be mindful of Your own bitter Passion and do not permit the loss of souls redeemed at so dear a price of Your most precious Blood. O Jesus, when I consider the great price of Your Blood, I rejoice at its immensity, for one drop alone would have been enough for the salvation of all sinners. Although sin is an abyss of wickedness and ingratitude, the price paid for us can never be equalled. Therefore, let every soul trust in the Passion of the Lord, and place its hope in His mercy. God will not deny His mercy to anyone. Heaven and earth may change, but God's mercy will never be exhausted. Oh, what immense joy burns in my heart when I contemplate Your incomprehensible goodness, O Jesus! I desire to bring all sinners to Your feet that they may glorify Your mercy throughout endless ages (Diary of Saint Maria Faustina Kowalska, 72).",
          },
          {
            type: 'paragraph',
            text: 'You expired, Jesus, but the source of life gushed forth for souls, and the ocean of mercy opened up for the whole world. O Fount of Life, unfathomable Divine Mercy, envelop the whole world and empty Yourself out upon us.',
          },
          { type: 'rubric', text: 'Repeat three times:' },
          {
            type: 'antiphon',
            label: 'Repeat 3x',
            text: 'O Blood and Water, which gushed forth from the Heart of Jesus as a fountain of Mercy for us, I trust in You!',
          },
          { type: 'rubric', text: '3. Our Father:' },
          {
            type: 'paragraph',
            text: 'Our Father, who art in heaven, hallowed be thy Name. Thy kingdom come. Thy will be done on earth as it is in heaven.',
          },
          {
            type: 'paragraph',
            text: 'Give us this day our daily bread and forgive us our trespasses as we forgive those who trespass against us. And lead us not into temptation, but deliver us from evil. Amen.',
          },
          { type: 'rubric', text: '4. Hail Mary:' },
          {
            type: 'paragraph',
            text: 'Hail Mary, full of grace, the Lord is with you. Blessed are you among women and blessed is the fruit of your womb, Jesus.',
          },
          {
            type: 'paragraph',
            text: 'Holy Mary, Mother of God, pray for us sinners, now and at the hour of our death. Amen.',
          },
          { type: 'rubric', text: '5. The Apostles’ Creed:' },
          {
            type: 'paragraph',
            text: 'I believe in God, the Father Almighty, Creator of heaven and earth, and in Jesus Christ, His only Son, our Lord, who was conceived by the Holy Spirit, born of the Virgin Mary, suffered under Pontius Pilate, was crucified, died and was buried; he descended into hell; on the third day he rose again from the dead; he ascended into heaven, and is seated at the right hand of God the Father almighty; from there he will come to judge the living and the dead. I believe in the Holy Spirit, the holy Catholic Church, the communion of saints, the forgiveness of sins, the resurrection of the body, and life everlasting. Amen.',
          },
          {
            type: 'rubric',
            text: '6. The Eternal Father: (On each “Our Father” bead of the rosary, pray:)',
          },
          {
            type: 'paragraph',
            text: 'Eternal Father, I offer you the Body and Blood, soul and divinity of your dearly beloved Son, our Lord Jesus Christ, in atonement for our sins and those of the whole world.',
          },
          { type: 'rubric', text: 'On each of the 10 “Hail Mary” beads, pray:' },
          {
            type: 'response',
            leader: 'V. For the sake of his sorrowful Passion,',
            people: 'R. have mercy on us and on the whole world.',
          },
          { type: 'rubric', text: '7. Concluding prayer (Repeat three times):' },
          {
            type: 'antiphon',
            label: 'Repeat 3x',
            text: 'Holy God, Holy Mighty One, Holy Immortal One, have mercy on us and on the whole world.',
          },
          { type: 'rubric', text: '8. Optional Closing Prayer' },
          {
            type: 'paragraph',
            text: 'Eternal God,/ in whom mercy is endless and the treasury of compassion inexhaustible,/ look kindly upon us and increase Your mercy in us,/ that in difficult moments/ we might not despair nor become despondent,/ but with great confidence submit ourselves to Your holy will,/ which is Love and Mercy itself.',
          },
          {
            type: 'paragraph',
            text: "O Greatly Merciful God, Infinite Goodness, today all mankind calls out from the abyss of its misery to Your mercy - to Your compassion, O God; and it is with its mighty voice of misery that it cries out. Gracious God, do not reject the prayer of this earth's exiles! O Lord, Goodness beyond our understanding, Who are acquainted with our misery through and through, and know that by our own power we cannot ascend to You, we implore You: anticipate us with Your grace and keep on increasing Your mercy in us, that we may faithfully do Your holy will all through our life and at death's hour. Let the omnipotence of Your mercy shield us from the darts of our salvation’s enemies, that we may with confidence, as Your children, await Your [Son’s] final coming - that day known to You alone. And we expect to obtain everything promised us by Jesus in spite of all our wretchedness. For Jesus is our Hope: through His merciful Heart, as through an open gate, we pass through to Heaven (Diary, 1570).",
          },
        ],
      },
    },
  },
  {
    id: 'prayer-booklet-da-pacem',
    slug: 'da-pacem-va-loi-cau-cac-thanh-vinh-son',
    category: 'LITANY',
    branchCode: 'VINCENTIAN_FAMILY',
    translations: {
      vi: {
        title: 'Da Pacem & Các Lời Cầu Tắt Gia Đình Vinh Sơn',
        rubricInstruction: 'Sổ tay Kinh Hằng Ngày Gia đình Vinh Sơn (tr. 4–5 & tr. 21).',
        blocks: [
          {
            type: 'antiphon',
            label: 'Ant. Da Pacem',
            text: 'Da Pacem Domine, in diebus nostris. Quia non est alius qui pugnet pro nobis, Nisi tu, Deus noster.',
          },
          {
            type: 'response',
            leader: 'Lạy Mẹ Maria Vô Nhiễm Nguyên tội',
            people: '- Xin cầu cho chúng con hằng chạy đến kêu xin Mẹ',
          },
          {
            type: 'response',
            leader: 'Lạy Thánh Giuse',
            people: '- Cầu cho chúng con',
          },
          {
            type: 'response',
            leader: 'Lạy Thánh Vinh Sơn',
            people: '- Cầu cho chúng con',
          },
          {
            type: 'response',
            leader: 'Lạy các Thánh Tử Đạo Việt Nam',
            people: '- Cầu cho chúng con',
          },
          {
            type: 'response',
            leader: 'Lạy các Thánh và các Chân phước trong gia đình Vinh Sơn',
            people: '- Cầu cho chúng con',
          },
          {
            type: 'response',
            leader: 'Lạy Chân phước Durando',
            people: '- Cầu cho chúng con',
          },
        ],
      },
      en: {
        title: 'Da Pacem & Invocations of the Vincentian Family',
        rubricInstruction: 'Vincentian Daily Prayers Booklet (p. 21).',
        blocks: [
          {
            type: 'antiphon',
            label: 'Ant. Da Pacem',
            text: 'Da Pacem Domine, in diebus nostris. Quia non est alius qui pugnet pro nobis, Nisi tu, Deus noster.',
          },
          {
            type: 'response',
            leader: 'O Mary conceived without sin',
            people: '- Pray for us who have recourse to you',
          },
          {
            type: 'response',
            leader: 'Saint Joseph',
            people: '- Pray for us',
          },
          {
            type: 'response',
            leader: 'Saint Vincent',
            people: '- Pray for us',
          },
          {
            type: 'response',
            leader: 'Saint Martyrs in Vietnam',
            people: '- Pray for us',
          },
          {
            type: 'response',
            leader: 'Saints and Blesseds in the Vincentian Family',
            people: '- Pray for us',
          },
          {
            type: 'response',
            leader: 'Blessed Durando',
            people: '- Pray for us',
          },
        ],
      },
    },
  },
  {
    id: 'prayer-booklet-office-chants',
    slug: 'cac-bai-hat-trong-gio-kinh',
    category: 'COMMUNITY_RITE',
    branchCode: 'CM',
    translations: {
      vi: {
        title: 'Các Bài Hát Trong Giờ Kinh (Danh Mục Bản Nhạc — tr. 22–38)',
        rubricInstruction: 'Mở tệp "Sổ Tay Kinh Hằng Ngày (PDF gốc)" ở phía trên để xem đầy đủ khuông nhạc trang 22–38.',
        blocks: [
          {
            type: 'rubric',
            text: 'Mục lục các bài hát có khuông nhạc trong Sổ tay Kinh Hằng Ngày:',
          },
          {
            type: 'verse',
            text: '• Thánh Vịnh 94 (Lm. Thái Nguyên) — tr. 22\n• Benedictus (Kinh Sáng) — tr. 23\n• Ave Maris Stella (1 & 2) — tr. 23\n• Magnificat (Cung 1, Cung 2, Cung 3, Cung 4 – Lm. Kim Long) — tr. 23–27\n• Benedictus (English) — tr. 28\n• Magnificat (English) — tr. 29\n• O Sanctissima — tr. 30\n• Ave Maria — tr. 30\n• Salve Regina 1 (Kính chào Nữ Vương Mẹ nhân lành) — tr. 31–32\n• Salve Regina 2 (Melodia gregoriana) — tr. 33\n• Regina Caeli — tr. 33\n• Ave Regina Caelorum — tr. 33–34\n• Sub Tuum Praesidium — tr. 34\n• Alma Redemptoris Mater — tr. 35\n• As I Kneel Before You (Ave Maria) — tr. 36\n• Da Pacem — tr. 37\n• Tantum Ergo & Pater Noster — tr. 38',
          },
          { type: 'rubric', text: 'AVE MARIS STELLA (tr. 7 & tr. 23)' },
          {
            type: 'verse',
            text: 'Ave Maris Stella,\nDei Mater alma,\nAtque semper Virgo,\nFelix caeli porta.\nAve, Ave, Ave Maria\nAve, Ave, Ave Maria',
          },
          { type: 'rubric', text: 'DA PACEM (tr. 37)' },
          {
            type: 'verse',
            text: 'Da pacem Domine in diebus nostris:\nquia non est alius qui pugnet pro nobis,\nnisi tu Deus noster.',
          },
          { type: 'rubric', text: 'PATER NOSTER (tr. 38)' },
          {
            type: 'verse',
            text: 'Pater noster, qui es in caelis: sanctificetur nomen tuum;\nadveniat regnum tuum; fiat voluntas tua,\nsicut in caelo, et in terra. Panem nostrum quotidianum\nda nobis hodie; et dimitte nobis debita nostra,\nsicut et nos dimittimus debitoribus nostris;\net ne nos inducas in tentationem; sed libera nos a malo.',
          },
        ],
      },
      en: {
        title: 'Chants & Hymns for the Liturgy of the Hours (Sheet Music Index — pp. 22–38)',
        rubricInstruction: 'Open the original "Daily Prayers Booklet (PDF)" above to view full musical notation on pages 22–38.',
        blocks: [
          {
            type: 'rubric',
            text: 'Index of musical scores included in the Vincentian Daily Prayers Booklet:',
          },
          {
            type: 'verse',
            text: '• Psalm 94 / Thánh Vịnh 94 (Fr. Thái Nguyên) — p. 22\n• Benedictus (Vietnamese Morning Prayer) — p. 23\n• Ave Maris Stella (1 & 2) — p. 23\n• Magnificat (Tones 1–4, Fr. Kim Long) — pp. 23–27\n• Benedictus (English) — p. 28\n• Magnificat (English) — p. 29\n• O Sanctissima — p. 30\n• Ave Maria — p. 30\n• Salve Regina 1 (Vietnamese) — pp. 31–32\n• Salve Regina 2 (Gregorian Melody) — p. 33\n• Regina Caeli — p. 33\n• Ave Regina Caelorum — pp. 33–34\n• Sub Tuum Praesidium — p. 34\n• Alma Redemptoris Mater — p. 35\n• As I Kneel Before You (Ave Maria) — p. 36\n• Da Pacem — p. 37\n• Tantum Ergo & Pater Noster — p. 38',
          },
          { type: 'rubric', text: 'AVE MARIS STELLA (pp. 7 & 23)' },
          {
            type: 'verse',
            text: 'Ave Maris Stella,\nDei Mater alma,\nAtque semper Virgo,\nFelix caeli porta.\nAve, Ave, Ave Maria\nAve, Ave, Ave Maria',
          },
          { type: 'rubric', text: 'DA PACEM (p. 37)' },
          {
            type: 'verse',
            text: 'Da pacem Domine in diebus nostris:\nquia non est alius qui pugnet pro nobis,\nnisi tu Deus noster.',
          },
          { type: 'rubric', text: 'PATER NOSTER (p. 38)' },
          {
            type: 'verse',
            text: 'Pater noster, qui es in caelis: sanctificetur nomen tuum;\nadveniat regnum tuum; fiat voluntas tua,\nsicut in caelo, et in terra. Panem nostrum quotidianum\nda nobis hodie; et dimitte nobis debita nostra,\nsicut et nos dimittimus debitoribus nostris;\net ne nos inducas in tentationem; sed libera nos a malo.',
          },
        ],
      },
    },
  },
];
