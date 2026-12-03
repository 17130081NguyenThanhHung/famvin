import type { SuperiorGeneralAssemblyItem, SuperiorGeneralProfile } from '../types/heritage';

export interface SuperiorsHistoricalOverview {
  title: string;
  roleSummary: string;
  governanceRule: string;
  foundingMilestones: string;
  sourceAttribution: string;
}

export const SUPERIORS_HISTORICAL_OVERVIEW: Record<string, SuperiorsHistoricalOverview> = {
  vi: {
    title: 'Vai trò & Dòng lịch sử Bề Trên Tổng Quyền Tu Hội Truyền Giáo',
    roleSummary:
      '“Bề Trên Tổng Quyền” (tiếng Latinh: Praepositus Generalis) là vị lãnh đạo tối cao của Tu Hội Truyền Giáo (Lazaristes / C.M.), đồng thời cũng là Bề Trên Tổng Quyền của Tu Hội Nữ Tử Bác Ái. Mỗi vị được xem là người kế vị trực tiếp Thánh Vinh Sơn Phaolô — Đấng Sáng Lập và Bề Trên Tổng Quyền tiên khởi.',
    governanceRule:
      'Theo Hiến Pháp Tu Hội Truyền Giáo (Phần III, Chương 1: Việc quản trị Trung Ương), Bề Trên Tổng Quyền được bầu chọn tại Tổng Đại Hội với nhiệm kỳ 6 năm và có thể tái đắc cử thêm một nhiệm kỳ 6 năm thứ hai.',
    foundingMilestones:
      'Ngày khởi nguồn sứ vụ được ghi nhớ từ 25/01/1617 (bài giảng đại phúc về xưng tội chung tại Folleville), chính thức ký hợp đồng thành lập Tu Hội ngày 25/01/1625 tại Paris, được Đức Tổng Giám mục Paris Jean-François de Gondi phê chuẩn năm 1626, Vua Louis XIII chuẩn nhận năm 1627, và Đức Giáo hoàng Urbanô VIII ban Sắc chỉ “Salvatoris Nostri” năm 1632 — cũng là năm Tu Hội chuyển đến Nhà Mẹ Saint-Lazare.',
    sourceAttribution:
      'Tổng hợp từ tư liệu “Lịch sử các Tổng Đại Hội và các Bề Trên Tổng Quyền của Tu Hội Truyền Giáo” (Lm. Phêrô Phạm Minh Triều, C.M., 2022) cùng niên giám Tổng Công Quyền Tu Hội Truyền Giáo, cập nhật đến nhiệm kỳ đương nhiệm (2022–2028) và Năm Thánh 400 năm (1625–2025).',
  },
  en: {
    title: 'Role & Historical Lineage of the Superiors General',
    roleSummary:
      '“Superior General” (Latin: Praepositus Generalis) is the official leader of the Congregation of the Mission (Vincentians / Lazarists, C.M.) and simultaneously the Superior General of the Daughters of Charity. Each Superior General serves as the successor of St. Vincent de Paul, Founder and First Superior General.',
    governanceRule:
      'Under the Constitutions of the Congregation of the Mission (Part III, Chapter 1: Central Government), the Superior General is elected by the General Assembly for a six-year term and may be re-elected for one consecutive six-year term.',
    foundingMilestones:
      'The missionary charism began on January 25, 1617 with the sermon on general confession at Folleville; the founding contract was signed on January 25, 1625; approved by Archbishop Jean-François de Gondi of Paris in 1626, by King Louis XIII in 1627, and by Pope Urban VIII through the Bull “Salvatoris Nostri” in 1632—the same year the Congregation moved to Saint-Lazare.',
    sourceAttribution:
      'Compiled from the historical chronicle of General Assemblies and Superiors General (Fr. Peter Phạm Minh Triều, C.M., 2022) and General Curia archives, updated through the incumbent 2022–2028 term and the Fourth Centenary (1625–2025).',
  },
};

function ga(
  number: number,
  year: number,
  location: string,
  viSummary: string,
  enSummary: string,
  opts?: {
    viTheme?: string;
    enTheme?: string;
    viSession?: string;
    enSession?: string;
  }
): SuperiorGeneralAssemblyItem {
  return {
    number,
    year,
    location,
    ...(opts?.viSession || opts?.enSession
      ? {
          sessionNoteByLang: {
            vi: opts.viSession ?? opts.enSession ?? '',
            en: opts.enSession ?? opts.viSession ?? '',
          },
        }
      : {}),
    ...(opts?.viTheme || opts?.enTheme
      ? {
          themeByLang: {
            vi: opts.viTheme ?? opts.enTheme ?? '',
            en: opts.enTheme ?? opts.viTheme ?? '',
          },
        }
      : {}),
    summaryByLang: {
      vi: viSummary,
      en: enSummary,
    },
  };
}

/**
 * Authoritative chronicle of all 25 Superiors General of the Congregation of the Mission (1625 – Present),
 * with authentic portraits extracted from the user's archival PDF and updated through GA XLIII (2022) & 400th Anniversary (2025).
 */
export const INITIAL_SUPERIORS: SuperiorGeneralProfile[] = [
  {
    id: 'sg-01',
    orderNumber: 1,
    termStartYear: 1625,
    termEndYear: 1660,
    portraitUrl: '/assets/superiors/superior-01.jpg',
    birthYear: 1581,
    deathYear: 1660,
    birthDate: '24/04/1581',
    deathDate: '27/09/1660',
    perpetualVowsDate: '17/04/1625 (Ký hợp đồng sáng lập)',
    ordinationDate: '23/09/1600',
    nationalityCode: 'FR',
    generalAssemblies: [],
    translations: {
      vi: {
        fullName: 'Thánh Vinh Sơn Phaolô (St. Vincent de Paul)',
        birthPlace: 'Pouy (nay là Saint-Vincent-de-Paul), Landes, Pháp',
        education:
          'Trung học tại Học viện Dòng Phanxicô ở Dax; Cử nhân Thần học (Đại học Toulouse, 1604); Cử nhân Giáo luật (Đại học Paris, 1623)',
        summaryBio:
          'Đấng Sáng Lập và Bề Trên Tổng Quyền tiên khởi của Tu Hội Truyền Giáo (1625) và đồng sáng lập Tu Hội Nữ Tử Bác Ái (1633) cùng Thánh nữ Louise de Marillac. Từ bài giảng đại phúc tại Folleville (25/01/1617) đến hợp đồng thành lập Tu Hội (25/01/1625), Sắc chỉ “Salvatoris Nostri” của Đức Urbanô VIII (1632) và việc chuyển về Nhà Mẹ Saint-Lazare, ngài đã trực tiếp dẫn dắt Tu Hội suốt 35 năm trong tinh thần đơn sơ, khiêm nhường và yêu thương người nghèo cho đến ngày qua đời (27/09/1660). Được phong Chân phước năm 1729 và Hiển Thánh năm 1737.',
        pastoralLetters: [
          {
            title: 'Quy Luật Chung Tu Hội Truyền Giáo',
            year: 1658,
            excerpt:
              'Đức Kitô sai tôi đi rao giảng Tin Mừng cho người nghèo — kim chỉ nam sống đơn sơ, khiêm nhường, hiền hòa, hãm mình và nhiệt tâm cứu rỗi các linh hồn.',
          },
        ],
      },
      en: {
        fullName: 'St. Vincent de Paul',
        birthPlace: 'Pouy (now Saint-Vincent-de-Paul), Landes, France',
        education:
          'Franciscan College at Dax; Bachelor of Theology (University of Toulouse, 1604); Licentiate in Canon Law (University of Paris, 1623)',
        summaryBio:
          'Founder and First Superior General of the Congregation of the Mission (1625) and co-founder of the Daughters of Charity (1633) with St. Louise de Marillac. From the Folleville sermon (January 25, 1617) and the founding contract (January 25, 1625) to the papal Bull “Salvatoris Nostri” (1632) and the move to Saint-Lazare, he personally guided the Congregation for 35 years until his death in 1660. Beatified in 1729 and canonized in 1737.',
        pastoralLetters: [
          {
            title: 'Common Rules of the Congregation of the Mission',
            year: 1658,
            excerpt:
              'He has sent me to preach the Good News to the poor—the enduring charter of simplicity, humility, gentleness, mortification, and zeal for souls.',
          },
        ],
      },
    },
  },
  {
    id: 'sg-02',
    orderNumber: 2,
    termStartYear: 1661,
    termEndYear: 1672,
    portraitUrl: '/assets/superiors/superior-02.jpg',
    birthYear: 1613,
    deathYear: 1672,
    birthDate: '04/02/1613',
    deathDate: '22/09/1672',
    perpetualVowsDate: '1637 (Gia nhập Tu Hội 1637)',
    ordinationDate: '1639',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        1,
        1661,
        'Paris (Saint-Lazare)',
        'Bầu Cha René Alméras làm Bề Trên Tổng Quyền thứ 2. Chuẩn nhận Luật Sống có từ thời Cha Vinh Sơn và bổ khuyết các quy định về mặt tổ chức.',
        'Elected Fr. René Alméras as 2nd Superior General; confirmed the Common Rules inherited from St. Vincent and completed organizational statutes.'
      ),
      ga(
        2,
        1668,
        'Paris (Saint-Lazare)',
        'Xét duyệt lại Hiến Pháp 1661, nhấn mạnh sứ vụ giảng đại phúc, gìn giữ tinh thần ban sơ; bản văn được Đức Tổng Giám mục Paris phê chuẩn ngày 24/10/1668.',
        'Reviewed the 1661 Constitutions, reaffirmed parish missions and primitive spirit; approved by the Archbishop of Paris on October 24, 1668.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha René Alméras, C.M.',
        birthPlace: 'Paris, Pháp',
        education: 'Nhân văn cổ điển và Thần học tại Paris; đào tạo trực tiếp dưới sự hướng dẫn của Thánh Vinh Sơn Phaolô tại Saint-Lazare',
        summaryBio:
          'Môn đệ thân tín và người kế vị trực tiếp Thánh Vinh Sơn Phaolô. Ngài từng phục vụ tại Rôma và làm Bề Trên nhiều nhà quan trọng trước khi được bầu làm Bề Trên Tổng Quyền tại Tổng Đại Hội I (1661). Dù sức khỏe yếu, ngài đã hệ thống hóa Hiến Pháp đầu tiên, củng cố kỷ luật cộng đoàn, bảo tồn nguyên vẹn tinh thần Đấng Sáng Lập và cho biên soạn tiểu sử đầu tiên về Thánh Vinh Sơn (tác phẩm của Đức cha Abelly).',
        pastoralLetters: [
          {
            title: 'Thư Chung về việc tuân giữ Quy Luật Chung & Tinh thần Đấng Sáng Lập',
            year: 1668,
            excerpt:
              'Bảo vệ sự trung thành với công cuộc giảng đại phúc cho người nghèo nông thôn và kỷ luật đời sống chung tại các nhà Tu Hội.',
          },
        ],
      },
      en: {
        fullName: 'Fr. René Alméras, C.M.',
        birthPlace: 'Paris, France',
        education: 'Classical humanities and theology in Paris; formed directly under St. Vincent de Paul at Saint-Lazare',
        summaryBio:
          'Close companion and immediate successor of St. Vincent de Paul. Elected at the First General Assembly (1661), he codified the earliest Constitutions, safeguarded the primitive spirit of rural missions, and commissioned Bishop Abelly’s foundational biography of St. Vincent.',
        pastoralLetters: [
          {
            title: 'Circular on Fidelity to the Common Rules',
            year: 1668,
            excerpt:
              'Preserving the original zeal for rural missions and fraternal unity across all houses of the Congregation.',
          },
        ],
      },
    },
  },
  {
    id: 'sg-03',
    orderNumber: 3,
    termStartYear: 1673,
    termEndYear: 1697,
    portraitUrl: '/assets/superiors/superior-03.jpg',
    birthYear: 1621,
    deathYear: 1697,
    birthDate: '24/10/1621',
    deathDate: '26/03/1697',
    perpetualVowsDate: '1646 (Gia nhập tại Rôma 1646)',
    ordinationDate: '1649',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        3,
        1673,
        'Paris (Saint-Lazare)',
        'Bầu Cha Edme Jolly làm Bề Trên Tổng Quyền. Hoàn chỉnh quy luật về các Đại hội, nhắc nhở sự đồng nhất trong cách ăn mặc và quy định chỉ BTTQ mới cho phép về nghỉ tại gia đình.',
        'Elected Fr. Edme Jolly; refined General Assembly statutes, uniformity in clerical dress, and governance on family visits.'
      ),
      ga(
        4,
        1685,
        'Paris (Saint-Lazare)',
        'Khuyến khích các thừa sai khuyên tín hữu xưng tội chung trong tuần đại phúc; cảnh giác chống lạc thuyết An Tĩnh (Quiétisme).',
        'Encouraged general confessions during parish missions and issued clear warnings against Quietism.'
      ),
      ga(
        5,
        1692,
        'Paris (Saint-Lazare)',
        'Nhấn mạnh thực hành việc cáo lỗi hằng tuần, không giải tội ngoài tuần đại phúc khi chưa có phép, tái khẳng định lập trường chống thuyết An Tĩnh.',
        'Mandated weekly chapter of faults, disciplined confessional faculties outside missions, and renewed condemnation of Quietism.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Edme Jolly, C.M.',
        birthPlace: 'Douai (Douay), miền Bắc nước Pháp',
        education: 'Luật học và Thần học tại Paris và Rôma; từng là luật sư tại Nghị viện trước khi dấn thân vào đời sống thừa sai',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 3 với 24 năm lãnh đạo đầy năng lực và tầm nhìn tổ chức sắc bén. Từng làm Bề Trên nhà tại Rôma và đại diện Tu Hội bên cạnh Tòa Thánh, ngài đã hoàn chỉnh bộ quy chế Đại hội, mở rộng mạnh mẽ các chủng viện và nhà truyền giáo tại Pháp, Ý, Ba Lan, đồng thời bảo vệ đức tin chính thống của Tu Hội trước phong trào lạc thuyết An Tĩnh (Quiétisme).',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. Edme Jolly, C.M.',
        birthPlace: 'Douai, Northern France',
        education: 'Law and Theology in Paris and Rome; practiced law before entering the Congregation',
        summaryBio:
          'Third Superior General whose 24-year leadership strengthened seminary formation and expanded the Congregation in France, Italy, and Poland while upholding sound doctrine against Quietism.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-04',
    orderNumber: 4,
    termStartYear: 1697,
    termEndYear: 1703,
    portraitUrl: '/assets/superiors/superior-04.jpg',
    birthYear: 1635,
    deathYear: 1703,
    birthDate: '09/05/1635',
    deathDate: '1703',
    perpetualVowsDate: '1657 (Gia nhập Tu Hội tại Paris)',
    ordinationDate: 'Khoảng 1660',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        6,
        1697,
        'Paris (Saint-Lazare)',
        'Bầu Cha Nicolas Pierron làm Bề Trên Tổng Quyền. Xúc tiến hồ sơ phong Chân phước cho Cha Vinh Sơn Phaolô và sai hai vị thừa sai đầu tiên của Tu Hội sang truyền giáo tại Trung Quốc (1699).',
        'Elected Fr. Nicolas Pierron; formally advanced St. Vincent de Paul’s beatification cause and launched the Congregation’s first mission to China (1699).'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Nicolas Pierron, C.M.',
        birthPlace: 'Monceaux-lès-Provins, Pháp',
        education: 'Triết học và Thần học tại Chủng viện Saint-Lazare, Paris',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 4. Dưới nhiệm kỳ của ngài, hai cột mốc lịch sử lớn được khai mở: chính thức xúc tiến án phong Chân phước cho Cha Thánh Vinh Sơn Phaolô tại Tòa Thánh, và sai hai thừa sai tiên phong đầu tiên của Tu Hội lên đường truyền giáo tại Trung Quốc năm 1699 — mở đầu sứ vụ Vinh Sơn lâu dài tại Á Châu.',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. Nicolas Pierron, C.M.',
        birthPlace: 'Monceaux-lès-Provins, France',
        education: 'Philosophy and Theology at Saint-Lazare Seminary, Paris',
        summaryBio:
          'Fourth Superior General who initiated the formal beatification process of St. Vincent de Paul and dispatched the Congregation’s first two missionaries to China in 1699.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-05',
    orderNumber: 5,
    termStartYear: 1703,
    termEndYear: 1710,
    portraitUrl: '/assets/superiors/superior-05.jpg',
    birthYear: 1647,
    deathYear: 1710,
    birthDate: '1647',
    deathDate: '1710',
    perpetualVowsDate: 'Khoảng 1668',
    ordinationDate: 'Khoảng 1672',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        7,
        1703,
        'Paris (Saint-Lazare)',
        'Bầu Cha François Watel làm Bề Trên Tổng Quyền. Nhấn mạnh tuân giữ chỉ thị các Đại hội trước, cảnh báo sự suy giảm lối sống ban sơ nơi thành viên trẻ, nhắc nhở đức khó nghèo, kính trọng giáo sĩ triều khi giảng đại phúc và tái lên án lạc thuyết Jansenisme.',
        'Elected Fr. François Watel; reinforced earlier assembly decrees, cautioned young confreres against laxity and breaches of poverty, upheld respect for diocesan clergy, and renewed condemnation of Jansenism.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha François Watel, C.M.',
        birthPlace: 'Pháp',
        education: 'Triết học và Thần học tại Chủng viện Tu Hội Truyền Giáo ở Pháp',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 5. Ngài dẫn dắt Tu Hội qua giai đoạn đầy thử thách vì chiến tranh và nạn đói nghiêm trọng tại Pháp đầu thế kỷ XVIII, đồng thời kiên quyết bảo vệ kỷ luật khó nghèo, sự khiêm nhường hiệp tác với hàng giáo sĩ triều trong các tuần đại phúc và giữ vững lập trường trung thành với Tòa Thánh trước trào lưu Jansenisme.',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. François Watel, C.M.',
        birthPlace: 'France',
        education: 'Philosophy and Theology in the Congregation of the Mission seminaries in France',
        summaryBio:
          'Fifth Superior General who shepherded the Congregation through war and famine in early 18th-century France, safeguarding evangelical poverty and fidelity to the Holy See against Jansenism.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-06',
    orderNumber: 6,
    termStartYear: 1711,
    termEndYear: 1735,
    portraitUrl: '/assets/superiors/superior-06.jpg',
    birthYear: 1664,
    deathYear: 1735,
    birthDate: '29/03/1664',
    deathDate: '03/09/1735',
    perpetualVowsDate: '1682 (Gia nhập Tu Hội tại Paris)',
    ordinationDate: '1688',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        8,
        1711,
        'Paris (Saint-Lazare)',
        'Bầu Cha Jean Bonnet làm Bề Trên Tổng Quyền. Chống tinh thần tục hóa trong Tu Hội, tránh các học thuyết mới về luân lý và tín lý, kiên quyết trục xuất một số thành viên theo phái Jansenisme (kể cả Tổng Phụ tá và thần học gia).',
        'Elected Fr. Jean Bonnet; countered secularization and doctrinal novelties, firmly removing Jansenist partisans from the Congregation.'
      ),
      ga(
        9,
        1724,
        'Paris (Saint-Lazare)',
        'Đòi hỏi gắn bó tuyệt đối với Tông sắc “Unigenitus” (chống Jansenisme). Nhắc lại 3 nghị quyết trọng tâm: (1) tuân giữ các lời khấn, (2) cấm chơi bài ăn tiền, (3) thi hành sứ vụ đại phúc, chủng viện và giáo xứ trong tinh thần đơn sơ.',
        'Required full adherence to the Bull “Unigenitus” and reaffirmed three core resolutions: fidelity to the vows, prohibition of gambling, and simplicity in missions, seminaries, and parishes.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Jean Bonnet, C.M.',
        birthPlace: 'Fontainebleau, Pháp',
        education: 'Triết học và Thần học tại Paris; giảng sư Thần học và Giám đốc Chủng viện trước khi đắc cử',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 6 (1711–1735). Ngài nổi bật với lập trường vững vàng bảo vệ sự hiệp thông trọn vẹn với Tòa Thánh qua Tông sắc “Unigenitus” giữa cơn khủng hoảng Jansenisme dữ dội tại Pháp. Dưới nhiệm kỳ của ngài, Cha Thánh Vinh Sơn Phaolô được Đức Giáo hoàng Bênêđictô XIII tuyên phong Chân phước năm 1729, mở đường cho lễ phong Hiển Thánh năm 1737.',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. Jean Bonnet, C.M.',
        birthPlace: 'Fontainebleau, France',
        education: 'Philosophy and Theology in Paris; professor of theology and seminary director',
        summaryBio:
          'Sixth Superior General (1711–1735) who defended strict communion with Rome during the Jansenist crisis and rejoiced in the beatification of St. Vincent de Paul in 1729.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-07',
    orderNumber: 7,
    termStartYear: 1736,
    termEndYear: 1746,
    portraitUrl: '/assets/superiors/superior-07.jpg',
    birthYear: 1680,
    deathYear: 1746,
    birthDate: '1680',
    deathDate: '04/08/1746',
    perpetualVowsDate: 'Khoảng 1700',
    ordinationDate: 'Khoảng 1705',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        10,
        1736,
        'Paris (Saint-Lazare)',
        'Bầu Cha Jean Couty làm Bề Trên Tổng Quyền. Lên án những lạm dụng mới xâm nhập như liên lạc quá mức với người ngoài đời, mải mê chuyện phù phiếm và tiêu xài hoang phí. Dưới nhiệm kỳ này, năm 1737 Cha Vinh Sơn Phaolô được Đức Clêmentê XII tuyên phong Hiển Thánh.',
        'Elected Fr. Jean Couty; corrected worldly distractions and extravagance. During his tenure, St. Vincent de Paul was canonized in 1737.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Jean Couty, C.M.',
        birthPlace: 'Pháp',
        education: 'Triết học và Thần học tại các chủng viện Tu Hội Truyền Giáo ở Pháp',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 7 (1736–1746). Nhiệm kỳ của ngài ghi dấu biến cố lịch sử trọng đại bậc nhất của toàn Gia đình Vinh Sơn: ngày 16/06/1737, Đức Giáo hoàng Clêmentê XII long trọng tuyên phong Hiển Thánh cho Đấng Sáng Lập Vinh Sơn Phaolô. Ngài cũng chấn chỉnh nếp sống khó nghèo, đơn sơ và thúc đẩy sứ vụ truyền giáo tại châu Âu và các vùng Địa Trung Hải.',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. Jean Couty, C.M.',
        birthPlace: 'France',
        education: 'Philosophy and Theology in the Congregation’s French seminaries',
        summaryBio:
          'Seventh Superior General (1736–1746), whose tenure witnessed the solemn canonization of St. Vincent de Paul by Pope Clement XII on June 16, 1737, alongside renewed discipline in community simplicity.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-08',
    orderNumber: 8,
    termStartYear: 1747,
    termEndYear: 1761,
    portraitUrl: '/assets/superiors/superior-08.jpg',
    birthYear: 1678,
    deathYear: 1761,
    birthDate: '10/08/1678',
    deathDate: '21/08/1761',
    perpetualVowsDate: '1698 (Gia nhập Tu Hội tại Paris)',
    ordinationDate: 'Khoảng 1703',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        11,
        1747,
        'Paris (Saint-Lazare)',
        'Bầu Cha Louis de Bras làm Bề Trên Tổng Quyền. Tái xác nhận sự gắn bó với các quyết định của Tòa Thánh (đặc biệt Tông sắc “Unigenitus”) và xác định rõ nội dung lời khấn khó nghèo.',
        'Elected Fr. Louis de Bras; reaffirmed allegiance to papal decisions (“Unigenitus”) and clarified the scope of the vow of poverty.'
      ),
      ga(
        12,
        1759,
        'Paris (Saint-Lazare)',
        'Cấm đánh bài, nghiêm giữ đức khó nghèo (đặc biệt khi đi du hành), cấm dùng đồng hồ cá nhân xa xỉ, mặc đồng phục giản dị và trung thành nguyện gẫm chung.',
        'Prohibited card-playing and personal luxury watches, enforced poverty during travel, uniform dress, and common mental prayer.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Louis de Bras, C.M.',
        birthPlace: 'Pháp',
        education: 'Triết học và Thần học tại Chủng viện Saint-Lazare, Paris',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 8 (1747–1761). Được bầu chọn khi đã gần 70 tuổi nhờ uy tín đạo đức và kinh nghiệm quản trị dày dặn, ngài kiên trì bảo vệ kỷ luật lời khấn khó nghèo, cổ vũ đời sống cầu nguyện chung và duy trì sự hiệp nhất toàn Tu Hội qua hai kỳ Tổng Đại Hội XI (1747) và XII (1759).',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. Louis de Bras, C.M.',
        birthPlace: 'France',
        education: 'Philosophy and Theology at Saint-Lazare, Paris',
        summaryBio:
          'Eighth Superior General (1747–1761). Elected in his late sixties for his steadiness and prudence, he clarified the practice of evangelical poverty and common mental prayer across General Assemblies XI (1747) and XII (1759).',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-09',
    orderNumber: 9,
    termStartYear: 1762,
    termEndYear: 1787,
    portraitUrl: '/assets/superiors/superior-09.jpg',
    birthYear: 1705,
    deathYear: 1787,
    birthDate: '1705',
    deathDate: '06/11/1787',
    perpetualVowsDate: 'Khoảng 1725',
    ordinationDate: 'Khoảng 1730',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        13,
        1762,
        'Paris (Saint-Lazare)',
        'Bầu Cha Antoine Jacquier làm Bề Trên Tổng Quyền. Nhắc lại tinh thần các Đại hội trước, kêu gọi sống lại tinh thần ban sơ và trung thành giữ các việc đạo đức.',
        'Elected Fr. Antoine Jacquier; called the Congregation back to its primitive spirit and faithful observance of spiritual exercises.'
      ),
      ga(
        14,
        1774,
        'Paris (Saint-Lazare)',
        'Nhấn mạnh tinh thần hiệp nhất, đồng bộ giản dị trong ăn mặc, chống lạm dụng đội tóc giả và du hành không cần thiết. Đón nhận sứ vụ kế thừa Dòng Tên tại vùng Cận Đông và Trung Quốc (sau biến cố giải thể Dòng Tên 1773).',
        'Promoted unity and modest clerical dress; accepted the major missionary mandate to succeed the suppressed Society of Jesus in the Levant and China.'
      ),
      ga(
        15,
        1786,
        'Paris (Saint-Lazare)',
        'Đưa ra nhiều nghị quyết cải tổ lạm dụng (bỏ tinh thần đơn sơ, buông thả giờ giấc, lơ là nguyện gẫm và đức khó nghèo), nhấn mạnh trách vụ đào tạo tại các Đại chủng viện.',
        'Enacted reforms restoring simplicity, punctuality, mental prayer, and poverty, while highlighting the mission of directing major seminaries.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Antoine Jacquier, C.M.',
        birthPlace: 'Pháp',
        education: 'Triết học và Thần học tại các chủng viện Tu Hội Truyền Giáo ở Pháp',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 9 với 25 năm lãnh đạo (1762–1787). Khi Tòa Thánh giải thể Dòng Tên năm 1773, ngài đã quảng đại đón nhận trách nhiệm lịch sử tiếp quản các cánh đồng truyền giáo rộng lớn tại Trung Quốc và Cận Đông, đồng thời kiên trì canh tân kỷ luật chủng viện và đời sống cầu nguyện trong toàn Tu Hội trước thềm Cách mạng Pháp.',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. Antoine Jacquier, C.M.',
        birthPlace: 'France',
        education: 'Philosophy and Theology in the Congregation’s French seminaries',
        summaryBio:
          'Ninth Superior General (1762–1787). Following the 1773 suppression of the Jesuits, he led the Congregation in taking over crucial missions in China and the Levant while renewing seminary formation and community discipline.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-10',
    orderNumber: 10,
    termStartYear: 1788,
    termEndYear: 1800,
    portraitUrl: '/assets/superiors/superior-10.jpg',
    birthYear: 1734,
    deathYear: 1800,
    birthDate: '19/02/1734',
    deathDate: '12/02/1800',
    perpetualVowsDate: '1754 (Gia nhập Tu Hội tại Paris)',
    ordinationDate: 'Khoảng 1758',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        16,
        1788,
        'Paris (Saint-Lazare)',
        'Bầu Cha Jean-Félix Cayla de la Garde làm Bề Trên Tổng Quyền. Chỉnh đốn lạm dụng thế tục, nhấn mạnh hai sứ vụ nền tảng là đại phúc và đại chủng viện, giữ vững hai năm nhà tập cách ly. Chỉ một năm sau, cuộc Cách mạng Pháp bùng nổ (1789).',
        'Elected Fr. Jean-Félix Cayla de la Garde; reinforced parish missions, major seminaries, and the two-year Internal Seminary—one year before the French Revolution erupted (1789).'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Jean-Félix Cayla de la Garde, C.M.',
        birthPlace: 'Rouergue (Aveyron), Pháp',
        education: 'Triết học và Thần học tại Paris; từng là Bề Trên Đại chủng viện và đại biểu Hội nghị Đẳng cấp (États Généraux) năm 1789',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 10 (1788–1800), người chèo lái Tu Hội qua cơn bão tố khốc liệt nhất của Cách mạng Pháp (1789). Khi Nhà Mẹ Saint-Lazare bị cướp phá (13/07/1789) và Tu Hội bị giải thể tại Pháp, ngài buộc phải lưu vong sang Rôma nhưng vẫn kiên trung điều hành và gìn giữ ngọn lửa hiệp thông cho các tỉnh dòng ngoài nước Pháp cho đến khi qua đời tại Rôma ngày 12/02/1800.',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. Jean-Félix Cayla de la Garde, C.M.',
        birthPlace: 'Rouergue (Aveyron), France',
        education: 'Philosophy and Theology in Paris; seminary superior and clergy deputy to the Estates-General (1789)',
        summaryBio:
          'Tenth Superior General (1788–1800) who steered the Congregation through the French Revolution. After Saint-Lazare was sacked in July 1789, he governed from exile in Rome until his death in 1800, keeping the international Congregation alive.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-11',
    orderNumber: 11,
    termStartYear: 1827,
    termEndYear: 1828,
    portraitUrl: '/assets/superiors/superior-11.jpg',
    birthYear: 1774,
    deathYear: 1828,
    birthDate: '1774',
    deathDate: '25/10/1828',
    perpetualVowsDate: 'Khoảng 1794',
    ordinationDate: 'Khoảng 1798',
    nationalityCode: 'FR',
    generalAssemblies: [],
    translations: {
      vi: {
        fullName: 'Cha Pierre-Joseph de Wailly, C.M.',
        birthPlace: 'Amiens (miền Bắc nước Pháp)',
        education: 'Triết học và Thần học tại Pháp; phục vụ lâu năm trong công tác tái thiết chủng viện sau Cách mạng Pháp',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 11 (1827–1828). Sau 27 năm bất ổn vì chiến tranh và các cuộc ly tán hậu Cách mạng Pháp (1800–1827, thời kỳ các Cha Tổng Đại Diện điều hành tại Pháp và Ý), Đức Giáo hoàng Lêô XII đã trực tiếp bổ nhiệm Cha Pierre-Joseph de Wailly làm Bề Trên Tổng Quyền năm 1827 nhằm tái lập nền quản trị thống nhất của toàn Tu Hội. Ngài tận tụy kiến thiết lại Nhà Mẹ tại phố Sèvres (Paris) trước khi qua đời đột ngột ngày 25/10/1828.',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. Pierre-Joseph de Wailly, C.M.',
        birthPlace: 'Amiens, Northern France',
        education: 'Philosophy and Theology in France; veteran seminary formator during the post-Revolutionary restoration',
        summaryBio:
          'Eleventh Superior General (1827–1828). After 27 years of post-Revolutionary disruption and Vicars General, Pope Leo XII directly appointed him in 1827 to restore unified governance across the Congregation, laying the groundwork at the new Paris Motherhouse on Rue de Sèvres.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-12',
    orderNumber: 12,
    termStartYear: 1829,
    termEndYear: 1835,
    portraitUrl: '/assets/superiors/superior-12.jpg',
    birthYear: 1757,
    deathYear: 1836,
    birthDate: '04/09/1757',
    deathDate: '25/05/1836',
    perpetualVowsDate: '1776 (Gia nhập Tu Hội tại Paris)',
    ordinationDate: '1780',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        17,
        1829,
        'Paris (Rue de Sèvres)',
        'Bầu Cha Dominique Salhorgne làm Bề Trên Tổng Quyền. Tái lập sự duy nhất của toàn Tu Hội sau thời kỳ phân tán và ban hành các nghị quyết bảo đảm tương lai phát triển của Tu Hội.',
        'Elected Fr. Dominique Salhorgne; restored the formal unity of the Congregation worldwide and adopted foundational statutes for its future.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Dominique Salhorgne, C.M.',
        birthPlace: 'Toul (Lorraine), Pháp',
        education: 'Triết học và Thần học tại Paris; Giáo sư Thần học Luân lý và Giáo luật tại các Đại chủng viện',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 12 (1829–1835). Được bầu tại Tổng Đại Hội XVII (1829) — kỳ Tổng Đại Hội đầu tiên sau 41 năm gián đoạn — ngài đã hàn gắn và tái lập sự hiệp nhất trọn vẹn của toàn Tu Hội. Nhiệm kỳ của ngài ghi dấu hai hồng ân lớn lao của Gia đình Vinh Sơn: Đức Mẹ hiện ra ban Ảnh Phép Lạ cho Thánh nữ Catherine Labouré tại Rue du Bac (1830) và sự ra đời của Hội Thánh Vinh Sơn Phaolô (SSVP, 1833). Vì tuổi cao, ngài xin từ chức tại Tổng Đại Hội XVIII (1835) và qua đời ngày 25/05/1836.',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. Dominique Salhorgne, C.M.',
        birthPlace: 'Toul (Lorraine), France',
        education: 'Philosophy and Theology in Paris; professor of Moral Theology and Canon Law',
        summaryBio:
          'Twelfth Superior General (1829–1835), elected at the first General Assembly held after 41 years of upheaval. His term witnessed the 1830 Miraculous Medal apparitions to St. Catherine Labouré and the 1833 founding of the Society of St. Vincent de Paul. He resigned due to age in 1835 and died on May 25, 1836.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-13',
    orderNumber: 13,
    termStartYear: 1835,
    termEndYear: 1842,
    portraitUrl: '/assets/superiors/superior-13.jpg',
    birthYear: 1796,
    deathYear: 1868,
    birthDate: '04/01/1796',
    deathDate: '1868',
    perpetualVowsDate: 'Khoảng 1820',
    ordinationDate: 'Khoảng 1822',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        18,
        1835,
        'Paris (Rue de Sèvres)',
        'Cha Salhorgne xin từ chức; Tổng Đại Hội bầu Cha Jean-Baptiste Nozo làm Bề Trên Tổng Quyền. Ban hành các nghị quyết về việc giảng đại phúc miễn phí, quy định nhận chức vụ Giáo hội và việc giải tội cho các nữ tu trong tuần đại phúc.',
        'Accepted Fr. Salhorgne’s resignation and elected Fr. Jean-Baptiste Nozo; reaffirmed gratuitous parish missions and norms on ecclesiastical offices.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Jean-Baptiste Nozo, C.M.',
        birthPlace: 'Ablaincourt (Picardie), Pháp',
        education: 'Triết học và Thần học tại Chủng viện Amiens và Paris',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 13 (1835–1842). Dưới nhiệm kỳ của ngài, sứ vụ truyền giáo hải ngoại phát triển mạnh mẽ với việc gửi Thánh Justin de Jacobis sang Ethiopia (1839), đồng hành với thời kỳ tử đạo anh dũng của Thánh Jean-Gabriel Perboyre tại Trung Quốc (1840) và mở rộng các tỉnh dòng tại Hoa Kỳ. Do khủng hoảng quản trị tài chính nội bộ, ngài từ nhiệm năm 1842 và sống ẩn dật cho đến khi qua đời năm 1868.',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. Jean-Baptiste Nozo, C.M.',
        birthPlace: 'Ablaincourt (Picardy), France',
        education: 'Philosophy and Theology in Amiens and Paris',
        summaryBio:
          'Thirteenth Superior General (1835–1842). During his term the Congregation launched the Ethiopian mission under St. Justin de Jacobis (1839), witnessed the martyrdom of St. Jean-Gabriel Perboyre in China (1840), and expanded in the United States. Following an internal governance crisis, he resigned in 1842.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-14',
    orderNumber: 14,
    termStartYear: 1843,
    termEndYear: 1874,
    portraitUrl: '/assets/superiors/superior-14.jpg',
    birthYear: 1801,
    deathYear: 1874,
    birthDate: '10/08/1801',
    deathDate: '12/03/1874',
    perpetualVowsDate: '1822 (Gia nhập Tu Hội 1820)',
    ordinationDate: '24/09/1825',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        19,
        1843,
        'Paris (Rue de Sèvres)',
        'Bầu Cha Jean-Baptiste Étienne làm Bề Trên Tổng Quyền. Chấn chỉnh kỷ luật tài chính (BTTQ không được dùng của cải Tu Hội khi chưa có phép Hội đồng), củng cố đức khó nghèo và sự đồng nhất toàn Tu Hội.',
        'Elected Fr. Jean-Baptiste Étienne; established strict financial accountability, obedience to Visitors, evangelical poverty, and global uniformity.'
      ),
      ga(
        20,
        1849,
        'Paris (Rue de Sèvres)',
        'Loại trừ mọi toan tính sửa đổi Hiến pháp gốc, tránh hoạt động chính trị, phê chuẩn luật riêng cho từng chức vụ và thiết lập chức Giám đốc Sinh viên.',
        'Safeguarded the original Constitutions, forbade political entanglement, codified office directories, and established the Director of Students.'
      ),
      ga(
        21,
        1861,
        'Paris (Rue de Sèvres)',
        'Cha Étienne đọc diễn văn nổi tiếng về tầm quan trọng của các Tổng Đại Hội; nhấn mạnh đào tạo ứng sinh trong Nội Chủng Viện, duyệt bài giảng linh mục trẻ, đồng nhất giờ sinh hoạt và khuyến nghị không sử dụng thuốc lá.',
        'Delivered his landmark address on General Assemblies; strengthened Internal Seminary formation, preaching review, daily schedule uniformity, and abstinence from tobacco.'
      ),
      ga(
        22,
        1867,
        'Paris (Rue de Sèvres)',
        'Hướng dẫn cộng đoàn duy trì đời sống chung khi gặp bách hại hay cách mạng, nộp lợi nhuận chức vụ dân sự về Tu Hội, cổ vũ lòng tôn sùng Cuộc Thương Khó Chúa và giữ gìn tương quan chuẩn mực với các Nữ Tử Bác Ái.',
        'Guided communities under persecution, reinforced poverty on civil stipends, fostered devotion to the Passion of Christ, and clarified relations with the Daughters of Charity.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Jean-Baptiste Étienne, C.M.',
        birthPlace: 'Longeville-en-Barrois (Meuse), Pháp',
        education: 'Triết học và Thần học tại Paris; từng là Tổng Quản lý và Tổng Thư ký Tu Hội trước khi đắc cử',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 14 (1843–1874) — nhà canh tân kiệt xuất được tôn vinh như “Đấng Sáng Lập thứ hai” của Tu Hội Truyền Giáo và Tu Hội Nữ Tử Bác Ái trong thế kỷ XIX. Trong 31 năm lãnh đạo đầy năng lực, ngài đã phục hưng mạnh mẽ linh đạo ban sơ của Thánh Vinh Sơn, nhân rộng gấp nhiều lần số tỉnh dòng và sứ vụ truyền giáo trên cả 5 châu lục, cổ vũ Ảnh Phép Lạ và kiện toàn hệ thống đào tạo thừa sai.',
        pastoralLetters: [
          {
            title: 'Chú Giải về Tinh Thần Ban Sơ của Tu Hội Truyền Giáo',
            year: 1850,
            excerpt:
              'Tái khám phá căn tính nguyên thủy của Thánh Vinh Sơn Phaolô để hồi sinh toàn bộ Tu Hội và Nữ Tử Bác Ái giữa thế kỷ XIX.',
          },
        ],
      },
      en: {
        fullName: 'Fr. Jean-Baptiste Étienne, C.M.',
        birthPlace: 'Longeville-en-Barrois (Meuse), France',
        education: 'Philosophy and Theology in Paris; former Procurator General and Secretary General',
        summaryBio:
          'Fourteenth Superior General (1843–1874), hailed as the “Second Founder” of both the Congregation of the Mission and the Daughters of Charity. Over 31 years he revitalized primitive Vincentian discipline and spearheaded dramatic global missionary expansion across five continents.',
        pastoralLetters: [
          {
            title: 'Notice on the Restoration of the Congregation',
            year: 1850,
            excerpt:
              'Returning to the primitive spirit of St. Vincent de Paul to renew the global Vincentian Family.',
          },
        ],
      },
    },
  },
  {
    id: 'sg-15',
    orderNumber: 15,
    termStartYear: 1874,
    termEndYear: 1878,
    portraitUrl: '/assets/superiors/superior-15.jpg',
    birthYear: 1809,
    deathYear: 1878,
    birthDate: '15/08/1809',
    deathDate: '03/05/1878',
    perpetualVowsDate: '01/11/1851 (Gia nhập Tu Hội 1849)',
    ordinationDate: '07/04/1850',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        23,
        1874,
        'Paris (Rue de Sèvres)',
        'Bầu Cha Eugène Boré làm Bề Trên Tổng Quyền — kỳ Tổng Đại Hội đông đảo đại biểu nhất từ trước đến thời điểm đó. Tập hợp các văn kiện Tòa Thánh, thư chung BTTQ và nghị quyết Đại hội gửi đến các nhà, đồng thời dịch sang tiếng Latinh các quy định liên hệ với Nữ Tử Bác Ái.',
        'Elected Fr. Eugène Boré at the largest General Assembly held to date; compiled papal documents, circular letters, and decrees for all houses, and translated Daughter of Charity norms into Latin.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Eugène Boré, C.M.',
        birthPlace: 'Angers (Maine-et-Loire), Pháp',
        education:
          'Học giả Đông phương học kiệt xuất (thông thạo trên 20 ngôn ngữ, giải nhất Concours Général tại Collège Stanislas, Paris); Giáo sư ngôn ngữ Armenia tại Collège de France trước khi chịu chức linh mục',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 15 (1874–1878). Trước khi gia nhập Tu Hội ở tuổi 40, ngài đã là nhà Đông phương học lừng danh của Viện Hàn lâm Pháp, sáng lập các trường học tại Ba Tư (Iran) và Constantinople. Sau khi lãnh sứ vụ thừa sai, ngài mở rộng đối thoại văn hóa – giáo dục tại Cận Đông, biên tập bộ sưu tập văn kiện Tòa Thánh của Tu Hội và tận tụy phục vụ cho đến khi qua đời năm 1878.',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. Eugène Boré, C.M.',
        birthPlace: 'Angers (Maine-et-Loire), France',
        education:
          'Renowned Orientalist fluent in over 20 languages (Collège Stanislas, Paris); former Chair of Armenian at the Collège de France before priestly ordination',
        summaryBio:
          'Fifteenth Superior General (1874–1878). A brilliant French Orientalist and educator in Persia and Constantinople before joining the Congregation at age 40, he enriched cultural dialogue, higher education in the Middle East, and the archival codification of Congregation decrees.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-16',
    orderNumber: 16,
    termStartYear: 1878,
    termEndYear: 1914,
    portraitUrl: '/assets/superiors/superior-16.jpg',
    birthYear: 1832,
    deathYear: 1915,
    birthDate: '12/01/1832',
    deathDate: '01/05/1915',
    perpetualVowsDate: '1857 (Gia nhập Tu Hội 1855)',
    ordinationDate: '21/05/1859',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        24,
        1878,
        'Paris (Rue de Sèvres)',
        'Bầu Cha Antoine Fiat làm Bề Trên Tổng Quyền. Thúc giục giữ kỷ luật cộng đoàn, giải quyết các vấn đề lương tâm, gia đình, thư từ và thành lập một chủng viện thứ hai tại Pháp ngoài Paris.',
        'Elected Fr. Antoine Fiat; reinforced community discipline and approved opening a second seminary in France outside Paris.'
      ),
      ga(
        25,
        1890,
        'Paris (Rue de Sèvres)',
        'Dâng hiến toàn Tu Hội cho Thánh Tâm Chúa Giêsu (lập lại hằng năm), tán thành mở các tiểu chủng viện, gửi linh mục trẻ sang Rôma học văn bằng Thần học, khuyến khích dịch bút tích Thánh Vinh Sơn ra tiếng địa phương và xúc tiến các án phong thánh.',
        'Consecrated the Congregation to the Sacred Heart of Jesus, approved minor seminaries, sent young priests to Rome for theology degrees, encouraged translating St. Vincent’s writings, and advanced canonization causes.'
      ),
      ga(
        26,
        1902,
        'Paris (Rue de Sèvres)',
        'Họp Đại hội và mừng kỷ niệm 25 năm Cha Antoine Fiat đảm nhận sứ vụ Bề Trên Tổng Quyền, củng cố mạng lưới truyền giáo toàn cầu.',
        'Celebrated Fr. Antoine Fiat’s 25th anniversary as Superior General and consolidated global missionary provinces.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Antoine Fiat, C.M.',
        birthPlace: 'Saint-Pierre-de-Chartreuse (Isère), Pháp',
        education: 'Triết học và Thần học tại Grenoble và Nhà Mẹ Paris; từng phục vụ nhiều năm trong công tác giáo dục và đào tạo',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 16 với nhiệm kỳ dài nhất lịch sử hậu Sáng Lập — 36 năm (1878–1914). Dưới sự dẫn dắt của ngài, Tu Hội dâng hiến cho Thánh Tâm Chúa Giêsu (1890), bùng nổ sứ vụ truyền giáo tại Châu Mỹ Latinh, Á Châu (trong đó có Trung Quốc, Philippines) và Châu Phi, mở trường học thần học tại Rôma cho linh mục trẻ và khởi động tiến trình dịch thuật toàn bộ bút tích Thánh Vinh Sơn.',
        pastoralLetters: [
          {
            title: 'Kinh Dâng Hiến Tu Hội Truyền Giáo cho Thánh Tâm Chúa Giêsu',
            year: 1890,
            excerpt:
              'Xin Thánh Tâm Chúa Giêsu thắp lên ngọn lửa bác ái và bảo vệ toàn thể Tu Hội giữa những thử thách của thế giới hiện đại.',
          },
        ],
      },
      en: {
        fullName: 'Fr. Antoine Fiat, C.M.',
        birthPlace: 'Saint-Pierre-de-Chartreuse (Isère), France',
        education: 'Philosophy and Theology in Grenoble and the Paris Motherhouse',
        summaryBio:
          'Sixteenth Superior General whose 36-year tenure (1878–1914) was the longest since St. Vincent. He consecrated the Congregation to the Sacred Heart (1890), expanded provinces across Latin America, Asia, and Africa, and promoted Roman theological studies and vernacular translations of St. Vincent.',
        pastoralLetters: [
          {
            title: 'Act of Consecration to the Sacred Heart of Jesus',
            year: 1890,
            excerpt:
              'Entrusting the entire Congregation of the Mission to the Sacred Heart for missionary fidelity.',
          },
        ],
      },
    },
  },
  {
    id: 'sg-17',
    orderNumber: 17,
    termStartYear: 1914,
    termEndYear: 1916,
    portraitUrl: '/assets/superiors/superior-17.jpg',
    birthYear: 1854,
    deathYear: 1916,
    birthDate: '17/05/1854',
    deathDate: '24/04/1916',
    perpetualVowsDate: '1875 (Gia nhập Tu Hội 1873)',
    ordinationDate: '1878',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        27,
        1914,
        'Paris (Rue de Sèvres)',
        'Bầu Cha Émile Villette làm Bề Trên Tổng Quyền. Đây là kỳ Tổng Đại Hội ngắn nhất lịch sử (chỉ kéo dài 6 ngày) do Chiến tranh Thế giới thứ nhất bùng nổ (tháng 8/1914).',
        'Elected Fr. Émile Villette in the shortest General Assembly in history—lasting only six days as World War I broke out in August 1914.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Émile Villette, C.M.',
        birthPlace: 'Pháp',
        education: 'Triết học và Thần học tại Paris; từng đảm nhiệm vai trò Giám tỉnh và Tổng Phụ tá trước khi đắc cử',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 17 (1914–1916). Được bầu ngay những ngày đầu Chiến tranh Thế giới thứ nhất bùng nổ (Tổng Đại Hội XXVII chỉ họp 6 ngày), ngài đã cống hiến trọn vẹn sức lực cuối đời để nâng đỡ các linh mục tuyên úy, các Nữ Tử Bác Ái phục vụ thương binh ngoài mặt trận và gìn giữ sợi dây hiệp nhất quốc tế của Tu Hội giữa khói lửa chiến tranh trước khi qua đời năm 1916.',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. Émile Villette, C.M.',
        birthPlace: 'France',
        education: 'Philosophy and Theology in Paris; former Provincial Visitor and Assistant General',
        summaryBio:
          'Seventeenth Superior General (1914–1916), elected during the six-day General Assembly XXVII just as World War I erupted. He devoted his brief tenure to supporting military chaplains, Daughters of Charity caring for the wounded, and international solidarity until his death in 1916.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-18',
    orderNumber: 18,
    termStartYear: 1919,
    termEndYear: 1933,
    portraitUrl: '/assets/superiors/superior-18.jpg',
    birthYear: 1856,
    deathYear: 1933,
    birthDate: '16/09/1856',
    deathDate: '04/03/1933',
    perpetualVowsDate: '1878 (Gia nhập Tu Hội 1876)',
    ordinationDate: '1880',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        28,
        1919,
        'Paris (Rue de Sèvres)',
        'Bầu Cha François Verdier làm Bề Trên Tổng Quyền sau giai đoạn gián đoạn bởi Thế chiến I, khởi động công cuộc tái thiết Tu Hội hậu chiến.',
        'Elected Fr. François Verdier following World War I to lead post-war reconstruction and missionary renewal.'
      ),
      ga(
        29,
        1931,
        'Paris (Rue de Sèvres)',
        'Đưa ra 35 nghị quyết quan trọng và tiến hành xét duyệt lại Hiến Pháp và Quy Chế Tu Hội cho phù hợp với Bộ Giáo luật 1917.',
        'Issued 35 decrees and revised the Constitutions and Statutes to harmonize with the 1917 Code of Canon Law.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha François Verdier, C.M.',
        birthPlace: 'Cantal (Auvergne), Pháp',
        education: 'Triết học và Thần học tại Paris; Giáo sư Thần học và từng là Bề Trên Đại chủng viện',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 18 (1919–1933). Ngài dẫn dắt toàn Tu Hội hồi sinh mạnh mẽ sau Thế chiến I, long trọng cử hành Đại lễ kỷ niệm 300 năm thành lập Tu Hội Truyền Giáo (1625–1925), hết lòng bảo trợ công trình biên khảo kinh điển 14 tập bút tích Thánh Vinh Sơn của Cha Pierre Coste (1920–1925) và chỉ đạo cập nhật Hiến Pháp theo Bộ Giáo luật 1917.',
        pastoralLetters: [
          {
            title: 'Thư Chung Kỷ Niệm 300 Năm Thành Lập Tu Hội Truyền Giáo (1625–1925)',
            year: 1925,
            excerpt:
              'Tạ ơn ba thế kỷ trung thành với sứ vụ rao giảng Tin Mừng cho người nghèo và đào tạo giáo sĩ.',
          },
        ],
      },
      en: {
        fullName: 'Fr. François Verdier, C.M.',
        birthPlace: 'Cantal (Auvergne), France',
        education: 'Philosophy and Theology in Paris; professor of theology and major seminary superior',
        summaryBio:
          'Eighteenth Superior General (1919–1933). He oversaw the post-WWI rebuilding of the Congregation, led the 300th Anniversary celebrations (1925), championed Pierre Coste’s landmark 14-volume critical edition of St. Vincent’s works, and aligned the Constitutions with the 1917 Code of Canon Law.',
        pastoralLetters: [
          {
            title: 'Circular on the Tercentenary of the Congregation (1625–1925)',
            year: 1925,
            excerpt:
              'Giving thanks for three centuries of evangelizing the poor and forming clergy.',
          },
        ],
      },
    },
  },
  {
    id: 'sg-19',
    orderNumber: 19,
    termStartYear: 1933,
    termEndYear: 1939,
    portraitUrl: '/assets/superiors/superior-19.jpg',
    birthYear: 1870,
    deathYear: 1939,
    birthDate: '15/12/1870',
    deathDate: '19/04/1939',
    perpetualVowsDate: '1892 (Gia nhập Tu Hội 1890)',
    ordinationDate: '08/06/1895',
    nationalityCode: 'FR',
    generalAssemblies: [
      ga(
        30,
        1933,
        'Paris (Rue de Sèvres)',
        'Bầu Cha Charles Souvay làm Bề Trên Tổng Quyền thứ 19. Ngài kế tục công cuộc củng cố học thuật, đào tạo chủng viện và mở rộng sứ vụ quốc tế.',
        'Elected Fr. Charles Souvay as 19th Superior General, strengthening biblical scholarship, seminary formation, and global missionary coordination.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Charles Souvay, C.M.',
        birthPlace: 'Saulxures-sur-Moselotte (Vosges), Pháp',
        education:
          'Tiến sĩ Thần học và Tiến sĩ Kinh Thánh tại Rôma (học giả Kinh Thánh xuất sắc, từng là Giáo sư và Viện trưởng Chủng viện Kenrick tại St. Louis, Hoa Kỳ)',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 19 (1933–1939). Là học giả Kinh Thánh danh tiếng từng phục vụ nhiều năm tại Hoa Kỳ trước khi được bầu về Nhà Mẹ Paris, ngài là vị Bề Trên Tổng Quyền người Pháp cuối cùng trong thế kỷ XX. Dưới nhiệm kỳ của ngài, Thánh nữ Louise de Marillac được Đức Giáo hoàng Piô XI tuyên phong Hiển Thánh (11/03/1934). Sau khi ngài qua đời năm 1939, Chiến tranh Thế giới thứ hai bùng nổ khiến Tổng Đại Hội phải tạm hoãn đến năm 1947 (Cha Édouard Robert đảm nhiệm vai trò Tổng Đại Diện suốt thời chiến).',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. Charles Souvay, C.M.',
        birthPlace: 'Saulxures-sur-Moselotte (Vosges), France',
        education:
          'Doctorates in Sacred Theology and Sacred Scripture in Rome; renowned Scripture scholar and former Rector of Kenrick Seminary (St. Louis, USA)',
        summaryBio:
          'Nineteenth Superior General (1933–1939), a distinguished Scripture scholar who had served extensively in the United States. His tenure saw the canonization of St. Louise de Marillac in 1934. Following his death in 1939, World War II delayed the next General Assembly until 1947.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-20',
    orderNumber: 20,
    termStartYear: 1947,
    termEndYear: 1968,
    portraitUrl: '/assets/superiors/superior-20.jpg',
    birthYear: 1895,
    deathYear: 1982,
    birthDate: '07/05/1895',
    deathDate: '10/08/1982',
    perpetualVowsDate: '11/06/1915',
    ordinationDate: '08/06/1919',
    nationalityCode: 'US',
    generalAssemblies: [
      ga(
        31,
        1947,
        'Paris (Rue de Sèvres)',
        'Bầu Cha William Slattery làm Bề Trên Tổng Quyền người Hoa Kỳ đầu tiên. Duyệt xét Hiến Pháp phù hợp Bộ Giáo luật 1917 (Tòa Thánh phê chuẩn và ban hành năm 1954). Dịp này, Chân phước Catherine Labouré được tuyên phong Hiển Thánh (27/07/1947).',
        'Elected Fr. William Slattery, the first American Superior General; revised the Constitutions (promulgated 1954) as St. Catherine Labouré was canonized (July 27, 1947).'
      ),
      ga(
        32,
        1955,
        'Paris (Rue de Sèvres)',
        'Thảo luận sâu rộng về việc tuân giữ Hiến Pháp, các lời khấn — đặc biệt đức khó nghèo — công tác đào tạo ứng sinh và đổi mới việc quản trị.',
        'Focused on faithful observance of the Constitutions, the vow of poverty, candidate formation, and governance.'
      ),
      ga(
        33,
        1963,
        'Rôma',
        'Lần đầu tiên trong lịch sử Tổng Đại Hội họp tại Rôma. Cứu xét và phê chuẩn thỉnh nguyện các tỉnh dòng về kỷ luật đời sống, hoạt động tông đồ và chương trình đào tạo của Tu Hội.',
        'First General Assembly ever held in Rome; reviewed provincial petitions on community life, apostolic discipline, and formation programs.'
      ),
      ga(
        34,
        1968,
        'Rôma (Khóa I)',
        'Khởi động tiến trình thích nghi Hiến Pháp và Nội Quy Tu Hội theo đúng giáo huấn và chỉ thị canh tân của Công đồng Vaticanô II.',
        'Opened the First Session of the post-conciliar Assembly to renew the Constitutions and Statutes in the spirit of Vatican II.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha William M. Slattery, C.M.',
        birthPlace: 'Baltimore, Maryland, Hoa Kỳ',
        education:
          'Chủng viện Thánh Vinh Sơn (Germantown, Philadelphia); Tiến sĩ Thần học (S.T.D.) tại Đại học Giáo hoàng Thánh Tôma Aquinô (Angelicum), Rôma',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 20 (1947–1968) và là vị Bề Trên Tổng Quyền đầu tiên không phải người Pháp trong lịch sử Tu Hội. Ngài là Nghị phụ tham dự trọn vẹn Công đồng Vaticanô II, quyết định dời trụ sở Tổng Công Quyền từ Paris về Rôma (1963), chứng kiến lễ phong Hiển Thánh cho Thánh nữ Catherine Labouré (1947), đồng thời khởi xướng hành trình canh tân hậu Công đồng trước khi mãn nhiệm năm 1968.',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. William M. Slattery, C.M.',
        birthPlace: 'Baltimore, Maryland, USA',
        education:
          'St. Vincent’s Seminary (Germantown, Philadelphia); Doctor of Sacred Theology (S.T.D.) from the Pontifical University of St. Thomas Aquinas (Angelicum), Rome',
        summaryBio:
          'Twentieth Superior General (1947–1968) and the first non-French leader of the Congregation. A Council Father at Vatican II, he relocated the General Curia from Paris to Rome (1963), witnessed St. Catherine Labouré’s canonization (1947), and launched post-conciliar renewal.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-21',
    orderNumber: 21,
    termStartYear: 1968,
    termEndYear: 1980,
    portraitUrl: '/assets/superiors/superior-21.jpg',
    birthYear: 1909,
    deathYear: 1996,
    birthDate: '05/02/1909',
    deathDate: '01/04/1996',
    perpetualVowsDate: '1930 (Gia nhập Tu Hội 1928)',
    ordinationDate: '29/05/1935',
    nationalityCode: 'US',
    generalAssemblies: [
      ga(
        34,
        1969,
        'Rôma (Khóa II)',
        'Bầu Cha James Richardson làm Bề Trên Tổng Quyền (được bầu năm 1968 và tiếp tục chủ tọa Khóa II năm 1969), thúc đẩy công cuộc canh tân Hiến Pháp hậu Công đồng Vaticanô II.',
        'Continued the Second Session of GA XXXIV under newly elected Fr. James Richardson to implement Vatican II renewal of the Constitutions.',
        { viSession: 'Khóa II (1968–1969)', enSession: 'Session II (1968–1969)' }
      ),
      ga(
        35,
        1974,
        'Rôma',
        'Tái bầu Cha James Richardson làm Bề Trên Tổng Quyền nhiệm kỳ II (từ giai đoạn này áp dụng cơ chế nhiệm kỳ 6 năm). Đưa ra những tuyên ngôn suy gẫm lại hành trình của Thánh Vinh Sơn để tái hiện đoàn sủng giữa thời đại mới.',
        'Re-elected Fr. James Richardson for a second six-year term; issued declarations revisiting St. Vincent’s itinerary to incarnate the charism in the modern world.'
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha James W. Richardson, C.M.',
        birthPlace: 'Dallas, Texas, Hoa Kỳ',
        education:
          'Chủng viện Thánh Tôma (Denver) và Đại học St. Mary’s of the Barrens (Perryville, Missouri); Tiến sĩ Giáo luật (J.C.D.) tại Đại học Giáo hoàng Angelicum, Rôma',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 21 (1968–1980). Ngài khéo léo dẫn dắt toàn Tu Hội vượt qua giai đoạn chuyển giao đầy biến động hậu Công đồng Vaticanô II, kiên trì xây dựng dự thảo Hiến Pháp canh tân lấy trọng tâm là “Theo Đức Kitô rao giảng Tin Mừng cho người nghèo” và thực thi cơ chế nhiệm kỳ 6 năm thay cho nhiệm kỳ trọn đời trước đây.',
        pastoralLetters: [],
      },
      en: {
        fullName: 'Fr. James W. Richardson, C.M.',
        birthPlace: 'Dallas, Texas, USA',
        education:
          'St. Thomas Seminary (Denver) & St. Mary’s of the Barrens (Perryville, Missouri); Doctor of Canon Law (J.C.D.), Angelicum, Rome',
        summaryBio:
          'Twenty-first Superior General (1968–1980) who wisely guided the Congregation through the post-Vatican II transition, shaping the renewed Constitutions around “Following Christ the Evangelizer of the Poor” and inaugurating six-year renewable terms.',
        pastoralLetters: [],
      },
    },
  },
  {
    id: 'sg-22',
    orderNumber: 22,
    termStartYear: 1980,
    termEndYear: 1992,
    portraitUrl: '/assets/superiors/superior-22.jpg',
    birthYear: 1926,
    deathYear: 2015,
    birthDate: '28/07/1926',
    deathDate: '24/12/2015',
    perpetualVowsDate: '1945 (Gia nhập Tỉnh dòng Ireland 1943)',
    ordinationDate: '25/05/1952',
    nationalityCode: 'IE',
    generalAssemblies: [
      ga(
        36,
        1980,
        'Rôma',
        'Bầu Cha Richard McCullen làm Bề Trên Tổng Quyền. Hoàn tất và thông qua toàn bộ bản Hiến Pháp và Quy Chế mới năm 1980 — được Tòa Thánh phê chuẩn ngày 29/06/1984, công bố ngày 27/09/1984 và chính thức có hiệu lực từ 25/01/1985.',
        'Elected Fr. Richard McCullen; completed and approved the new 1980 Constitutions and Statutes (approved by the Holy See June 29, 1984; promulgated September 27, 1984; effective January 25, 1985).'
      ),
      ga(
        37,
        1986,
        'Rôma',
        'Tái bầu Cha Richard McCullen nhiệm kỳ II. Đề ra các đường hướng hành động cụ thể trên ba lĩnh vực trọng tâm: rao giảng Tin Mừng cho người nghèo, đời sống cộng đoàn và huấn luyện thừa sai.',
        'Re-elected Fr. Richard McCullen for a second term; established concrete action lines for evangelization of the poor, community for mission, and missionary formation.',
        {
          viTheme: 'Loan báo Tin Mừng cho người nghèo, sống cộng đoàn vì sứ mạng và huấn luyện để thi hành sứ mạng',
          enTheme: 'Evangelization of the Poor, Community for Mission, and Formation for Mission',
        }
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Richard McCullen, C.M.',
        birthPlace: 'Drogheda (County Louth), Ireland',
        education:
          'Cao đẳng Castleknock và Đại học Quốc gia Ireland (Dublin); Tiến sĩ Giáo luật (D.C.L.) tại Đại học Giáo hoàng Thánh Tôma Aquinô (Angelicum), Rôma (1956)',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 22 (1980–1992) và là vị Bề Trên Tổng Quyền người Ireland đầu tiên. Dưới nhiệm kỳ của ngài, bản Hiến Pháp và Quy Chế hiện hành của Tu Hội Truyền Giáo được hoàn tất và Tòa Thánh châu phê năm 1984 (hiệu lực từ 25/01/1985). Ngài được nhớ đến với chiều sâu cầu nguyện, những bức thư mục vụ sâu sắc và nỗ lực gắn kết toàn cầu các nhánh Gia đình Vinh Sơn.',
        pastoralLetters: [
          {
            title: 'Thư Công Bố Hiến Pháp và Quy Chế Mới của Tu Hội Truyền Giáo',
            year: 1984,
            excerpt:
              'Công bố ngày 27/09/1984 (Lễ Thánh Vinh Sơn) và chính thức có hiệu lực ngày 25/01/1985 — hiến chương sống động cho thời đại hậu Công đồng.',
          },
        ],
      },
      en: {
        fullName: 'Fr. Richard McCullen, C.M.',
        birthPlace: 'Drogheda (County Louth), Ireland',
        education:
          'Castleknock College & University College Dublin; Doctor of Canon Law (D.C.L.), Pontifical University of St. Thomas Aquinas (Angelicum), Rome (1956)',
        summaryBio:
          'Twenty-second Superior General (1980–1992) and the first Irish leader of the Congregation. He oversaw the papal approval (1984) and promulgation of the definitive Constitutions and Statutes (effective January 25, 1985) and inspired deep contemplative missionary fidelity.',
        pastoralLetters: [
          {
            title: 'Promulgation of the New Constitutions and Statutes',
            year: 1984,
            excerpt:
              'Promulgated on September 27, 1984 and effective January 25, 1985 as the living charter of post-conciliar Vincentian mission.',
          },
        ],
      },
    },
  },
  {
    id: 'sg-23',
    orderNumber: 23,
    termStartYear: 1992,
    termEndYear: 2004,
    portraitUrl: '/assets/superiors/superior-23.jpg',
    birthYear: 1939,
    birthDate: '06/05/1939',
    perpetualVowsDate: '1960 (Gia nhập Tỉnh dòng Miền Đông Hoa Kỳ 1957)',
    ordinationDate: '28/05/1966',
    nationalityCode: 'US',
    generalAssemblies: [
      ga(
        38,
        1992,
        'Rôma',
        'Bầu Cha Robert P. Maloney làm Bề Trên Tổng Quyền thứ 23, kêu gọi đổi mới cá nhân và cộng đoàn cho công cuộc Tân Phúc Âm Hóa.',
        'Elected Fr. Robert P. Maloney as 23rd Superior General, calling for personal and communal renewal for the New Evangelization.',
        {
          viTheme: 'Tân Phúc Âm Hóa, con người mới, cộng đoàn mới',
          enTheme: 'New Evangelization, New Men, New Communities',
        }
      ),
      ga(
        39,
        1998,
        'Rôma',
        'Tái bầu Cha Robert P. Maloney nhiệm kỳ II, nhấn mạnh sự cộng tác toàn cầu giữa tất cả các nhánh trong Gia đình Vinh Sơn bước vào thiên niên kỷ thứ ba.',
        'Re-elected Fr. Robert P. Maloney for a second term, mobilizing worldwide collaboration across the entire Vincentian Family for the third millennium.',
        {
          viTheme: 'Gia đình Vinh Sơn trên thế giới và những thách đố của việc truyền giáo trong thiên niên kỷ thứ 3',
          enTheme: 'The Worldwide Vincentian Family and the Challenges of the Mission in the Third Millennium',
        }
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Robert P. Maloney, C.M.',
        birthPlace: 'Brooklyn, New York, Hoa Kỳ',
        education:
          'Trung học St. John’s Preparatory School; Chủng viện Mary Immaculate (Northampton, Pennsylvania); Tiến sĩ Thần học Luân lý tại Đại học Công giáo Hoa Kỳ (CUA, Washington D.C.)',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 23 (1992–2004). Là nhà thần học luân lý và tác giả lỗi lạc của nhiều tác phẩm kinh điển về linh đạo Vinh Sơn hiện đại, ngài đã kiến tạo phong trào cộng tác quốc tế chặt chẽ giữa tất cả các nhánh Gia đình Vinh Sơn (CM, DC, SSVP, AIC, JMV...), mở rộng các Miền Truyền Giáo Quốc Tế (International Missions) tại châu Á, châu Phi và Đông Âu, đồng thời thành lập Văn phòng Đại diện Vinh Sơn tại Liên Hiệp Quốc.',
        pastoralLetters: [
          {
            title: 'Con Đường Thánh Vinh Sơn Hôm Nay (The Way of Vincent de Paul)',
            year: 1998,
            excerpt:
              'Khắc họa linh đạo Vinh Sơn đương đại qua năm nhân đức đặc trưng và sự hiệp thông rộng mở của toàn thể Gia đình Vinh Sơn.',
          },
        ],
      },
      en: {
        fullName: 'Fr. Robert P. Maloney, C.M.',
        birthPlace: 'Brooklyn, New York, USA',
        education:
          'St. John’s Preparatory School; Mary Immaculate Seminary (Northampton, PA); Doctorate in Moral Theology (S.T.D.), Catholic University of America, Washington, D.C.',
        summaryBio:
          'Twenty-third Superior General (1992–2004). A prolific scholar of contemporary Vincentian spirituality, he forged structured global collaboration across all branches of the Vincentian Family, launched International Missions across Asia, Africa, and Eastern Europe, and established Vincentian NGO representation at the United Nations.',
        pastoralLetters: [
          {
            title: 'The Way of Vincent de Paul',
            year: 1998,
            excerpt:
              'A contemporary synthesis of Vincentian spirituality and global collaboration entering the third millennium.',
          },
        ],
      },
    },
  },
  {
    id: 'sg-24',
    orderNumber: 24,
    termStartYear: 2004,
    termEndYear: 2016,
    portraitUrl: '/assets/superiors/superior-24.jpg',
    birthYear: 1953,
    birthDate: '08/10/1953',
    perpetualVowsDate: '08/08/1973 (Gia nhập Tu Hội 1973)',
    ordinationDate: '24/05/1980',
    nationalityCode: 'US',
    generalAssemblies: [
      ga(
        40,
        2004,
        'Rôma',
        'Bầu Cha G. Gregory Gay làm Bề Trên Tổng Quyền thứ 24, lượng giá căn tính Vinh Sơn dưới ánh sáng Hiến Pháp và đáp ứng các thách đố nghèo đói toàn cầu.',
        'Elected Fr. G. Gregory Gay as 24th Superior General, evaluating Vincentian identity and contemporary challenges in light of the Constitutions.',
        {
          viTheme: 'Căn tính Vinh Sơn của chúng ta ngày nay dưới ánh sáng của Hiến Pháp, lượng giá và thách đố',
          enTheme: 'Our Vincentian Identity Today in Light of the Constitutions: Evaluation and Challenges',
        }
      ),
      ga(
        41,
        2010,
        'Paris',
        'Tái bầu Cha G. Gregory Gay nhiệm kỳ II (kỷ niệm 350 năm ngày qua đời của Thánh Vinh Sơn và Thánh nữ Louise de Marillac), kêu gọi lòng trung thành sáng tạo trong sứ vụ.',
        'Re-elected Fr. G. Gregory Gay in Paris during the 350th Anniversary of the deaths of St. Vincent and St. Louise, emphasizing creative fidelity in mission.',
        {
          viTheme: 'Trung thành sáng tạo trong sứ vụ',
          enTheme: 'Creative Fidelity to the Mission',
        }
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha G. Gregory Gay, C.M.',
        birthPlace: 'Baltimore, Maryland, Hoa Kỳ',
        education:
          'Trung học John Carroll (Bel Air, Maryland); Thạc sĩ Thần học Mục vụ (M.Div.) và Thạc sĩ Thần học (M.Th.) tại Chủng viện Mary Immaculate (Northampton, Pennsylvania)',
        summaryBio:
          'Bề Trên Tổng Quyền thứ 24 (2004–2016). Trước khi đắc cử, ngài gắn bó nhiều năm với sứ vụ truyền giáo cho người nghèo tại Panama (Tỉnh dòng Trung Mỹ). Trong 12 năm lãnh đạo, ngài đẩy mạnh chiến lược “Thay đổi có hệ thống” (Systemic Change) giúp người nghèo tự vươn lên thoát nghèo bền vững, chủ sự Năm Thánh 350 năm (2010), và tái cấu trúc nhiều tỉnh dòng trên thế giới theo hướng liên kết quốc tế.',
        pastoralLetters: [
          {
            title: 'Thay Đổi Có Hệ Thống & Lòng Trung Thành Sáng Tạo',
            year: 2010,
            excerpt:
              'Không chỉ cứu trợ khẩn cấp mà còn đồng hành với người nghèo thay đổi tận gốc những cơ cấu gây ra đói nghèo.',
          },
        ],
      },
      en: {
        fullName: 'Fr. G. Gregory Gay, C.M.',
        birthPlace: 'Baltimore, Maryland, USA',
        education:
          'John Carroll High School (Bel Air, MD); Master of Divinity (M.Div.) and Master of Theology (M.Th.), Mary Immaculate Seminary (Northampton, PA)',
        summaryBio:
          'Twenty-fourth Superior General (2004–2016). Having served extensively among the poor in Panama, he championed Systemic Change for sustainable poverty eradication, led the 350th Anniversary Jubilee (2010), and promoted international reconfiguration of provinces.',
        pastoralLetters: [
          {
            title: 'Systemic Change and Creative Fidelity',
            year: 2010,
            excerpt:
              'Accompanying the poor not only with immediate relief but by transforming the root structures of poverty.',
          },
        ],
      },
    },
  },
  {
    id: 'sg-25',
    orderNumber: 25,
    termStartYear: 2016,
    termEndYear: null,
    isCurrent: true,
    portraitUrl: '/assets/superiors/superior-25.jpg',
    birthYear: 1959,
    deathYear: undefined,
    birthDate: '09/05/1959',
    perpetualVowsDate: '08/04/1982',
    ordinationDate: '29/06/1983',
    nationalityCode: 'SI / AR',
    generalAssemblies: [
      ga(
        42,
        2016,
        'Chicago (Hoa Kỳ)',
        'Bầu Cha Tomaž Mavrič, C.M. làm Bề Trên Tổng Quyền thứ 25 (05/07/2016). Khởi xướng Đại lễ 400 năm Đoàn sủng Vinh Sơn (1617–2017) và Chiến dịch Toàn cầu Liên minh Gia đình Vinh Sơn cho Người Vô Gia Cư (FHA — Chiến dịch 13 Ngôi Nhà).',
        'Elected Fr. Tomaž Mavrič, C.M. as 25th Superior General (July 5, 2016); inaugurated the 400th Anniversary of the Vincentian Charism (1617–2017) and the FamVin Homeless Alliance (“13 Houses” Campaign).',
        {
          viTheme: 'Bốn trăm năm trung thành với đoàn sủng và Tân Phúc Âm Hóa',
          enTheme: '400 Years of Fidelity to the Charism and New Evangelization',
        }
      ),
      ga(
        43,
        2022,
        'Rôma (Ý)',
        'Tái bầu Cha Tomaž Mavrič, C.M. làm Bề Trên Tổng Quyền nhiệm kỳ II (2022–2028) vào tháng 07/2022. Định hướng toàn Tu Hội mừng Năm Thánh 400 năm thành lập Tu Hội Truyền Giáo (25/01/1625 – 25/01/2025) và bước vào thế kỷ thứ V với tinh thần hiệp hành, sáng tạo và phục vụ người nghèo.',
        'Re-elected Fr. Tomaž Mavrič, C.M. for a second six-year term (2022–2028) in July 2022, guiding the Fourth Centenary of the Congregation (1625–2025) and launching its fifth century in a synodal spirit.',
        {
          viTheme: 'Sinh động hóa căn tính của chúng ta trong đầu thế kỷ thứ V của Tu Hội Truyền Giáo',
          enTheme: 'Revitalizing Our Identity at the Beginning of the 5th Century of the Congregation of the Mission',
        }
      ),
    ],
    translations: {
      vi: {
        fullName: 'Cha Tomaž Mavrič, C.M.',
        birthPlace: 'Buenos Aires, Argentina (gốc Slovenia)',
        education:
          'Trung học Colegio María Reina (Buenos Aires); Triết học và Thần học tại Khoa Thần học Ljubljana, Slovenia (1977–1983); thông thạo nhiều ngôn ngữ (Slovenia, Tây Ban Nha, Anh, Nga, Ý)',
        summaryBio:
          'Đương kim Bề Trên Tổng Quyền thứ 25 của Tu Hội Truyền Giáo (đắc cử ngày 05/07/2016 tại Chicago và tái đắc cử nhiệm kỳ II 2022–2028 tại Tổng Đại Hội XLIII ở Rôma, tháng 07/2022). Sinh trưởng trong một gia đình Công giáo Slovenia tại Buenos Aires, ngài từng phục vụ mục vụ và truyền giáo quốc tế tại Canada, Slovenia, Slovakia, Nga, Ireland và Ukraine (làm Bề Trên Phó Tỉnh Thánh Cyrillô & Mêtôđiô). Ngài đã phát động Chiến dịch Toàn cầu “13 Ngôi Nhà” giúp người vô gia cư (FHA), cổ vũ “Toàn cầu hóa Đức Ái” và dẫn dắt toàn Gia đình Vinh Sơn long trọng cử hành Năm Thánh 400 năm thành lập Tu Hội Truyền Giáo (1625–2025).',
        pastoralLetters: [
          {
            title: 'Toàn Cầu Hóa Đức Ái — 400 Năm Đoàn Sủng Vinh Sơn (1617–2017)',
            year: 2017,
            excerpt:
              'Mỗi thành viên Gia đình Vinh Sơn được mời gọi mang trái tim Thánh Vinh Sơn đến với người vô gia cư và những vùng ngoại biên bị lãng quên.',
          },
          {
            title: 'Năm Thánh 400 Năm Thành Lập Tu Hội Truyền Giáo (1625–2025)',
            year: 2025,
            excerpt:
              'Sinh động hóa căn tính thừa sai Vinh Sơn khi bước vào thế kỷ thứ V: “Mặc lấy tinh thần Đức Kitô” để đồng hành hiệp hành cùng người nghèo.',
          },
        ],
      },
      en: {
        fullName: 'Fr. Tomaž Mavrič, C.M.',
        birthPlace: 'Buenos Aires, Argentina (Slovenian heritage)',
        education:
          'Colegio María Reina (Buenos Aires); Philosophy and Theology at the Faculty of Theology, University of Ljubljana, Slovenia (1977–1983); multilingual (Slovenian, Spanish, English, Russian, Italian)',
        summaryBio:
          'Incumbent 25th Superior General of the Congregation of the Mission (elected July 5, 2016 at GA XLII in Chicago and re-elected in July 2022 at GA XLIII in Rome for a second term, 2022–2028). Born to a Slovenian family in Buenos Aires, he ministered internationally in Canada, Slovenia, Slovakia, Russia, Ireland, and Ukraine (Vice-Province of Sts. Cyril and Methodius). He launched the global FamVin Homeless Alliance (“13 Houses” Campaign), championed the “Globalization of Charity,” and led the Fourth Centenary of the Congregation of the Mission (1625–2025).',
        pastoralLetters: [
          {
            title: 'Globalization of Charity — 400th Anniversary of the Charism (1617–2017)',
            year: 2017,
            excerpt:
              'Calling every branch of the Vincentian Family to respond creatively to global homelessness and forgotten peripheries.',
          },
          {
            title: 'Fourth Centenary of the Congregation of the Mission (1625–2025)',
            year: 2025,
            excerpt:
              'Revitalizing our missionary identity at the dawn of the fifth century: putting on the Spirit of Christ in synodal solidarity with the poor.',
          },
        ],
      },
    },
  },
];
