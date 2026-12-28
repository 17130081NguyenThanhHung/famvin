export type RomanSaintBioLocale = 'vi' | 'en' | 'fr' | 'es' | 'it';

export interface RomanSaintBioEntry {
  slug: string;
  mmdd?: string;
  fullNameVi: string;
  fullNameEn: string;
  fullNameByLang?: Partial<Record<RomanSaintBioLocale, string>>;
  titleVi: string;
  titleEn: string;
  titleByLang?: Partial<Record<RomanSaintBioLocale, string>>;
  lifeSpan?: string;
  shortBioVi: string;
  shortBioEn: string;
  shortBioByLang?: Partial<Record<RomanSaintBioLocale, string>>;
  fullBioVi: string[];
  fullBioEn: string[];
  fullBioByLang?: Partial<Record<RomanSaintBioLocale, string[]>>;
  quoteVi?: string;
  quoteEn?: string;
  quoteByLang?: Partial<Record<RomanSaintBioLocale, string>>;
}

export interface ResolvedRomanSaintBio {
  fullName: string;
  title: string;
  shortBio: string;
  fullBio: string[];
  quote?: string;
}

export function resolveLocalizedRomanSaintBio(
  entry: RomanSaintBioEntry,
  lang: string
): ResolvedRomanSaintBio {
  const normalized = (lang || 'vi').trim().toLowerCase() as RomanSaintBioLocale;
  const isVi = normalized === 'vi';
  return {
    fullName:
      entry.fullNameByLang?.[normalized] ??
      (isVi ? entry.fullNameVi : entry.fullNameEn),
    title:
      entry.titleByLang?.[normalized] ??
      (isVi ? entry.titleVi : entry.titleEn),
    shortBio:
      entry.shortBioByLang?.[normalized] ??
      (isVi ? entry.shortBioVi : entry.shortBioEn),
    fullBio:
      entry.fullBioByLang?.[normalized] ??
      (isVi ? entry.fullBioVi : entry.fullBioEn),
    quote:
      entry.quoteByLang?.[normalized] ??
      (isVi ? entry.quoteVi : entry.quoteEn),
  };
}

const ROMAN_SAINTS_BIOS: RomanSaintBioEntry[] = [
  {
    slug: 'st-john-of-the-cross',
    mmdd: '12-14',
    fullNameVi: 'Thánh Gioan Thánh Giá',
    fullNameEn: 'Saint John of the Cross',
    titleVi: 'Linh mục, Tiến sĩ Hội Thánh',
    titleEn: 'Priest and Doctor of the Church',
    lifeSpan: '1542 – 1591',
    shortBioVi:
      'Sinh tại Fontiveros (Tây Ban Nha) năm 1542, Thánh Gioan Thánh Giá gia nhập dòng Cát-minh và cùng Thánh nữ Tê-rê-xa Á-vi-la thực hiện công cuộc cải tổ dòng Cát-minh nhặt phép. Ngài là bậc thầy thần bí lỗi lạc của Hội Thánh qua các tác phẩm bất hủ như Đêm Tối Tâm Hồn và Lên Núi Cát-minh.',
    shortBioEn:
      'Born in Fontiveros, Spain in 1542, St. John of the Cross joined the Carmelites and collaborated with St. Teresa of Ávila in reforming the Order. Celebrated as the Mystical Doctor, he wrote spiritual classics including Dark Night of the Soul and Ascent of Mount Carmel.',
    fullBioVi: [
      'Thánh Gioan Thánh Giá (Juan de Yepes y Álvarez) sinh năm 1542 tại Fontiveros, nước Tây Ban Nha, trong một gia đình nghèo khó nhưng đầy lòng đạo đức. Chịu ảnh hưởng sâu sắc từ mẫu gương kiên nhẫn của thân mẫu, ngay từ thuở thiếu niên ngài đã vừa làm việc vừa chăm sóc bệnh nhân tại nhà thương.',
      'Sau khi khấn dòng Cát-minh và chịu chức linh mục năm 1567, ngài gặp gỡ Thánh nữ Tê-rê-xa Á-vi-la và trở thành người cộng tác đắc lực trong công cuộc canh tân đời sống chiêm niệm của dòng Cát-minh nhặt phép. Vì lòng trung thành với lý tưởng khó nghèo và chiêm niệm nguyên thủy, ngài từng chịu hiểu lầm, bách hại và bị giam cầm khắc nghiệt suốt chín tháng tại Toledo.',
      'Chính trong ngục tối ấy, những vần thơ thần bí tuyệt tác nhất của ngài đã ra đời, mở ra kho tàng linh đạo sâu thẳm qua các tác phẩm: Lên Núi Cát-minh, Đêm Tối Tâm Hồn, Khúc Ca Linh Hồn và Ngọn Lửa Tình Yêu Sống Động. Ngài qua đời ngày 14 tháng 12 năm 1591 tại Úbeda, được Đức Giáo Hoàng Piô XI tôn phong Tiến sĩ Hội Thánh (Tiến sĩ Thần Bí) năm 1926.',
    ],
    fullBioEn: [
      'Born Juan de Yepes y Álvarez in 1542 in Fontiveros, Spain, John grew up in poverty and early on learned compassion while serving the sick in a hospital.',
      'Ordained a Carmelite priest in 1567, he met St. Teresa of Ávila and spearheaded the reform of the Discalced Carmelites. Enduring harsh opposition and nine months of solitary imprisonment in Toledo, he composed his most sublime mystical poetry in the darkness of his cell.',
      'His prose commentaries — Ascent of Mount Carmel, Dark Night of the Soul, Spiritual Canticle, and Living Flame of Love — remain pillars of Catholic mysticism. He died on December 14, 1591, and was declared a Doctor of the Church in 1926.',
    ],
    quoteVi: 'Vào buổi hoàng hôn của cuộc đời, chúng ta sẽ bị xét xử về tình yêu.',
    quoteEn: 'At the evening of life, we shall be judged on our love.',
  },
  {
    slug: 'st-lucy',
    mmdd: '12-13',
    fullNameVi: 'Thánh nữ Lu-ci-a',
    fullNameEn: 'Saint Lucy',
    titleVi: 'Trinh nữ, Tử đạo',
    titleEn: 'Virgin and Martyr',
    lifeSpan: 'khoảng 283 – 304',
    shortBioVi:
      'Sinh tại thành Xy-ra-cu-xa (Ý), Thánh nữ Lu-ci-a đã hiến dâng trọn đời cho Đức Ki-tô, phân phát gia tài cho người nghèo và anh dũng chịu tử đạo dưới triều hoàng đế Đi-ô-clê-ti-a-nô khoảng năm 304. Tên thánh nữ được ghi nhớ trang trọng trong Kinh Nguyện Thánh Thể I.',
    shortBioEn:
      'Born in Syracuse, Sicily, St. Lucy consecrated her life to Christ, distributed her wealth to the poor, and suffered martyrdom under Emperor Diocletian around 304.',
    fullBioVi: [
      'Thánh nữ Lu-ci-a (nghĩa là "Ánh Sáng") sinh trong một gia đình quyền quý tại Xy-ra-cu-xa, đảo Xi-xin. Sau khi thân mẫu được chữa lành nhờ lời cầu bầu của Thánh A-ga-ta, Lu-ci-a khấn giữ trọn đời đồng trinh và bán gia sản phân phát cho người nghèo khổ.',
      'Bị tố giác là người Ki-tô hữu trong cuộc bách hại của hoàng đế Đi-ô-clê-ti-a-nô, ngài kiên cường tuyên xưng đức tin trước quan tòa và lãnh triều thiên tử đạo năm 304. Hội Thánh tôn kính ngài là bổn mạng của những người đau mắt và ghi danh ngài trong Lễ Quy Rô-ma.',
    ],
    fullBioEn: [
      'St. Lucy (whose name means "Light") was born to a noble family in Syracuse. After her mother was healed through the intercession of St. Agatha, Lucy vowed lifelong virginity and gave her dowry to the poor.',
      'Denounced during the Diocletian persecution, she steadfastly professed her faith in Christ and was martyred in 304. Her name is honored in the Roman Canon.',
    ],
  },
  {
    slug: 'st-ambrose',
    mmdd: '12-07',
    fullNameVi: 'Thánh Am-brô-si-ô',
    fullNameEn: 'Saint Ambrose',
    titleVi: 'Giám mục, Tiến sĩ Hội Thánh',
    titleEn: 'Bishop and Doctor of the Church',
    lifeSpan: '340 – 397',
    shortBioVi:
      'Nguyên là tổng trấn Mi-la-nô, Thánh Am-brô-si-ô được dân chúng đồng thanh tôn chọn làm Giám mục năm 374. Ngài là vị mục tử cương trực bảo vệ đức tin chính thống, nhà soạn thánh thi phụng vụ kiệt xuất và là người cha thiêng liêng đã rửa tội cho Thánh Âu-tinh.',
    shortBioEn:
      'Former governor of Milan acclaimed Bishop in 374, St. Ambrose defended orthodox faith, enriched liturgical hymnody, and baptized St. Augustine.',
    fullBioVi: [
      'Sinh năm 340 tại Trier trong một gia đình quý tộc Rô-ma, Am-brô-si-ô đang làm tổng trấn vùng Bắc Ý khi được giáo dân Mi-la-nô đồng thanh kêu gọi làm Giám mục dù mới là dự tòng. Ngài phân phát tài sản cho người nghèo, chuyên cần học hỏi Kinh Thánh và trở thành trụ cột của Hội Thánh Tây phương.',
      'Lời giảng hùng hồn cùng lối hát thánh thi đối đáp của ngài đã chạm đến tâm hồn Thánh Âu-tinh và dẫn đưa vị này đến bí tích Rửa Tội năm 387. Ngài qua đời năm 397 và được tôn vinh là một trong bốn vị Đại Tiến sĩ Giáo hội Tây phương.',
    ],
    fullBioEn: [
      'Born around 340 in Trier, Ambrose was serving as Roman governor when the faithful of Milan acclaimed him bishop while still a catechumen. He gave away his estate to the poor and dedicated himself to Scripture and pastoral leadership.',
      'His eloquent preaching and antiphonal hymns deeply moved St. Augustine, whom he baptized in 387. He died in 397 and is revered as one of the four great Doctors of the Western Church.',
    ],
  },
  {
    slug: 'st-nicholas',
    mmdd: '12-06',
    fullNameVi: 'Thánh Ni-cô-la',
    fullNameEn: 'Saint Nicholas',
    titleVi: 'Giám mục',
    titleEn: 'Bishop',
    lifeSpan: 'khoảng 270 – 343',
    shortBioVi:
      'Giám mục thành My-ra (Tiểu Á) vào thế kỷ IV, Thánh Ni-cô-la nổi tiếng khắp Đông Tây nhờ lòng bác ái âm thầm giúp đỡ người nghèo, trẻ em và những người gặp cơn nguy khốn, đồng thời kiên trung bảo vệ đức tin tại Công đồng Ni-xê-a.',
    shortBioEn:
      'Fourth-century Bishop of Myra famed across East and West for his secret generosity to the poor, children, and those in distress.',
    fullBioVi: [
      'Thánh Ni-cô-la sinh tại Pa-ta-ra vùng Ly-ci-a và được chọn làm Giám mục thành My-ra. Ngài từng chịu tù đày vì đức tin dưới thời bách hại trước khi tham dự Công đồng Ni-xê-a năm 325.',
      'Tấm lòng từ bi quảng đại của ngài — đặc biệt việc lén lút giúp đỡ các gia đình túng quẫn — đã trở thành biểu tượng đẹp của tinh thần cho đi vô vị lợi trong mùa Giáng Sinh.',
    ],
    fullBioEn: [
      'Born in Patara in Lycia, Nicholas became Bishop of Myra and endured imprisonment for the faith prior to the Council of Nicaea in 325.',
      'His legendary secret charity to impoverished families and children made him one of the most beloved saints of both Eastern and Western Christianity.',
    ],
  },
  {
    slug: 'st-john-damascene',
    mmdd: '12-04',
    fullNameVi: 'Thánh Gioan Đa-ma-xê-nô',
    fullNameEn: 'Saint John Damascene',
    titleVi: 'Linh mục, Tiến sĩ Hội Thánh',
    titleEn: 'Priest and Doctor of the Church',
    lifeSpan: 'khoảng 675 – 749',
    shortBioVi:
      'Sinh tại Đa-mát, Thánh Gioan Đa-ma-xê-nô từ bỏ địa vị cao trọng để sống đời đan tu tại đan viện Mar Saba gần Giê-ru-sa-lem. Ngài là vị Giáo Phụ lớn cuối cùng của Đông phương, người bảo vệ việc tôn kính ảnh tượng thánh và tác giả nhiều thánh thi phụng vụ sâu sắc.',
    shortBioEn:
      'Born in Damascus, St. John became a monk at Mar Saba near Jerusalem. Revered as the last of the Eastern Fathers, he defended sacred icons and authored classic theology and liturgical hymns.',
    fullBioVi: [
      'Thánh Gioan Đa-ma-xê-nô nối nghiệp cha phục vụ trong triều đình Đa-mát trước khi từ bỏ tất cả để vào đan viện Thánh Xa-ba ở Pa-lét-tin. Ngài chịu chức linh mục và dành trọn đời cầu nguyện, giảng thuyết và viết sách thần học.',
      'Tác phẩm "Nguồn Tri Thức" của ngài tổng hợp toàn bộ gia sản thần học các Giáo Phụ Đông phương, và những bài biện hộ sáng suốt của ngài về việc tôn kính ảnh tượng thánh đã đặt nền tảng cho Công đồng Ni-xê-a II.',
    ],
    fullBioEn: [
      'After serving in the court of Damascus, John entered the monastery of Mar Saba in Palestine, where he was ordained a priest and devoted his life to prayer and theological writing.',
      'His "Fount of Knowledge" synthesized Eastern patristic theology, and his treatises defending sacred images shaped the Second Council of Nicaea.',
    ],
  },
  {
    slug: 'st-francis-xavier',
    mmdd: '12-03',
    fullNameVi: 'Thánh Phan-xi-cô Xa-vi-ê',
    fullNameEn: 'Saint Francis Xavier',
    titleVi: 'Linh mục, Bổn mạng các xứ truyền giáo',
    titleEn: 'Priest, Patron of Missions',
    lifeSpan: '1506 – 1552',
    shortBioVi:
      'Một trong những người bạn đầu tiên của Thánh I-nha-xi-ô Lô-y-ô-la đồng sáng lập Dòng Tên, Thánh Phan-xi-cô Xa-vi-ê đã vượt trùng dương rao giảng Tin Mừng tại Ấn Độ, Ma-lắc-ca và Nhật Bản. Ngài qua đời trên đảo Thượng Xuyên năm 1552 trên đường tiến vào Trung Hoa.',
    shortBioEn:
      'Co-founder of the Society of Jesus alongside St. Ignatius of Loyola, St. Francis Xavier evangelized India, Malacca, and Japan before dying on Shangchuan Island in 1552.',
    fullBioVi: [
      'Sinh tại lâu đài Xavier (Tây Ban Nha) năm 1506, Phan-xi-cô gặp Thánh I-nha-xi-ô tại đại học Pa-ri và được biến đổi sâu sắc bởi câu Kinh Thánh: "Được lời lãi cả thế gian mà thiệt hại linh hồn mình thì nào có ích gì?"',
      'Được sai đi truyền giáo Á Đông năm 1541, ngài không quản gian lao sống giữa người nghèo, dạy giáo lý cho trẻ em và mang Tin Mừng đến Ấn Độ, quần đảo Moluccas và Nhật Bản. Ngài qua đời ngày 3/12/1552 và được tôn phong Bổn mạng các xứ truyền giáo.',
    ],
    fullBioEn: [
      'Born at Castle Xavier in 1506, Francis met St. Ignatius in Paris and was transformed by the Gospel challenge: "What does it profit a man to gain the whole world and forfeit his soul?"',
      'Sent to the East in 1541, he tirelessly preached across India, the Moluccas, and Japan before dying on Shangchuan Island on December 3, 1552.',
    ],
  },
  {
    slug: 'st-andrew',
    mmdd: '11-30',
    fullNameVi: 'Thánh An-rê, Tông đồ',
    fullNameEn: 'Saint Andrew, Apostle',
    titleVi: 'Tông đồ',
    titleEn: 'Apostle',
    shortBioVi:
      'Quê tại Bết-xai-đa và là em của Thánh Phê-rô, Thánh An-rê là vị môn đệ đầu tiên được Chúa Giê-su kêu gọi và đã dẫn anh mình đến với Đấng Mê-si-a. Sau lễ Ngũ Tuần, ngài rao giảng Tin Mừng vùng Hy Lạp và chịu đóng đinh tử đạo tại Pa-tra.',
    shortBioEn:
      'Brother of St. Peter and the First-Called Apostle, St. Andrew brought Peter to Jesus and preached the Gospel in Greece before suffering martyrdom in Patras.',
    fullBioVi: [
      'Trước khi theo Đức Giê-su, An-rê là môn đệ của Thánh Gioan Tẩy Giả. Khi nghe thầy chỉ Đức Giê-su là Chiên Thiên Chúa, ngài liền đi theo Người và hân hoan báo tin cho anh mình là Si-môn Phê-rô.',
      'Trong Tin Mừng, An-rê nhiều lần xuất hiện với vai trò cầu nối đưa người khác đến với Chúa Giê-su, từ em bé có năm chiếc bánh và hai con cá đến những người Hy Lạp muốn gặp Chúa. Ngài trung thành làm chứng cho Chúa đến cùng trên thập giá hình chữ X.',
    ],
    fullBioEn: [
      'Originally a disciple of John the Baptist, Andrew followed Jesus at once and brought his brother Simon Peter to the Messiah.',
      'Throughout the Gospels he bridges others to Christ, and tradition honors his faithful witness through martyrdom on an X-shaped cross in Patras.',
    ],
  },
  {
    slug: 'our-lady-of-guadalupe',
    mmdd: '12-12',
    fullNameVi: 'Đức Mẹ Gua-đa-lu-pê',
    fullNameEn: 'Our Lady of Guadalupe',
    titleVi: 'Bổn mạng Châu Mỹ',
    titleEn: 'Patroness of the Americas',
    shortBioVi:
      'Tháng 12 năm 1531, Đức Trinh Nữ Ma-ri-a đã hiện ra với Thánh Gioan Đi-ê-gô trên đồi Te-pê-y-ắc (Mê-hi-cô), để lại bức chân dung kỳ diệu trên tấm áo choàng tilma và mở ra mùa xuân đức tin cho toàn Châu Mỹ.',
    shortBioEn:
      'In December 1531, the Blessed Virgin Mary appeared to St. Juan Diego on Tepeyac Hill in Mexico, imprinting her miraculous image on his tilma.',
    fullBioVi: [
      'Trong những lần hiện ra đầy âu yếm với người thổ dân khiêm hạ Gioan Đi-ê-gô vào tháng 12 năm 1531, Đức Mẹ tự xưng là Mẹ của Thiên Chúa chân thật và là Mẹ từ nhân của hết thảy mọi dân tộc.',
      'Dấu lạ hoa hồng giữa mùa đông và hình ảnh Đức Mẹ in sống động trên tấm áo choàng bằng sợi thô tilma đã trở thành biểu tượng của sự hòa giải, bảo vệ người nghèo và phúc âm hóa hội nhập văn hóa.',
    ],
    fullBioEn: [
      'Appearing tenderly to the humble indigenous convert Juan Diego in December 1531, Mary revealed herself as Mother of the true God and compassionate Mother of all peoples.',
      'The miracle of winter roses and her image imprinted upon his tilma sparked the evangelization of the Americas.',
    ],
  },
  {
    slug: 'st-damasus-i',
    mmdd: '12-11',
    fullNameVi: 'Thánh Đa-ma-xô I',
    fullNameEn: 'Saint Damasus I',
    titleVi: 'Giáo hoàng',
    titleEn: 'Pope',
    lifeSpan: 'khoảng 305 – 384',
    shortBioVi:
      'Đức Giáo Hoàng Đa-ma-xô I cai quản Hội Thánh từ năm 366 đến 384, nổi bật với công cuộc bảo tồn mộ các thánh tử đạo trong hang toại đạo Rô-ma và ủy thác cho Thánh Giê-rô-ni-mô dịch Kinh Thánh sang tiếng La-tinh (bản Vulgate).',
    shortBioEn:
      'Pope from 366 to 384, St. Damasus I restored the catacomb shrines of the martyrs and commissioned St. Jerome to produce the Latin Vulgate Bible.',
    fullBioVi: [
      'Trong triều đại giáo hoàng của mình, Thánh Đa-ma-xô I kiên quyết bảo vệ đức tin Công đồng Ni-xê-a, cổ võ phụng vụ bằng tiếng La-tinh và sáng tác nhiều bia thơ tôn vinh các thánh tử đạo tại Rô-ma.',
      'Di sản lớn lao nhất của ngài là mời gọi Thánh Giê-rô-ni-mô hiệu đính và phiên dịch bản Kinh Thánh La-tinh Phổ Thông (Vulgate), nuôi dưỡng đời sống phụng vụ Hội Thánh suốt nhiều thế kỷ.',
    ],
    fullBioEn: [
      'During his pontificate, Damasus I defended Nicene orthodoxy, promoted Latin liturgy, and composed poetic inscriptions honoring the Roman martyrs.',
      'His enduring legacy was commissioning St. Jerome to translate the Latin Vulgate Bible.',
    ],
  },
  {
    slug: 'st-peter-canisius',
    mmdd: '12-21',
    fullNameVi: 'Thánh Phê-rô Ca-ni-xi-ô',
    fullNameEn: 'Saint Peter Canisius',
    titleVi: 'Linh mục, Tiến sĩ Hội Thánh',
    titleEn: 'Priest and Doctor of the Church',
    lifeSpan: '1521 – 1597',
    shortBioVi:
      'Linh mục Dòng Tên người Hà Lan, Thánh Phê-rô Ca-ni-xi-ô đã dành trọn đời giảng thuyết, giảng dạy và biên soạn sách Giáo Lý phổ thông, góp phần canh tân đời sống đức tin tại Đức, Áo và Thụy Sĩ.',
    shortBioEn:
      'Dutch Jesuit priest and Doctor of the Church whose tireless preaching and celebrated Catechism renewed Catholic faith across Germany, Austria, and Switzerland.',
    fullBioVi: [
      'Gia nhập Dòng Tên năm 1543, Phê-rô Ca-ni-xi-ô trở thành vị tông đồ nhiệt thành của cuộc Cải Cách Công Giáo tại Trung Âu với tinh thần đối thoại hiền hòa, bác ái và uyên bác.',
      'Bộ sách Giáo Lý bằng ngôn ngữ dễ hiểu của ngài được tái bản hàng trăm lần ngay khi ngài còn sống, giúp hàng triệu tín hữu nắm vững đức tin Công Giáo.',
    ],
    fullBioEn: [
      'Entering the Society of Jesus in 1543, Peter Canisius became the second apostle of Germany through patient dialogue, scholarship, and pastoral zeal.',
      'His clear, accessible Catechism saw hundreds of editions during his lifetime.',
    ],
  },
  {
    slug: 'st-stephen',
    mmdd: '12-26',
    fullNameVi: 'Thánh Tê-pha-nô, Tử đạo tiên khởi',
    fullNameEn: 'Saint Stephen, First Martyr',
    titleVi: 'Phó tế, Tử đạo tiên khởi',
    titleEn: 'Deacon and First Martyr',
    shortBioVi:
      'Một trong bảy phó tế tiên khởi của Hội Thánh Giê-ru-sa-lem, Thánh Tê-pha-nô "đầy ơn sủng và quyền năng" đã hiến mạng làm chứng cho Đức Ki-tô Phục Sinh và cầu nguyện xin tha thứ cho những kẻ ném đá mình.',
    shortBioEn:
      'One of the first seven deacons of Jerusalem, St. Stephen witnessed boldly to the Risen Christ and prayed forgiveness for those who stoned him.',
    fullBioVi: [
      'Được các Tông đồ đặt tay chọn làm phó tế để phục vụ bàn ăn cho người nghèo và các bà góa, Thánh Tê-pha-nô còn rao giảng Tin Mừng cách đầy khôn ngoan nhờ Thánh Thần.',
      'Khi bị điệu ra trước Thượng Hội Đồng và bị ném đá ngoài thành Giê-ru-sa-lem, ngài ngước mắt lên trời thấy vinh quang Thiên Chúa và thưa: "Lạy Chúa, xin đừng chấp họ tội này", noi gương chính Thầy Chí Thánh trên thập giá.',
    ],
    fullBioEn: [
      'Chosen by the Apostles to serve the poor and widows, Stephen proclaimed the Gospel with Spirit-filled wisdom.',
      'Stoned outside Jerusalem, he beheld the glory of God and prayed, "Lord, do not hold this sin against them," mirroring Christ on the Cross.',
    ],
  },
  {
    slug: 'st-john-apostle',
    mmdd: '12-27',
    fullNameVi: 'Thánh Gioan, Tông đồ, Thánh sử',
    fullNameEn: 'Saint John, Apostle and Evangelist',
    titleVi: 'Tông đồ, Thánh sử',
    titleEn: 'Apostle and Evangelist',
    shortBioVi:
      'Người môn đệ Chúa Giê-su thương mến, Thánh Gioan đã đứng dưới chân thập giá đón nhận Đức Ma-ri-a làm Mẹ và để lại cho Hội Thánh Tin Mừng thứ tư, ba Thư chung cùng sách Khải Huyền về mầu nhiệm "Thiên Chúa là Tình Yêu".',
    shortBioEn:
      'The Beloved Disciple who stood at the foot of the Cross and received Mary as his Mother, author of the Fourth Gospel, three Epistles, and Revelation.',
    fullBioVi: [
      'Là con ông Dê-bê-đê và em của Thánh Gia-cô-bê Tiền, Gioan được chứng kiến những giờ phút thâm sâu nhất của Đức Giê-su: cuộc Biến Hình trên núi Ta-bo, Bữa Tiệc Ly và giờ khắc trên đồi Can-vê.',
      'Sống đến tuổi cao niên tại Ê-phê-xô, lời nhắn nhủ quen thuộc nhất của vị Tông đồ tình yêu luôn vang vọng trong Hội Thánh: "Hỡi các con bé nhỏ, hãy yêu thương nhau."',
    ],
    fullBioEn: [
      'Son of Zebedee and brother of James, John witnessed the Transfiguration, the Last Supper, and Calvary.',
      'Living to an advanced age in Ephesus, the Apostle of Love continually exhorted the faithful: "Little children, love one another."',
    ],
  },
];

const BY_SLUG = new Map<string, RomanSaintBioEntry>();
const BY_MMDD = new Map<string, RomanSaintBioEntry>();

for (const entry of ROMAN_SAINTS_BIOS) {
  BY_SLUG.set(entry.slug.toLowerCase(), entry);
  if (entry.mmdd) {
    BY_MMDD.set(entry.mmdd, entry);
  }
}

const NON_SAINT_SLUGS = new Set<string>([
  'seasonal-default',
  'christmas-day',
  'nativity-of-the-lord',
  'epiphany',
  'epiphany-of-the-lord',
  'baptism-of-the-lord',
  'ash-wednesday',
  'palm-sunday',
  'monday-holy-week',
  'tuesday-holy-week',
  'wednesday-holy-week',
  'holy-thursday',
  'good-friday',
  'holy-saturday',
  'easter-sunday',
  'monday-easter-octave',
  'tuesday-easter-octave',
  'wednesday-easter-octave',
  'thursday-easter-octave',
  'friday-easter-octave',
  'saturday-easter-octave',
  'ascension-of-the-lord',
  'pentecost-sunday',
  'holy-trinity',
  'most-holy-trinity',
  'corpus-christi',
  'sacred-heart',
  'christ-the-king',
  'holy-family',
  'transfiguration',
  'exaltation-of-the-holy-cross',
  'presentation-of-the-lord',
  'annunciation',
  'all-souls',
]);

const NON_SAINT_RANK_CODES = new Set<string>([
  'TRIDUUM',
  'ASH_WEDNESDAY',
  'ASH_WEDNESDAY_HOLY_WEEK',
  'HOLY_WEEK',
  'EASTER_OCTAVE',
  'SUNDAY_ADVENT_LENT_EASTER',
  'SUNDAY_ORDINARY',
  'SUNDAY_CHRISTMAS',
  'WEEKDAY_ADVENT_PRIVILEGED',
  'WEEKDAY_LENT',
  'WEEKDAY_ADVENT',
  'WEEKDAY_CHRISTMAS',
  'WEEKDAY_EASTER',
  'WEEKDAY_ORDINARY',
  'FERIA',
  'SOLEMNITY_LORD',
  'FEAST_LORD',
]);

/**
 * Determines whether the currently active celebration is a Saint / Blessed / Marian celebration
 * eligible to display the collapsible Short Biography card above Giáo đầu.
 */
export function isSaintCelebrationForBioCard(params: {
  slug?: string;
  rankCode?: string;
  isSeasonalOption?: boolean;
  isCommemoration?: boolean;
  commemorationSlug?: string;
}): boolean {
  if (params.isCommemoration && params.commemorationSlug) return true;
  if (params.isSeasonalOption) return false;
  const slug = (params.slug ?? '').trim().toLowerCase();
  if (!slug || NON_SAINT_SLUGS.has(slug)) return false;
  const rank = (params.rankCode ?? '').trim().toUpperCase();
  if (NON_SAINT_RANK_CODES.has(rank)) return false;
  return true;
}

/**
 * Resolves a concise + full biography for any General Roman Saint celebration.
 * Returns a curated entry when available, or a respectful liturgical summary fallback
 * so every General Roman Saint Memorial/Feast displays a helpful biography card above Giáo đầu.
 */
export function resolveRomanSaintBiography(params: {
  slug?: string;
  title?: string;
  subtitle?: string;
  rankLabel?: string;
  sourceMonth?: number;
  sourceDay?: number;
}): RomanSaintBioEntry | null {
  const normSlug = (params.slug ?? '').trim().toLowerCase();
  if (!normSlug || NON_SAINT_SLUGS.has(normSlug)) return null;

  const direct = BY_SLUG.get(normSlug);
  if (direct) return direct;

  // Match by MM-DD only if title shares a meaningful token with the curated entry
  if (params.sourceMonth && params.sourceDay) {
    const mmdd = `${String(params.sourceMonth).padStart(2, '0')}-${String(params.sourceDay).padStart(2, '0')}`;
    const byDate = BY_MMDD.get(mmdd);
    if (byDate) {
      const targetNorm = `${params.title ?? ''} ${normSlug}`
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      const entryTokens = byDate.fullNameVi
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((tok) => tok.length >= 3 && !['thanh', 'nu', 'duc', 'me'].includes(tok));
      if (entryTokens.some((tok) => targetNorm.includes(tok))) {
        return byDate;
      }
    }
  }

  const displayName = (params.title ?? '').trim();
  if (!displayName) return null;

  const subtitle = (params.subtitle ?? '').trim();
  const rankText = (params.rankLabel ?? '').trim();
  const dateDisplay =
    params.sourceMonth && params.sourceDay
      ? `${String(params.sourceDay).padStart(2, '0')}/${String(params.sourceMonth).padStart(2, '0')}`
      : '';

  const shortBioVi = `Hôm nay${dateDisplay ? ` (${dateDisplay})` : ''}, Hội Thánh cử hành ${rankText ? rankText.toLowerCase() + ' ' : ''}${displayName}. Chúng ta cùng chiêm ngưỡng mẫu gương đức tin, lòng mến và xin thánh nhân chuyển cầu cho cộng đoàn Gia Đình Vinh Sơn trong giờ kinh hôm nay.`;
  const shortBioEn = `Today${dateDisplay ? ` (${dateDisplay})` : ''}, the Church celebrates ${displayName}. We contemplate this witness of faith and charity and ask for their intercession during today's Liturgy of the Hours.`;
  const shortBioFr = `Aujourd’hui${dateDisplay ? ` (${dateDisplay})` : ''}, l’Église célèbre ${displayName}. Nous contemplons ce témoin de foi et de charité et demandons son intercession durant la Liturgie des Heures de ce jour.`;
  const shortBioEs = `Hoy${dateDisplay ? ` (${dateDisplay})` : ''}, la Iglesia celebra a ${displayName}. Contemplamos este testimonio de fe y caridad y pedimos su intercesión durante la Liturgia de las Horas de hoy.`;
  const shortBioIt = `Oggi${dateDisplay ? ` (${dateDisplay})` : ''}, la Chiesa celebra ${displayName}. Contempliamo questa testimonianza di fede e carità e invochiamo la sua intercessione nella Liturgia delle Ore di oggi.`;

  const fullBioVi = [
    `Trong Lịch Phụng Vụ Chung của Hội Thánh Rô-ma, ngày ${dateDisplay || 'hôm nay'} kính nhớ ${displayName}${subtitle ? ` (${subtitle})` : ''}.`,
    `Khi cử hành giờ kinh Phụng Vụ theo tinh thần sách Các Giờ Kinh Phụng Vụ, cộng đoàn giữ nguyên Ca vịnh của ngày trong tuần thuộc chu kỳ 4 Tuần Thánh Vịnh (đối với Lễ Nhớ và Lễ Kính các Thánh), đồng thời hiệp thông trọn vẹn qua Giáo đầu, Thánh thi, Lời Chúa, Điệp ca Tin Mừng, Lời cầu và Lời nguyện của Phần Riêng hoặc Phần Chung Các Thánh tương ứng.`,
  ];
  const fullBioEn = [
    `In the General Roman Calendar, the Church honors ${displayName}${subtitle ? ` (${subtitle})` : ''}.`,
    `Following the General Instruction of the Liturgy of the Hours, the psalmody follows the current weekday of the Four-Week Psalter while the Invitatory, Hymn, Short Reading, Gospel Canticle Antiphon, Intercessions, and Collect are drawn harmoniously from the Proper or corresponding Common of Saints.`,
  ];
  const fullBioFr = [
    `Dans le Calendrier romain général, l’Église honore ${displayName}${subtitle ? ` (${subtitle})` : ''}.`,
    `Selon la Présentation générale de la Liturgie des Heures, la psalmodie suit la férie du Psautier sur quatre semaines tandis que l’Invitatoire, l’Hymne, la Lecture brève, l’Antienne du Cantique évangélique, les Intercessions et l’Oraison sont tirés du Propre ou du Commun des Saints correspondant.`,
  ];
  const fullBioEs = [
    `En el Calendario Romano General, la Iglesia honra a ${displayName}${subtitle ? ` (${subtitle})` : ''}.`,
    `Conforme a la Ordenación General de la Liturgia de las Horas, la salmodia sigue la feria del Salterio de cuatro semanas, mientras que el Invitatorio, el Himno, la Lectura breve, la Antífona del Cántico evangélico, las Preces y la Oración se toman del Propio o del Común de los Santos correspondiente.`,
  ];
  const fullBioIt = [
    `Nel Calendario Romano Generale, la Chiesa onora ${displayName}${subtitle ? ` (${subtitle})` : ''}.`,
    `Secondo i Principi e Norme per la Liturgia delle Ore, la salmodia segue la feria del Salterio delle quattro settimane, mentre l’Invitatorio, l’Inno, la Lettura breve, l’Antifona al Cantico evangelico, le Intercessioni e l’Orazione sono tratti dal Proprio o dal Comune dei Santi corrispondente.`,
  ];

  return {
    slug: normSlug,
    fullNameVi: displayName,
    fullNameEn: displayName,
    fullNameByLang: {
      vi: displayName,
      en: displayName,
      fr: displayName,
      es: displayName,
      it: displayName,
    },
    titleVi: subtitle || rankText || 'Lịch Chung Rô-ma',
    titleEn: subtitle || rankText || 'General Roman Calendar',
    titleByLang: {
      vi: subtitle || rankText || 'Lịch Chung Rô-ma',
      en: subtitle || rankText || 'General Roman Calendar',
      fr: subtitle || rankText || 'Calendrier romain général',
      es: subtitle || rankText || 'Calendario Romano General',
      it: subtitle || rankText || 'Calendario Romano Generale',
    },
    shortBioVi,
    shortBioEn,
    shortBioByLang: {
      vi: shortBioVi,
      en: shortBioEn,
      fr: shortBioFr,
      es: shortBioEs,
      it: shortBioIt,
    },
    fullBioVi,
    fullBioEn,
    fullBioByLang: {
      vi: fullBioVi,
      en: fullBioEn,
      fr: fullBioFr,
      es: fullBioEs,
      it: fullBioIt,
    },
  };
}
