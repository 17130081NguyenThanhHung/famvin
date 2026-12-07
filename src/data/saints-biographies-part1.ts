export interface SaintFullBioEntry {
  vi: string;
  en: string;
}

/**
 * Full multi-paragraph Vietnamese and English biographies for Vincentian Family Saints & Blesseds (#1–#41).
 * Paragraphs are separated by double newlines (\n\n) for structured editorial rendering.
 */
export const SAINTS_BIOGRAPHIES_PART1: Record<string, SaintFullBioEntry> = {
  'saint-vincent-de-paul': {
    vi: [
      'Thánh Vinh Sơn Phaolô (1581–1660) chào đời ngày 24/04/1581 trong một gia đình nông dân nghèo tại Pouy (nay là Saint-Vincent-de-Paul), miền tây nam nước Pháp. Sau khi theo học tại Dax và Toulouse, ngài thụ phong linh mục năm 1600 khi mới 19 tuổi. Ban đầu từng tìm kiếm một địa vị yên ổn để đỡ đần gia đình, nhưng qua cuộc gặp gỡ thiêng liêng với Đức Hồng y Pierre de Bérulle và đặc biệt hai biến cố bước ngoặt năm 1617 tại Folleville (nghe lời xưng tội của một nông dân hấp hối) và Châtillon-les-Dombes (chứng kiến cả một gia đình bệnh tật bị bỏ đói), tâm hồn ngài hoàn toàn biến đổi để nhận ra Đức Kitô đang đau khổ nơi người nghèo.',
      'Từ năm 1617, ngài khởi xướng các Hội Bác Ái (AIC) quy tụ giáo dân tổ chức cứu trợ có hệ thống. Ngày 17/04/1625, ngài sáng lập Tu Hội Truyền Giáo (CM) với hai mục đích nền tảng: rao giảng Tin Mừng cho người nghèo miền thôn quê và đào tạo hàng giáo sĩ thánh thiện. Đến ngày 29/11/1633, cộng tác mật thiết với Thánh nữ Louise de Marillac, ngài thiết lập Tu Hội Nữ Tử Bác Ái (DC) — hội dòng nữ đầu tiên sống không nội vi để ra đi phục vụ bệnh nhân, trẻ mồ côi, người già và các tù nhân khổ sai ngay trên đường phố.',
      'Suốt cuộc đời dài gần 80 năm giữa một nước Pháp tan hoang bởi chiến tranh và nạn đói, ngài tổ chức những chiến dịch cứu trợ quy mô lớn cho vùng Lorraine, Picardy và Champagne, lập các nhà nuôi trẻ bị bỏ rơi, bệnh viện và nhiều đại chủng viện. Ngài qua đời thanh thản tại Nhà Mẹ Saint-Lazare (Paris) ngày 27/09/1660, được Đức Giáo Hoàng Clêmentê XII tuyên phong hiển thánh năm 1737 và Đức Giáo Hoàng Lêô XIII đặt làm Bổn mạng mọi công cuộc bác ái trong Giáo Hội (1885).',
      'Lời nguyện: Lạy Chúa, Chúa đã ban cho Thánh linh mục Vinh Sơn Phaolô tràn đầy tinh thần tông đồ để cứu giúp người nghèo và đào tạo hàng giáo sĩ; xin giúp chúng con biết yêu mến những gì ngài đã yêu mến và đem ra thực hành những điều ngài đã giảng dạy.',
    ].join('\n\n'),
    en: [
      'Saint Vincent de Paul (1581–1660) was born into a peasant family in Pouy, southwestern France, and ordained a priest in 1600. After transformative pastoral encounters in 1617 at Folleville and Châtillon-les-Dombes, he discovered his lifelong vocation: recognizing the suffering Christ in the spiritually and materially abandoned.',
      'He organized the Confraternities of Charity (1617), founded the Congregation of the Mission (1625) to evangelize the rural poor and form holy clergy, and co-founded the Daughters of Charity (1633) with Saint Louise de Marillac as an uncloistered apostolic community serving the sick, foundlings, and galley slaves.',
      'He died in Paris on 27 September 1660, was canonized in 1737, and was named Universal Patron of all works of charity by Pope Leo XIII in 1885.',
    ].join('\n\n'),
  },

  'saint-louise-de-marillac': {
    vi: [
      'Thánh nữ Louise de Marillac (1591–1660) sinh ngày 12/08/1591 tại Paris trong gia đình quý tộc danh giá nhưng tuổi thơ lại sớm nếm trải nỗi cô đơn và thiếu thốn tình mẫu tử. Mong muốn đi tu dòng Capuchin nhưng không được nhận vì sức khỏe yếu, ngài vâng theo gia đình kết hôn với ông Antoine Le Gras năm 1613 và sinh được một người con trai là Michel. Giữa cơn khủng hoảng tinh thần nặng nề, vào lễ Chúa Thánh Thần Hiện Xuống ngày 04/06/1623 (Ánh Sáng Lễ Hiện Xuống), ngài nhận được ơn soi sáng sâu xa về ơn gọi phục vụ người nghèo trong một cộng đoàn mới.',
      'Sau khi chồng qua đời năm 1625, ngài đặt mình dưới sự linh hướng của Thánh Vinh Sơn Phaolô và trở thành cộng tác viên đắc lực nhất của ngài. Từ năm 1629, bất chấp thể trạng mảnh mai, ngài đi kinh lý khắp các Hội Bác Ái miền thôn quê nước Pháp để huấn luyện các phụ nữ dấn thân chăm sóc bệnh nhân nghèo. Ngày 29/11/1633, ngài đón nhận những thiếu nữ nông thôn đầu tiên về nhà mình tại Paris để khai sinh Tu Hội Nữ Tử Bác Ái — lấy chính đường phố làm tu viện và đức vâng phục làm bức tường nội vi.',
      'Suốt 27 năm làm Bề trên tiên khởi, ngài đào tạo hàng trăm Nữ Tử Bác Ái, thiết lập hơn 40 cộng đoàn phục vụ bệnh viện, trường học cho bé gái nghèo, trại trẻ mồ côi và người cao tuổi, đồng thời để lại kho tàng thư từ và bút tích thiêng liêng sâu sắc. Ngài qua đời ngày 15/03/1660 tại Paris, được Đức Giáo Hoàng Piô XI tôn phong hiển thánh năm 1934 và Đức Giáo Hoàng Gioan XXIII đặt làm Bổn mạng mọi nhân viên công tác xã hội (1960).',
      'Lời nguyện: Lạy Chúa là nguồn mạch và phần thưởng của đức ái, Chúa đã chọn Thánh nữ Louise làm người mẹ của người nghèo; xin cho chúng con biết noi gương ngài phục vụ Đức Kitô nơi những anh chị em bé mọn nhất.',
    ].join('\n\n'),
    en: [
      'Saint Louise de Marillac (1591–1660), born in Paris, experienced deep trial during her youth and marriage to Antoine Le Gras. On Pentecost 1623 she received an interior illumination foretelling a future vocation serving the poor in an uncloistered community.',
      'Widowed in 1625, she placed herself under the spiritual direction of Saint Vincent de Paul and on 29 November 1633 welcomed the first rural young women into her home, establishing the Daughters of Charity.',
      'Over 27 years as Superior, she founded more than 40 communities serving hospitals, foundlings, and schools for poor girls. She died on 15 March 1660, was canonized in 1934, and was declared Patroness of Social Workers in 1960.',
    ].join('\n\n'),
  },

  'saint-elizabeth-ann-seton': {
    vi: [
      'Thánh nữ Elizabeth Ann Bayley Seton (1774–1821) chào đời ngày 28/08/1774 tại thành phố New York trong một gia đình thuộc giáo phái Anh giáo danh giá; thân phụ ngài là bác sĩ Richard Bayley, vị giáo sư giải phẫu tiên phong của Đại học Columbia. Năm 19 tuổi, ngài kết hôn với thương gia William Magee Seton và sinh năm người con. Giữa đời sống gia đình hạnh phúc, ngài sớm sáng lập Hiệp hội các Bà góa giúp đỡ phụ nữ nghèo New York, thể hiện trái tim nhạy bén với người túng thiếu.',
      'Năm 1803, khi cùng chồng sang Livorno (Ý) chữa bệnh, chồng ngài qua đời vì bệnh lao. Trong thời gian lưu trú tại gia đình Công giáo Filicchi, ngài cảm nghiệm sâu sắc vẻ đẹp của Bí tích Thánh Thể và lòng sùng kính Đức Maria. Trở về New York, dù phải đối mặt với sự xa lánh của họ hàng và cảnh túng quẫn cùng năm con nhỏ, ngài vẫn can đảm gia nhập Giáo Hội Công Giáo ngày 14/03/1805.',
      'Theo lời mời của Đức Giám mục John Carroll, năm 1808 ngài chuyển đến Baltimore rồi Emmitsburg (Maryland) để mở trường học miễn phí cho trẻ em nghèo — đặt nền móng cho hệ thống trường học giáo xứ Công Giáo Hoa Kỳ. Năm 1809, ngài khấn dòng và sáng lập Hội dòng Nữ Tử Bác Ái Thánh Giuse (Sisters of Charity of St. Joseph’s), đón nhận chính Hiến pháp và linh đạo của Thánh Vinh Sơn Phaolô và Thánh Louise de Marillac. Ngài qua đời ngày 04/01/1821 tại Emmitsburg và trở thành vị Thánh bản địa đầu tiên của Hoa Kỳ khi được Đức Giáo Hoàng Phaolô VI tôn phong hiển thánh ngày 14/09/1975.',
      'Lời nguyện: Lạy Chúa, Chúa đã chúc phúc cho Thánh nữ Elizabeth Ann Seton bằng đức tin kiên vững vào Thánh Thể và tình mẫu tử quảng đại với tuổi trẻ nghèo; xin cho chúng con biết can đảm tìm kiếm chân lý và phục vụ tha nhân trong khiêm hạ.',
    ].join('\n\n'),
    en: [
      'Saint Elizabeth Ann Seton (1774–1821) was born in New York City into a prominent Episcopalian family, married William Seton, and raised five children. Following her husband’s death in Italy in 1803, she encountered the Catholic faith and was received into the Church in 1805 despite severe hardship.',
      'In 1809 she established the Sisters of Charity of St. Joseph’s in Emmitsburg, Maryland, adopting the Rule of Saint Vincent de Paul and Saint Louise de Marillac and founding the first free Catholic parochial school in the United States.',
      'She died on 4 January 1821 and was canonized on 14 September 1975 as the first native-born saint of the United States.',
    ].join('\n\n'),
  },

  'saint-catherine-laboure': {
    vi: [
      'Thánh nữ Catherine Labouré (1806–1876), tên khai sinh là Zoé Labouré, sinh ngày 02/05/1806 tại làng Fain-lès-Moutiers, vùng Burgundy (Pháp), là con thứ tám trong một gia đình nông dân đông con. Mồ côi mẹ năm mới 9 tuổi, cô bé Zoé trèo lên ghế ôm lấy tượng Đức Mẹ và thưa: “Lạy Mẹ, từ nay Mẹ là Mẹ của con.” Sau nhiều năm đảm đương công việc đồng áng và gia đình cho cha, đến năm 24 tuổi ngài mới thực hiện được ước nguyện gia nhập Tu Hội Nữ Tử Bác Ái tại Nhà Mẹ số 140 Rue du Bac (Paris).',
      'Trong thời gian tập viện năm 1830, Đức Trinh Nữ Maria đã ba lần hiện ra với ngài tại Nhà nguyện Rue du Bac. Đặc biệt ngày 27/11/1830, Đức Mẹ đứng trên địa cầu, đôi bàn tay tỏa chiếu muôn tia sáng ân sủng và truyền dạy đúc Ảnh Phép Lạ với lời kinh: “Lạy Mẹ Maria Vô Nhiễm Nguyên Tội, xin cầu cho chúng con hằng chạy đến kêu xin Mẹ.” Ngài giữ kín bí mật thị nhân suốt 46 năm, chỉ trình bày với cha giải tội Jean-Marie Aladel, CM để truyền bá mẫu ảnh cứu độ khắp thế giới.',
      'Sau tập viện, ngài được sai đến Nhà dưỡng lão Enghien (Reuilly, Paris) và sống âm thầm suốt 46 năm trong những công việc tầm thường nhất: chăm sóc người già neo đơn, trực cổng, chăm nuôi gia cầm và phục vụ nhà bếp. Giữa sự ẩn dật khiêm tốn ấy, ngài luôn kết hợp mật thiết với Đức Kitô Thánh Thể. Ngài qua đời ngày 31/12/1876; thi hài ngài vẫn còn nguyên vẹn cho đến ngày nay tại Nhà nguyện Rue du Bac. Ngài được Đức Giáo Hoàng Piô XII tôn phong hiển thánh năm 1947.',
      'Lời nguyện: Lạy Chúa, Chúa đã dùng sự đơn sơ của Thánh nữ Catherine Labouré để tỏ bày kho tàng ân sủng của Đức Mẹ Vô Nhiễm; xin cho chúng con biết sống khiêm nhường, tin cậy và tận hiến trọn đời cho Mẹ.',
    ].join('\n\n'),
    en: [
      'Saint Catherine Labouré (1806–1876) was born in Burgundy, France, and entered the Daughters of Charity at Rue du Bac in Paris in 1830. During her novitiate, the Blessed Virgin Mary appeared to her and entrusted her with the mission of having the Miraculous Medal struck.',
      'Keeping her identity as the visionary completely secret for 46 years, she spent the rest of her life at the Hospice of Enghien caring humbly for the elderly and serving as portress.',
      'She died on 31 December 1876 and was canonized by Pope Pius XII in 1947; her incorrupt body rests in the Chapel of Our Lady of the Miraculous Medal in Paris.',
    ].join('\n\n'),
  },

  'saint-francis-regis-clet': {
    vi: [
      'Thánh Phanxicô Régis Clet (1748–1820) sinh ngày 19/08/1748 tại thành phố Grenoble (Pháp) trong một gia đình Công Giáo đạo đức đông con. Năm 1769, ngài gia nhập Tu Hội Truyền Giáo tại Lyon, thụ phong linh mục năm 1773 và suốt 15 năm đảm nhận giảng dạy Thần học Luân lý tại Chủng viện Annecy trước khi được bổ nhiệm làm Giám đốc Tập viện tại Nhà Mẹ Saint-Lazare (Paris).',
      'Khi Cách mạng Pháp bùng nổ và Nhà Mẹ bị cướp phá năm 1789, ở tuổi 43 ngài xin lên đường truyền giáo tại Trung Hoa để kế tục công cuộc rao giảng Tin Mừng. Đặt chân đến Macao năm 1791, rồi tiến sâu vào vùng Hồ Quảng (Hồ Bắc – Hồ Nam), ngài sống khắc khổ giữa dân nghèo, vượt núi băng sông trong suốt gần 30 năm để ban các Bí tích, củng cố đức tin các cộng đoàn tín hữu và đào tạo hàng giáo sĩ bản quốc giữa những đợt bách hại khốc liệt.',
      'Năm 1819, vì bị phản bội, ngài bị bắt giải về Vũ Xương (Wuchang), chịu tra tấn dã man bằng nhục hình nhưng vẫn giữ nét mặt bình an và cầu nguyện cho kẻ bắt bớ mình. Ngày 18/02/1820, ngài bị xử giảo trên thập giá gỗ tại Vũ Xương ở tuổi 72, hiến dâng trọn đời cho Giáo Hội tại Á Đông. Ngài được Đức Giáo Hoàng Gioan Phaolô II tôn phong hiển thánh ngày 01/10/2000 trong nhóm 120 Thánh Tử đạo Trung Hoa.',
      'Lời nguyện: Lạy Chúa, Chúa đã ban cho Thánh linh mục Phanxicô Régis Clet lòng kiên trung bất khuất giữa gian truân truyền giáo; xin khơi dậy trong chúng con ngọn lửa nhiệt thành rao giảng Tin Mừng cho muôn dân.',
    ].join('\n\n'),
    en: [
      'Saint Francis Régis Clet (1748–1820) was born in Grenoble, France, joined the Congregation of the Mission in 1769, and served as seminary professor and Novice Master at Saint-Lazare in Paris.',
      'Departing for China in 1791 at age 43, he labored for nearly thirty years in Huguang (Hubei and Hunan), enduring poverty and persecution while nurturing local Christian communities.',
      'Betrayed in 1819, tortured in Wuchang, and strangled on a wooden cross on 18 February 1820, he was canonized by Pope John Paul II on 1 October 2000.',
    ].join('\n\n'),
  },

  'saint-john-gabriel-perboyre': {
    vi: [
      'Thánh Gioan Gabriel Perboyre (1802–1840) chào đời ngày 06/01/1802 tại Le Puech (Montgesty, Pháp) trong một gia đình nông dân đạo đức có nhiều người dâng mình cho Chúa. Chịu ảnh hưởng từ người chú là linh mục Jacques Perboyre, CM và lòng thương nhớ người em ruột Louis qua đời trên đường đi truyền giáo Trung Hoa, ngài gia nhập Tu Hội Truyền Giáo năm 1818, thụ phong linh mục ngày 23/09/1826 và sớm nổi tiếng về tài sư phạm cùng đời sống cầu nguyện sâu lắng khi làm Giám đốc Chủng viện Saint-Flour rồi Phó Giám đốc Tập viện Paris.',
      'Dù sức khỏe yếu, ngài tha thiết xin tiếp bước người em sang Trung Hoa và cập bến Macao năm 1835. Sau khi học tiếng Hoa và hóa trang theo phong tục bản xứ, ngài lên đường đến miền Hà Nam và Hồ Bắc. Chỉ trong vài năm ngắn ngủi giữa cảnh đói kém và truy nã gắt gao, ngài miệt mài thăm viếng các họ đạo hẻo lánh, chăm sóc bệnh nhân và rao giảng Tin Mừng với lòng khiêm nhu đặc biệt.',
      'Tháng 09/1839, ngài bị một tân tòng bán đứng với giá ba mươi lạng bạc và bị giải về Vũ Xương. Suốt một năm ròng chịu hơn hai mươi phiên tra khảo tàn khốc, bị đánh đập, bỏ đói và ép đạp lên Thánh Giá, ngài kiên quyết tuyên xưng Đức Kitô là Thiên Chúa duy nhất. Ngày 11/09/1840, ngài bị treo và xử giảo trên thập giá gỗ tại Vũ Xương, nên đồng hình đồng dạng trọn vẹn với cuộc Thương Khó Chúa Giêsu. Ngài được Đức Giáo Hoàng Gioan Phaolô II tôn phong hiển thánh ngày 02/06/1996 — vị Thánh tử đạo tiên khởi của Trung Hoa.',
      'Lời nguyện: Lạy Chúa, Chúa đã biến đổi Thánh Gioan Gabriel Perboyre nên giống Đức Kitô chịu đóng đinh; xin ban cho chúng con tình yêu nồng nàn với Thánh Giá và lòng trung tín trọn vẹn với sứ mạng truyền giáo.',
    ].join('\n\n'),
    en: [
      'Saint John Gabriel Perboyre (1802–1840), born in Le Puech, France, joined the Congregation of the Mission in 1818 and was ordained a priest in 1826. After serving as seminary rector and sub-director of novices in Paris, he departed for China in 1835.',
      'Ministering tirelessly in Henan and Hubei, he was betrayed in September 1839, endured a full year of brutal interrogations in Wuchang, and was strangled on a wooden cross on 11 September 1840.',
      'He was canonized by Pope John Paul II on 2 June 1996 as the first canonized martyr of China.',
    ].join('\n\n'),
  },

  'saint-justin-de-jacobis': {
    vi: [
      'Thánh Justin de Jacobis (1800–1860) sinh ngày 09/10/1800 tại San Fele (miền nam nước Ý) trong một gia đình có mười bốn người con. Ngài gia nhập Tu Hội Truyền Giáo tại Naples năm 1818, thụ phong linh mục năm 1824 và sớm được yêu mến qua sứ vụ giảng đại phúc miền quê, chăm sóc nạn nhân dịch tả năm 1836–1837 cũng như tài quản trị khi làm Bề trên cộng đoàn Lecce và Naples.',
      'Năm 1839, Tòa Thánh bổ nhiệm ngài làm Phủ doãn Tông tòa đầu tiên tại Abyssinia (Ethiopia). Đặt chân đến vùng đất cổ kính có truyền thống Kitô giáo lâu đời nhưng nhiều chia rẽ, ngài chọn con đường đối thoại bằng tình yêu, học ngôn ngữ bản địa (Amharic, Tigrinya và Ge’ez), tôn trọng lễ nghi Đông phương Ethiopia và sống nghèo khó hòa mình với dân bản xứ. Người dân kính trọng gọi ngài là “Abuna Yaqob” — Cha Giacôbê.',
      'Được tấn phong Giám mục năm 1849, ngài đặt trọng tâm vào việc đào tạo hàng giáo sĩ bản địa thánh thiện, trong đó có Chân phước tử đạo Ghebre Michael. Những năm cuối đời chịu lưu đày và bách hại dữ dội, ngài vẫn kiên trì dẫn dắt đoàn chiên và qua đời trên đường hành trình truyền giáo tại thung lũng Aligede ngày 31/07/1860. Ngài được Đức Giáo Hoàng Phaolô VI tôn phong hiển thánh ngày 26/10/1975.',
      'Lời nguyện: Lạy Chúa, Chúa đã đặt Thánh Giám mục Justin de Jacobis làm chứng nhân hiền hòa của sự hiệp nhất và hội nhập văn hóa tại Ethiopia; xin giúp chúng con biết rao giảng Tin Mừng bằng chính đời sống khiêm nhường và yêu thương.',
    ].join('\n\n'),
    en: [
      'Saint Justin de Jacobis (1800–1860), born in San Fele, Italy, entered the Congregation of the Mission in 1818 and was ordained in 1824. In 1839 he was appointed first Prefect Apostolic of Abyssinia (Ethiopia).',
      'Known affectionately as “Abuna Yaqob,” he mastered local languages, respected the Ethiopian Ge’ez liturgical rite, lived in evangelical poverty, and formed indigenous clergy including Blessed Ghebre Michael.',
      'Consecrated bishop in 1849, he endured exile and persecution before dying on a missionary journey on 31 July 1860. He was canonized by Pope Paul VI in 1975.',
    ].join('\n\n'),
  },

  'saint-jeanne-antide-thouret': {
    vi: [
      'Thánh nữ Jeanne-Antide Thouret (1765–1826) sinh ngày 27/11/1765 tại Sancey-le-Long, vùng Franche-Comté (Pháp). Mồ côi mẹ năm 16 tuổi, ngài sớm gánh vác công việc gia đình trước khi gia nhập Tu Hội Nữ Tử Bác Ái Thánh Vinh Sơn Phaolô tại Paris năm 1787. Khi Cách mạng Pháp giải tán các dòng tu năm 1793, ngài buộc phải rời Paris nhưng vẫn kiên trung sống lời khấn giữa cảnh truy nã, chăm sóc bệnh nhân và dạy giáo lý chui cho trẻ em.',
      'Năm 1799, theo lời khuyên của các vị mục tử tại Besançon, ngài mở trường học miễn phí cho bé gái nghèo, lập bếp súp phát chẩn và chăm sóc bệnh nhân tận nhà, từ đó khai sinh Hội dòng Nữ Tử Bác Ái Besançon (Sisters of Charity of Saint Jeanne-Antide) mang trọn linh đạo của Thánh Vinh Sơn Phaolô. Năm 1810, ngài đưa Hội dòng sang Naples (Ý) chăm sóc bệnh viện lớn nhất thành phố và mở rộng sứ vụ khắp nước Ý, Thụy Sĩ và Pháp.',
      'Những năm cuối đời, dù phải chịu nỗi đau hiểu lầm và sự phân tách đầy thử thách từ chính giáo phận quê nhà, ngài vẫn giữ lòng vâng phục tuyệt đối với Tòa Thánh và sự tha thứ hoàn toàn. Ngài qua đời tại Naples ngày 24/08/1826 và được Đức Giáo Hoàng Piô XI tôn phong hiển thánh ngày 14/01/1934.',
      'Lời nguyện: Lạy Chúa, Chúa đã ban cho Thánh nữ Jeanne-Antide Thouret lòng can đảm vượt qua thử thách để phục vụ bệnh nhân và trẻ em nghèo; xin giúp chúng con luôn kiên trì trong đức ái và sự hiệp thông với Giáo Hội.',
    ].join('\n\n'),
    en: [
      'Saint Jeanne-Antide Thouret (1765–1826) entered the Daughters of Charity in Paris in 1787 and remained faithful to her vocation throughout the persecutions of the French Revolution.',
      'In 1799 she opened a free school and soup kitchen in Besançon, founding the Sisters of Charity under the spirit of Saint Vincent de Paul and expanding her mission to Naples and across Italy and Switzerland.',
      'She died in Naples on 24 August 1826 and was canonized by Pope Pius XI in 1934.',
    ].join('\n\n'),
  },

  'saint-pier-giorgio-frassati': {
    vi: [
      'Thánh Pier Giorgio Frassati (1901–1925) chào đời ngày 06/04/1901 tại Turin (Ý) trong một gia đình giàu có và có ảnh hưởng lớn: thân phụ ngài là nhà sáng lập nhật báo danh tiếng La Stampa kiêm Thượng nghị sĩ. Dù lớn lên trong nhung lụa, Pier Giorgio sớm chọn lối sống giản dị, say mê Thánh Thể hằng ngày, yêu thiên nhiên và những chuyến leo núi Alps cùng bạn bè với khẩu hiệu nổi tiếng: “Verso l’alto” — Hướng lên cao.',
      'Năm 17 tuổi, ngài gia nhập Hội Thánh Vinh Sơn Phaolô (SSVP) và âm thầm dành hầu hết thời gian rảnh rỗi cùng tiền tiêu vặt để thăm viếng, mang thuốc men, than sưởi và lương thực đến tận những căn gác xép tồi tàn nhất của thành phố Turin. Ngài theo học ngành kỹ sư mỏ với ước nguyện sống giữa công nhân hầm mỏ để làm chứng cho Đức Kitô và bênh vực công bằng xã hội. Thậm chí gia đình ngài cũng không hề hay biết quy mô công việc bác ái âm thầm ấy cho đến ngày tang lễ.',
      'Vì tiếp xúc thường xuyên với các bệnh nhân nghèo, ngài nhiễm bệnh bại liệt thể tối cấp và qua đời chỉ sau sáu ngày phát bệnh vào ngày 04/07/1925 khi mới 24 tuổi. Trong đám tang ngài, hàng ngàn người nghèo thành Turin đổ ra chật kín đường phố khóc thương “vị thánh của họ”. Ngài được Đức Giáo Hoàng Gioan Phaolô II phong Chân phước năm 1990 và được Giáo Hội tuyên phong hiển thánh trong Năm Thánh 2025, trở thành mẫu gương rực sáng cho giới trẻ và Gia đình Vinh Sơn.',
      'Lời nguyện: Lạy Chúa, Chúa đã làm cho tuổi trẻ của Thánh Pier Giorgio Frassati tỏa sáng bằng tình yêu Thánh Thể và lòng tận tụy âm thầm với người nghèo; xin cho giới trẻ hôm nay luôn biết vươn cao hướng về Chúa.',
    ].join('\n\n'),
    en: [
      'Saint Pier Giorgio Frassati (1901–1925), born into a prominent family in Turin, combined daily Eucharistic devotion, joyful friendship, and mountaineering (“Verso l’alto”) with heroic hidden charity.',
      'Joining the Society of Saint Vincent de Paul at age 17, he quietly brought food, medicine, and dignity to the slums of Turin while studying mining engineering to stand beside workers.',
      'Contracting polio from the sick he served, he died at age 24 on 4 July 1925, mourned by thousands of the city’s poor. He was canonized in 2025 as a luminous witness for Catholic youth.',
    ].join('\n\n'),
  },

  'saint-giuseppe-moscati': {
    vi: [
      'Thánh Giuse Moscati (1880–1927) sinh ngày 25/07/1880 tại Benevento (Ý) và sớm chuyển đến Naples cùng gia đình. Tốt nghiệp xuất sắc ngành Y khoa năm 1903, ngài trở thành bác sĩ trưởng tại Bệnh viện Incurabili và giáo sư nghiên cứu sinh hóa nổi tiếng tại Đại học Naples, tiên phong đưa liệu pháp insulin vào nước Ý để cứu sống bệnh nhân tiểu đường.',
      'Được đào tạo trong tinh thần bác ái Vinh Sơn và gắn bó mật thiết với các hoạt động của Hội SSVP cũng như cộng tác chặt chẽ với các Nữ Tử Bác Ái tại bệnh viện, ngài xem mỗi bệnh nhân là hiện thân sống động của Chúa Giêsu đau khổ. Không chỉ khám chữa bệnh miễn phí cho dân nghèo tại phòng mạch riêng, ngài còn thường lén kẹp tiền vào đơn thuốc để bệnh nhân đủ tiền mua thuốc và bồi dưỡng, đồng thời không ngại mạo hiểm tính mạng cứu bệnh nhân trong vụ phun trào núi lửa Vesuvius năm 1906 và đại dịch tả năm 1911.',
      'Mỗi ngày của vị bác sĩ thánh thiện đều bắt đầu bằng Thánh Lễ và rước lễ sốt sắng, coi khoa học chân chính luôn song hành cùng đức tin và lòng nhân ái. Ngài đột ngột qua đời ngay trên ghế làm việc sau buổi thăm khám cho người nghèo vào ngày 12/04/1927 ở tuổi 46, và được Đức Giáo Hoàng Gioan Phaolô II tôn phong hiển thánh ngày 25/10/1987.',
      'Lời nguyện: Lạy Chúa, Chúa đã ban cho Thánh bác sĩ Giuse Moscati tài năng y học kết hợp với trái tim đầy lòng xót thương; xin giúp các nhân viên y tế và mọi tín hữu biết phục vụ sự sống bằng tình yêu quảng đại.',
    ].join('\n\n'),
    en: [
      'Saint Giuseppe Moscati (1880–1927) was a renowned physician, biochemist, and professor at the University of Naples who treated the medical profession as an apostolate of mercy.',
      'Closely allied with the Vincentian spirit and hospital Daughters of Charity, he treated the poor without charge, slipped money into their prescriptions, and risked his life during the 1906 Vesuvius eruption and 1911 cholera epidemic.',
      'He died on 12 April 1927 at age 46 and was canonized by Pope John Paul II in 1987.',
    ].join('\n\n'),
  },

  'saint-luigi-guanella': {
    vi: [
      'Thánh Luigi Guanella (1842–1915) chào đời ngày 19/12/1842 tại Fraciscio, thung lũng núi Alps miền bắc nước Ý, trong một gia đình nông dân đông con sống đậm đà đức tin. Thụ phong linh mục năm 1866, ngài sớm chịu ảnh hưởng sâu sắc từ Thánh Gioan Bosco và đặc biệt từ linh đạo bác ái của Thánh Vinh Sơn Phaolô cũng như Thánh Giuse Bênêđictô Cottolengo.',
      'Năm 1886, cộng tác với Chân phước Chiara Bosatta tại Como, ngài thiết lập Nhà Thiên Chúa Quan Phòng và sáng lập hai hội dòng: Dòng Nữ Tử Đức Mẹ Quan Phòng và Dòng Tôi Tớ Đức Ái (Servants of Charity). Sứ mạng của ngài hướng trọn về những con người bị xã hội gạt ra bên lề nhất: trẻ em khuyết tật trí tuệ và thể chất, người già neo đơn, bệnh nhân mãn tính và những kẻ bị bỏ rơi, với châm ngôn bất hủ “Bánh và Chúa” (Bread and the Lord).',
      'Ngài mở rộng các trung tâm bác ái khắp nước Ý, sang Thụy Sĩ và Hoa Kỳ, luôn nhấn mạnh việc đồng hành nâng đỡ các bệnh nhân hấp hối qua Hiệp hội Thánh Giuse. Ngài qua đời tại Como ngày 24/10/1915 và được Đức Giáo Hoàng Bênêđictô XVI tôn phong hiển thánh ngày 23/10/2011.',
      'Lời nguyện: Lạy Chúa là Cha giàu lòng quan phòng, Chúa đã chọn Thánh linh mục Luigi Guanella làm người cha của những anh chị em khuyết tật và cô đơn; xin dạy chúng con biết trao ban tình thương không biên giới.',
    ].join('\n\n'),
    en: [
      'Saint Luigi Guanella (1842–1915), born in the Italian Alps and ordained in 1866, founded the Daughters of Saint Mary of Providence and the Servants of Charity.',
      'Inspired by the Vincentian charism of Providence, he dedicated his life to people with intellectual and physical disabilities, abandoned children, and the lonely elderly across Italy, Switzerland, and the United States.',
      'He died in Como on 24 October 1915 and was canonized by Pope Benedict XVI in 2011.',
    ].join('\n\n'),
  },

  'saint-joseph-cafasso': {
    vi: [
      'Thánh Giuse Cafasso (1811–1860) sinh ngày 15/01/1811 tại Castelnuovo d’Asti (Ý), cùng quê hương với Thánh Gioan Bosco. Mang thể hình nhỏ bé và dị tật cột sống bẩm sinh, nhưng ngài sở hữu trí tuệ sắc bén và trái tim mục tử bao dung. Sau khi thụ phong linh mục năm 1833, ngài theo học rồi trở thành giáo sư Thần học Luân lý và Giám đốc Học viện Giáo sĩ (Convitto Ecclesiastico) tại Turin.',
      'Tại Turin, ngài đóng vai trò chủ chốt trong việc đào tạo một thế hệ linh mục thánh thiện mang đậm tinh thần truyền giáo và bác ái của Thánh Vinh Sơn Phaolô — trong đó có Thánh Gioan Bosco và nhiều vị sáng lập dòng tu nổi tiếng thế kỷ XIX. Ngài còn nổi danh là vị giải tội khôn ngoan, kiên nhẫn giải thoát các tâm hồn khỏi tinh thần khắc nghiệt của thuyết Jansenism để gặp gỡ lòng thương xót Chúa.',
      'Đặc biệt, ngài dành tình thương lớn lao cho các phạm nhân và tử tù trong các nhà lao khắc nghiệt tại Turin, kiên trì thăm viếng, an ủi, đồng hành đưa nhiều tử tù sám hối trở về với Chúa cho đến tận pháp trường, nên được người đời trìu mến gọi là “Linh mục của giá treo cổ”. Ngài qua đời ngày 23/06/1860 và được Đức Giáo Hoàng Piô XII tôn phong hiển thánh năm 1947.',
      'Lời nguyện: Lạy Chúa, Chúa đã đặt Thánh Giuse Cafasso làm mẫu gương đào tạo linh mục và người bạn đồng hành đầy xót thương của các tù nhân; xin cho chúng con biết trở thành khí cụ bình an và tha thứ của Chúa.',
    ].join('\n\n'),
    en: [
      'Saint Joseph Cafasso (1811–1860), born in Castelnuovo d’Asti, Italy, was ordained in 1833 and became Rector of the Ecclesiastical College in Turin, forming a generation of holy priests including Saint John Bosco.',
      'Deeply rooted in Vincentian pastoral charity, he spent decades visiting prisoners and accompanying men condemned to death with tender mercy, earning the title “Priest of the Gallows.”',
      'He died on 23 June 1860 and was canonized by Pope Pius XII in 1947.',
    ].join('\n\n'),
  },

  'blessed-frederic-ozanam': {
    vi: [
      'Chân phước Antoine-Frédéric Ozanam (1813–1853) sinh ngày 23/04/1813 tại Milan trong một gia đình trí thức Công Giáo người Pháp và trưởng thành tại Lyon. Khi lên Paris theo học Luật và Văn chương tại Đại học Sorbonne giữa bầu khí thế tục hóa gay gắt, trước lời thách thức của các sinh viên vô thần hỏi rằng “Giáo Hội Công Giáo ngày nay đang làm gì cho người nghèo?”, chàng sinh viên 20 tuổi Frédéric cùng sáu người bạn đã quyết tâm trả lời bằng chính hành động yêu thương cụ thể.',
      'Ngày 23/04/1833, ngài đồng sáng lập Hội Bác Ái đầu tiên, đặt dưới sự bảo trợ của Thánh Vinh Sơn Phaolô — chính là khởi nguồn của Hiệp hội Thánh Vinh Sơn Phaolô (SSVP) lan rộng khắp năm châu ngày nay. Dưới sự hướng dẫn thiết thực của Chân phước Nữ Tử Bác Ái Rosalie Rendu tại khu ổ chuột Mouffetard, các sinh viên đích thân đến tận nhà từng hộ nghèo, mang bánh mì, củi sưởi và trên hết là tình bằng hữu tôn trọng phẩm giá con người.',
      'Trở thành giáo sư Văn học nước ngoài lừng danh tại Đại học Sorbonne, người chồng mẫu mực của bà Amélie Soulacroix và người cha yêu thương của bé Marie, ngài vừa tiên phong cổ vũ Học thuyết Xã hội Công Giáo vừa sống trọn ơn gọi giáo dân dấn thân. Kiệt sức vì lao nhọc và bệnh tật, ngài qua đời tại Marseille ngày 08/09/1853 khi mới 40 tuổi, và được Đức Giáo Hoàng Gioan Phaolô II phong Chân phước tại Nhà thờ Đức Bà Paris ngày 22/08/1997.',
      'Lời nguyện: Lạy Chúa, Chúa đã dùng Chân phước Frédéric Ozanam để khơi dậy ơn gọi bác ái giáo dân phục vụ người nghèo trong công lý và tình huynh đệ; xin giúp chúng con biết biến đức tin thành hành động yêu thương sống động.',
    ].join('\n\n'),
    en: [
      'Blessed Antoine-Frédéric Ozanam (1813–1853) was a French scholar, Sorbonne professor, and devoted husband and father. At age 20 in Paris, challenged to prove the living charity of the Catholic Church, he co-founded the Society of Saint Vincent de Paul (SSVP) on 23 April 1833.',
      'Guided by Blessed Rosalie Rendu in the Mouffetard slums, he pioneered personal home visits to the poor and championed Catholic social justice.',
      'He died on 8 September 1853 at age 40 and was beatified by Pope John Paul II in Notre-Dame de Paris on 22 August 1997.',
    ].join('\n\n'),
  },

  'blessed-rosalie-rendu': {
    vi: [
      'Chân phước Rosalie Rendu (1786–1856), tên khai sinh là Jeanne-Marie Rendu, sinh ngày 09/09/1786 tại Confort vùng núi Jura (Pháp). Thời thơ ấu lớn lên giữa cơn bão Cách mạng Pháp khi gia đình ngài can đảm che giấu các linh mục trung thành với Tòa Thánh, cô bé Jeanne-Marie sớm thấm nhuần lòng can đảm và đức tin sâu sắc. Năm 1802, ngài gia nhập Tu Hội Nữ Tử Bác Ái tại Paris và được gửi đến khu Mouffetard — khu phố nghèo đói, bệnh tật và bất ổn bậc nhất thủ đô.',
      'Suốt 54 năm gắn bó trọn vẹn với khu Mouffetard, Sơ Rosalie biến ngôi nhà nhỏ phố Lourcine thành trạm cứu tế đa năng: mở trạm xá miễn phí, trường học cho con em công nhân, nhà trẻ, viện dưỡng lão, văn phòng giới thiệu việc làm và bếp súp cho hàng ngàn gia đình khốn khổ. Ngài cũng là người mẹ thiêng liêng trực tiếp hướng dẫn Chân phước Frédéric Ozanam và nhóm sinh viên tiên khởi của Hội SSVP cách tiếp cận và tôn trọng người nghèo như “chủ nhân của mình”.',
      'Trong các cuộc nổi dậy đẫm máu năm 1830 và 1848 cũng như hai trận đại dịch tả khốc liệt, ngài không quản hiểm nguy leo lên chiến lũy cứu thương binh thuộc mọi phe phái, được cả quân đội lẫn người dân nghèo tôn vinh là “Người Mẹ của người nghèo”. Dù được trao Huân chương Bắc Đẩu Bội Tinh năm 1852, ngài vẫn sống khiêm hạ cho đến ngày mất 07/02/1856, với hơn 50.000 người dân Paris đưa tiễn. Ngài được Đức Giáo Hoàng Gioan Phaolô II phong Chân phước ngày 09/11/2003.',
      'Lời nguyện: Lạy Chúa, Chúa đã làm cho Chân phước Rosalie Rendu trở nên dấu chỉ sáng ngời của lòng thương xót giữa đô thị nghèo khổ; xin giúp chúng con biết gặp gỡ Chúa trong từng anh chị em túng thiếu.',
    ].join('\n\n'),
    en: [
      'Blessed Rosalie Rendu (1786–1856) entered the Daughters of Charity in 1802 and spent 54 years serving Paris’s poorest neighborhood, the Mouffetard district.',
      'She founded clinics, schools, nurseries, and soup kitchens, risked her life on the barricades during the 1848 revolution to aid the wounded, and mentored Blessed Frédéric Ozanam and the first members of the Society of Saint Vincent de Paul.',
      'She died on 7 February 1856, mourned by 50,000 Parisians, and was beatified by Pope John Paul II on 9 November 2003.',
    ].join('\n\n'),
  },

  'blessed-marco-antonio-durando': {
    vi: [
      'Chân phước Marc Antonio Durando (1801–1880) chào đời ngày 22/05/1801 tại Mondovì (vùng Piedmont, Ý) trong một gia đình có nhiều người nổi tiếng về học thức và chính trị. Với khát vọng mãnh liệt đi truyền giáo tại Trung Hoa, ngài gia nhập Tu Hội Truyền Giáo năm 1818 và thụ phong linh mục năm 1824. Dù bề trên giữ ngài ở lại nước Ý vì nhu cầu cấp bách tại địa phương, ngài vẫn giữ trọn ngọn lửa truyền giáo suốt cuộc đời.',
      'Từ năm 1837 đến lúc qua đời năm 1880, ngài đảm nhận chức Giám tỉnh Tu Hội Truyền Giáo miền Bắc nước Ý tại Turin suốt 43 năm đầy biến động lịch sử. Ngài phục hồi mạnh mẽ đời sống truyền giáo bình dân, thành lập Hội Truyền Bá Đức Tin tại Turin, trực tiếp đón các Nữ Tử Bác Ái từ Pháp sang Ý phục vụ bệnh viện, quân y và người nghèo, đồng thời đồng hành linh hướng với nhiều tâm hồn thánh thiện thời bấy giờ.',
      'Đặc biệt năm 1865, cùng với Tôi Tớ Chúa Luigia Borgiotti, ngài sáng lập Dòng Nữ Tu Nadarét (Compagnia della Passione di Gesù Nazareno) chuyên chăm sóc các bệnh nhân nghèo tận nhà và giáo dục trẻ em bị bỏ rơi. Ngài qua đời trong hương thơm nhân đức tại Turin ngày 10/12/1880 và được Đức Giáo Hoàng Gioan Phaolô II phong Chân phước ngày 20/10/2002.',
      'Lời nguyện: Lạy Chúa, Chúa đã ban cho Chân phước Marc Antonio Durando trái tim mục tử khôn ngoan và nhiệt huyết truyền giáo không mệt mỏi; xin giúp chúng con trung thành phục vụ Giáo Hội và người nghèo theo gương ngài.',
    ].join('\n\n'),
    en: [
      'Blessed Marco Antonio Durando (1801–1880), born in Mondovì, Italy, joined the Congregation of the Mission in 1818 and was ordained in 1824. Serving for 43 years as Provincial Superior in Turin, he revitalized popular missions and introduced the Daughters of Charity to northern Italy.',
      'In 1865 he co-founded the Sisters of Jesus of Nazareth to care for the sick poor in their homes and educate abandoned children.',
      'He died in Turin on 10 December 1880 and was beatified by Pope John Paul II on 20 October 2002.',
    ].join('\n\n'),
  },

  'blessed-jan-havlik': {
    vi: [
      'Chân phước Ján Havlík (1928–1965) sinh ngày 12/02/1928 tại làng Vlčkovany (nay là Dubovce, Slovakia) trong một gia đình nông dân Công Giáo đạo hạnh. Nuôi dưỡng ước mơ trở thành linh mục thừa sai từ thuở thiếu thời, năm 1943 ngài theo học Tiểu chủng viện Tu Hội Truyền Giáo tại Banská Bystrica rồi bước vào Tập viện CM năm 1949 ngay trước khi chế độ độc tài cộng sản giải tán toàn bộ các dòng tu tại Tiệp Khắc.',
      'Bị cưỡng bức lao động và bắt giữ cùng các bạn chủng sinh năm 1951 vì kiên trì học thần học bí mật để giữ vững ơn gọi linh mục, ngài bị kết án tù nặng và đày đến các trại lao động khổ sai khắc nghiệt nhất, đặc biệt là mỏ uranium Jáchymov. Giữa sự tra tấn thể xác, bức xạ độc hại và nhục mạ tinh thần kéo dài suốt 11 năm tù đày (1951–1962), Ján vẫn âm thầm truyền lửa hy vọng, chia sẻ khẩu phần ít ỏi và trở thành “người truyền giáo trong trại tù” nâng đỡ các bạn tù khác.',
      'Khi được trả tự do năm 1962, sức khỏe ngài đã hoàn toàn suy kiệt vì di chứng tra tấn và lao động khổ sai. Dù không kịp thực hiện ước nguyện thụ phong linh mục trên trần thế, ngài đã dâng trọn cuộc đời làm lễ tế trung thành với Đức Kitô và Tu Hội. Ngài qua đời ngày 27/12/1965 ở tuổi 37 tại Skalica và được Đức Hồng y Marcello Semeraro (đại diện Đức Giáo Hoàng Phanxicô) tôn phong Chân phước Tử đạo ngày 31/08/2024 tại Šaštín (Slovakia).',
      'Lời nguyện: Lạy Chúa, Chúa đã ban cho Chân phước chủng sinh Ján Havlík lòng trung tín anh dũng giữa ngục tù và đau khổ; xin củng cố đức tin của chúng con và chúc lành cho các ơn gọi linh mục, tu sĩ hôm nay.',
    ].join('\n\n'),
    en: [
      'Blessed Ján Havlík (1928–1965) was born in Slovakia and entered the Congregation of the Mission novitiate in 1949 just before the Communist regime suppressed religious orders in Czechoslovakia.',
      'Arrested in 1951 for continuing clandestine theological studies, he endured eleven years of brutal interrogation and forced labor in the Jáchymov uranium mines, steadfastly supporting fellow prisoners with quiet courage and faith.',
      'Released with shattered health in 1962, he died on 27 December 1965 at age 37 and was beatified as a martyr on 31 August 2024 in Šaštín, Slovakia.',
    ].join('\n\n'),
  },

  'blessed-marta-wiecka': {
    vi: [
      'Chân phước Marta Anna Wiecka (1874–1904) chào đời ngày 12/01/1874 tại Nowy Wiec (Ba Lan) trong một gia đình nông dân đông con, sâu sắc lòng sùng kính Đức Mẹ. Năm 18 tuổi, ngài gia nhập Tu Hội Nữ Tử Bác Ái tại Kraków và được sai phục vụ tại nhiều bệnh viện ở Lviv, Podhajce, Bochnia và cuối cùng là Bệnh viện thị trấn Śniatyn (nay thuộc Ukraine), nơi quy tụ bệnh nhân thuộc nhiều sắc tộc và tôn giáo khác nhau.',
      'Dù từng phải chịu những lời vu khống cay nghiệt đầy oan ức, Sơ Marta vẫn đáp lại bằng sự tha thứ, kiên trì phục vụ bệnh nhân với nụ cười hiền hậu và tận tụy chăm sóc cả phần xác lẫn phần hồn cho họ. Bệnh nhân người Ba Lan, Ukraine lẫn Do Thái đều kính mến gọi ngài là “Sơ Mẹ” vì sự công bằng và trái tim ấm áp không phân biệt.',
      'Tháng 05/1904, khi một phòng bệnh cần phải khử trùng khẩn cấp sau ca bệnh thương hàn nguy hiểm, ngài đã tự nguyện nhận làm thay cho một nam nhân viên trẻ đang có vợ con nhỏ để bảo vệ gia đình anh. Hậu quả là ngài bị lây nhiễm sốt thương hàn ác tính và qua đời ngày 30/05/1904 khi mới tròn 30 tuổi, trọn vẹn lời Chúa dạy “không có tình thương nào cao cả hơn tình thương của người đã hy sinh tính mạng vì bạn hữu”. Ngài được phong Chân phước ngày 24/05/2008 tại Lviv.',
      'Lời nguyện: Lạy Chúa, Chúa đã làm cho Chân phước Marta Wiecka trở nên chứng nhân cao đẹp của đức ái hiến mạng vì tha nhân; xin dạy chúng con biết sống quảng đại và quên mình trong từng bổn phận hằng ngày.',
    ].join('\n\n'),
    en: [
      'Blessed Marta Anna Wiecka (1874–1904), born in Poland, joined the Daughters of Charity in Kraków at age 18 and served faithfully as a hospital nurse in Lviv, Bochnia, and Śniatyn.',
      'Beloved by Polish, Ukrainian, and Jewish patients alike for her tender impartiality, she volunteered in May 1904 to disinfect a typhus isolation room in place of a young married hospital worker.',
      'Contracting typhus, she offered her life and died on 30 May 1904 at age 30. She was beatified in Lviv on 24 May 2008.',
    ].join('\n\n'),
  },

  'blessed-ghebre-michael': {
    vi: [
      'Chân phước Ghebre Michael (1791–1855) sinh khoảng năm 1791 tại Mertule Maryam, vùng Gojjam (Ethiopia), trong một gia đình Kitô hữu Chính Thống giáo Ethiopia. Với trí tuệ kiệt xuất và lòng khao khát chân lý không nguôi, ngài trở thành đan sĩ và học giả Kinh Thánh uyên bác, dành nhiều năm nghiên cứu các văn bản Giáo Phụ để tìm kiếm sự hiệp thông trọn vẹn của Giáo Hội Đức Kitô.',
      'Năm 1841, khi tham gia phái đoàn sang Ai Cập và Giêrusalem, ngài gặp gỡ Thánh Giám mục Justin de Jacobis, CM. Qua những cuộc đối thoại sâu sắc, đầy kính trọng và chứng tá đời sống khiêm hạ của “Abuna Yaqob”, ngài nhận ra sự hiệp nhất trong Giáo Hội Công Giáo và chính thức gia nhập năm 1844. Ngài theo học và gia nhập Tu Hội Truyền Giáo, thụ phong linh mục năm 1851, trở thành cột trụ biên soạn sách giáo lý tiếng Amharic và đào tạo chủng sinh bản địa Ethiopia.',
      'Khi cuộc bách hại bùng nổ dưới triều vua Tewodros II năm 1854, ngài bị bắt giữ, đánh đòn tàn nhẫn, xiềng xích nặng nề và buộc phải đi bộ hàng trăm dặm theo đoàn quân trong suốt 13 tháng trời để ép chối bỏ đức tin Công Giáo. Kiên trung đến hơi thở cuối cùng, ngài qua đời vì kiệt sức và vết thương tại Cerecia-Ghebaba ngày 28/08/1855. Ngài được Đức Giáo Hoàng Piô XI tôn phong Chân phước Tử đạo ngày 03/10/1926.',
      'Lời nguyện: Lạy Chúa, Chúa đã dẫn dắt Chân phước linh mục Ghebre Michael đi tìm chân lý và ban cho ngài sức mạnh chịu tử đạo vì sự hiệp nhất Hội Thánh; xin cho chúng con luôn trung kiên với đức tin tông truyền.',
    ].join('\n\n'),
    en: [
      'Blessed Ghebre Michael (1791–1855), an Ethiopian Orthodox monk and renowned biblical scholar, sought the fullness of Christian truth for decades before meeting Saint Justin de Jacobis in 1841.',
      'Entering full communion with the Catholic Church in 1844, he joined the Congregation of the Mission, was ordained a priest in 1851, and authored the first Amharic catechism.',
      'Arrested during persecution in 1854, he endured 13 months of chains, torture, and forced marches until dying a martyr on 28 August 1855. He was beatified by Pope Pius XI in 1926.',
    ].join('\n\n'),
  },

  'blessed-pierre-rene-rogue': {
    vi: [
      'Chân phước Pierre-René Rogue (1758–1796) sinh ngày 11/06/1758 tại Vannes, vùng Brittany (Pháp) trong một gia đình Công Giáo đạo đức. Thụ phong linh mục năm 1782 và gia nhập Tu Hội Truyền Giáo năm 1786, ngài giảng dạy Thần học tại Đại chủng viện Vannes và tận tụy phục vụ các giáo xứ địa phương.',
      'Khi Cách mạng Pháp ban hành Hiến chế Dân sự về Hàng giáo sĩ năm 1791, ngài kiên quyết khước từ lời tuyên thệ ly khai với Tòa Thánh. Thay vì trốn ra nước ngoài, ngài quyết định ở lại quê hương Vannes, sống ẩn náu trong các căn nhà chật hẹp để tiếp tục cử hành Thánh Lễ ban đêm, giải tội và mang Mình Thánh Chúa cho bệnh nhân hấp hối.',
      'Đêm 24/12/1795, trên đường đi trao Mình Thánh Chúa cho một bệnh nhân, ngài bị một người mà chính ngài từng giúp đỡ chỉ điểm bắt giữ. Bị kết án tử hình vì giữ vững tác vụ linh mục, ngài bước lên máy chém tại quảng trường Vannes ngày 03/03/1796 ngay trước cửa nhà thân mẫu mình trong khi miệng vẫn hát bài thánh ca tự sáng tác tôn vinh Thánh Giá. Ngài được Đức Giáo Hoàng Piô XI phong Chân phước ngày 10/05/1934.',
      'Lời nguyện: Lạy Chúa, Chúa đã ban cho Chân phước Pierre-René Rogue lòng can đảm của vị mục tử nhân lành dám thí mạng vì đoàn chiên; xin cho các linh mục và tín hữu luôn trung thành phục vụ Bí tích Thánh Thể.',
    ].join('\n\n'),
    en: [
      'Blessed Pierre-René Rogue (1758–1796), born in Vannes, France, joined the Congregation of the Mission in 1786 and taught theology at the Vannes seminary.',
      'Refusing the schismatic Civil Constitution of the Clergy during the French Revolution, he remained underground to celebrate Mass and bring Viaticum to the dying.',
      'Arrested on Christmas Eve 1795 while carrying the Eucharist to a sick man, he was guillotined in Vannes on 3 March 1796 and beatified by Pope Pius XI in 1934.',
    ].join('\n\n'),
  },

  'blessed-louis-joseph-francois': {
    vi: [
      'Chân phước Louis-Joseph François (1751–1792) chào đời ngày 03/02/1751 tại Busigny (miền bắc nước Pháp). Gia nhập Tu Hội Truyền Giáo năm 1766 và thụ phong linh mục năm 1775, ngài sớm bộc lộ trí tuệ uyên bác cùng khả năng quản trị sắc sảo khi đảm nhiệm chức Giám đốc Chủng viện Troyes rồi Giám đốc Chủng viện Saint-Firmin tại Paris — một trong những trung tâm đào tạo linh mục quan trọng nhất của Tu Hội.',
      'Khi Cách mạng Pháp ép buộc các linh mục ký vào bản tuyên thệ ly khai năm 1791, cha Louis-Joseph François đã viết nhiều chuyên luận thần học sâu sắc bảo vệ sự hiệp thông với Đức Giáo Hoàng, giúp nâng đỡ hàng trăm linh mục giữ vững đức tin giữa cơn khủng hoảng. Biết trước nguy cơ bị bắt giữ, ngài vẫn từ chối bỏ trốn để ở lại làm chỗ dựa tinh thần cho cộng đoàn.',
      'Tháng 08/1792, Chủng viện Saint-Firmin bị biến thành nhà giam cho gần một trăm linh mục trung kiên. Ngày 03/09/1792, trong cuộc Thảm sát Tháng Chín tại Paris, đám đông quá khích xông vào chủng viện; cha François bị sát hại dã man ngay trong phòng và ném xuống sân khi đang cầu nguyện bình an. Ngài được Đức Giáo Hoàng Piô XI phong Chân phước Tử đạo ngày 17/10/1926 cùng các Bạn Tử đạo Tháng Chín.',
    ].join('\n\n'),
    en: [
      'Blessed Louis-Joseph François (1751–1792) was a Vincentian priest and Rector of Saint-Firmin Seminary in Paris whose theological writings defended fidelity to the Church during the French Revolution.',
      'Refusing to flee when Saint-Firmin was turned into a prison for faithful clergy, he was brutally slain on 3 September 1792 during the September Massacres and beatified by Pope Pius XI in 1926.',
    ].join('\n\n'),
  },

  'blessed-jean-henri-gruyer': {
    vi: [
      'Chân phước Jean-Henri Gruyer (1734–1792) sinh ngày 13/06/1734 tại Dole, vùng Franche-Comté (Pháp). Sau khi theo học thần học và thụ phong linh mục giáo phận, năm 1770 ngài gia nhập Tu Hội Truyền Giáo để dấn thân sâu hơn vào đời sống cộng đoàn và sứ vụ phục vụ người nghèo theo linh đạo Thánh Vinh Sơn Phaolô.',
      'Ngài phục vụ nhiều năm tại giáo xứ Saint-Louis ở Versailles, nổi bật với lối sống khiêm nhu, lòng nhiệt thành trong tòa giải tội và sự ân cần đối với các gia đình bình dân. Khi Cách mạng Pháp bùng phát và yêu cầu các linh mục tuyên thệ chống lại quyền bính Giáo Hội, ngài kiên quyết từ chối và tìm về sống tại Chủng viện Saint-Firmin ở Paris cùng anh em đồng dòng.',
      'Ngày 03/09/1792, trong biến cố Thảm sát Tháng Chín đẫm máu tại Saint-Firmin, cha Jean-Henri Gruyer cùng cha Louis-Joseph François và hàng chục linh mục khác đã đón nhận cái chết tử đạo với tâm hồn thanh thản, dâng lời tha thứ cho những kẻ bách hại. Ngài được Đức Giáo Hoàng Piô XI tôn phong Chân phước Tử đạo ngày 17/10/1926.',
    ].join('\n\n'),
    en: [
      'Blessed Jean-Henri Gruyer (1734–1792), born in Dole, France, entered the Congregation of the Mission in 1770 and served faithfully at Saint-Louis parish in Versailles.',
      'Refusing the Civil Constitution of the Clergy, he was imprisoned at Saint-Firmin Seminary in Paris and martyred on 3 September 1792 during the September Massacres; he was beatified in 1926.',
    ].join('\n\n'),
  },

  'blessed-marie-anne-vaillot': {
    vi: [
      'Chân phước Marie-Anne Vaillot (1734–1794) chào đời ngày 13/05/1734 tại Fontainebleau (Pháp) và gia nhập Tu Hội Nữ Tử Bác Ái năm 1761. Được sai đến phục vụ tại Bệnh viện Saint-Jean ở thành phố Angers, ngài đảm nhận công việc thủ quỹ và trực tiếp chăm lo đời sống vật chất lẫn tinh thần cho hàng trăm bệnh nhân nghèo và thương binh.',
      'Khi thời kỳ Khủng Bố của Cách mạng Pháp tràn qua vùng Vendée và Angers, chính quyền ép buộc các Nữ Tử Bác Ái phải ký lời thề Tự do – Bình đẳng mang tính phủ nhận Giáo Hội và lời khấn dòng. Cùng với người chị em cộng đoàn là Chân phước Odile Baumgarten, Sơ Marie-Anne kiên quyết tuyên bố lương tâm mình thuộc trọn về Thiên Chúa và không bao giờ phản bội đức tin Công Giáo.',
      'Sau nhiều ngày bị giam giữ và dụ dỗ từ bỏ đức tin nhưng bất thành, ngày 01/02/1794, ngài bị giải ra cánh đồng Avrillé (ngoại ô Angers) cùng gần một trăm tín hữu khác. Trên đường ra pháp trường, ngài vừa lần chuỗi Mân Côi vừa khích lệ các bạn đồng hành trước khi bị xử bắn. Ngài được Đức Giáo Hoàng Gioan Phaolô II phong Chân phước Tử đạo ngày 19/02/1984.',
    ].join('\n\n'),
    en: [
      'Blessed Marie-Anne Vaillot (1734–1794) entered the Daughters of Charity in 1761 and served the sick poor at Saint-Jean Hospital in Angers.',
      'Refusing the revolutionary oath contrary to her Catholic faith, she was executed by firing squad at the Field of Martyrs in Avrillé on 1 February 1794 and beatified by Pope John Paul II in 1984.',
    ].join('\n\n'),
  },

  'blessed-odile-baumgarten': {
    vi: [
      'Chân phước Odile Baumgarten (1750–1794) sinh ngày 15/11/1750 tại Gondrexange, vùng Lorraine (Pháp). Gia nhập Tu Hội Nữ Tử Bác Ái năm 1775, ngài được sai đến phục vụ tại Bệnh viện Saint-Jean ở Angers với trách nhiệm phụ trách nhà thuốc, điều chế dược phẩm và chăm sóc tận tình các bệnh nhân nghèo không phân biệt nguồn gốc hay phe phái.',
      'Giữa cơn bão bách hại đạo Công Giáo thời Cách mạng Pháp, bất chấp sự đe dọa của tòa án cách mạng, Sơ Odile vẫn bình tĩnh tiếp tục sứ vụ bác ái và khước từ lời tuyên thệ làm tổn thương sự hiệp thông với Hội Thánh. Khi bị giam cầm chung với Sơ Marie-Anne Vaillot, ngài giữ vững niềm vui nội tâm và sẵn sàng hiến dâng mạng sống làm chứng cho Đức Kitô.',
      'Ngày 01/02/1794, trước khi bị xử bắn tại cánh đồng Avrillé (Angers), ngài trao lại chuỗi Mân Côi của mình cho một người lính canh như dấu chỉ tha thứ và bình an. Ngài được Đức Giáo Hoàng Gioan Phaolô II tôn phong Chân phước Tử đạo ngày 19/02/1984 trong nhóm 99 Vị Tử đạo Angers.',
    ].join('\n\n'),
    en: [
      'Blessed Odile Baumgarten (1750–1794), born in Lorraine, joined the Daughters of Charity in 1775 and served as pharmacist at Saint-Jean Hospital in Angers.',
      'Arrested alongside Sister Marie-Anne Vaillot for refusing the revolutionary oath, she gave her rosary to a guard in forgiveness before being shot at Avrillé on 1 February 1794. She was beatified in 1984.',
    ].join('\n\n'),
  },

  'blessed-marguerite-rutan': {
    vi: [
      'Chân phước Marguerite Rutan (1736–1794) sinh ngày 23/04/1736 tại Metz (Pháp) trong một gia đình thợ thủ công đông con. Gia nhập Tu Hội Nữ Tử Bác Ái năm 1757, sau nhiều năm phục vụ tại Toulouse và các bệnh viện miền nam nước Pháp, năm 1779 ngài được bổ nhiệm làm Bề trên cộng đoàn Nữ Tử Bác Ái phụ trách Bệnh viện Saint-Eutrope tại thành phố Dax — ngay gần quê hương của Thánh Vinh Sơn Phaolô.',
      'Dưới sự điều hành tài ba và trái tim nhân hậu của Sơ Marguerite, bệnh viện Dax được mở rộng khang trang, trở thành mái ấm thực sự cho người nghèo, bệnh nhân và cả những binh sĩ bị thương. Tuy nhiên, khi Cách mạng Pháp cực đoan hóa, chính sự ảnh hưởng đạo đức mạnh mẽ và lòng trung kiên với Giáo Hội Công Giáo đã khiến ngài trở thành mục tiêu bị vu cáo và bắt giam ngày 24/12/1793.',
      'Bị giam cầm trong điều kiện khắc nghiệt suốt nhiều tháng và bị tòa án cách mạng kết án tử hình vì “lòng nhiệt thành tôn giáo”, ngài bình thản bước lên máy chém tại quảng trường Dax ngày 09/04/1794, tha thứ cho các thẩm phán và cầu nguyện cho quê hương. Ngài được phong Chân phước Tử đạo ngày 19/06/2011 ngay tại thành phố Dax.',
    ].join('\n\n'),
    en: [
      'Blessed Marguerite Rutan (1736–1794), born in Metz, joined the Daughters of Charity in 1757 and from 1779 served as Superior of Saint-Eutrope Hospital in Dax, near Saint Vincent de Paul’s birthplace.',
      'Falsely accused and imprisoned during the Reign of Terror for her steadfast Catholic faith, she was guillotined in Dax on 9 April 1794 and beatified there on 19 June 2011.',
    ].join('\n\n'),
  },

  'blessed-marie-madeleine-fontaine': {
    vi: [
      'Chân phước Marie-Madeleine Fontaine (1723–1794) chào đời ngày 22/04/1723 tại Étrépagny, vùng Normandy (Pháp). Gia nhập Tu Hội Nữ Tử Bác Ái năm 1748 khi 25 tuổi, ngài được sai đến thành phố Arras và về sau trở thành Bề trên cộng đoàn nhỏ gồm bốn Nữ Tử Bác Ái chuyên chăm sóc bệnh nhân nghèo tận nhà và dạy học cho trẻ em.',
      'Khi thời kỳ Khủng Bố năm 1794 ép buộc mọi nữ tu tuyên thệ tuân phục chế độ chống Giáo Hội, Mẹ Bề trên Marie-Madeleine cùng ba người chị em đồng hành (Marie-Françoise Lanel, Thérèse Fantou và Jeanne Gérard) nhất mực từ chối, chọn trung thành với lời khấn dòng và Đức Kitô. Bị bắt giam tại Arras rồi giải về Cambrai, các ngài vẫn giữ kỷ luật cầu nguyện hằng ngày và an ủi các tù nhân khác.',
      'Ngày 26/06/1794, Mẹ Marie-Madeleine cùng ba chị em bị đưa lên máy chém tại Cambrai. Trước khi tử đạo, Mẹ thốt lên lời tiên tri đầy bình an với đám đông rằng các ngài sẽ là những nạn nhân cuối cùng của cơn cuồng sát — và quả thực ít tuần sau chế độ Khủng Bố sụp đổ. Bốn Nữ Tử Bác Ái Tử đạo Arras được Đức Giáo Hoàng Bênêđictô XV tôn phong Chân phước ngày 13/06/1920.',
    ].join('\n\n'),
    en: [
      'Blessed Marie-Madeleine Fontaine (1723–1794) was Superior of the Daughters of Charity community in Arras, France, dedicated to home nursing and educating poor children.',
      'Arrested with her three companions for refusing the revolutionary oath, she comforted prisoners and went serenely to the guillotine in Cambrai on 26 June 1794. She was beatified in 1920.',
    ].join('\n\n'),
  },

  'blessed-marie-francoise-lanel': {
    vi: [
      'Chân phước Marie-Françoise Lanel (1745–1794) sinh ngày 24/08/1745 tại Eu, vùng Normandy (Pháp), lớn lên trong môi trường gia đình đạo đức và sớm cảm nhận ơn gọi phục vụ người nghèo. Gia nhập Tu Hội Nữ Tử Bác Ái năm 1764, ngài được sai về cộng đoàn Arras cộng tác đắc lực với Bề trên Marie-Madeleine Fontaine.',
      'Tại Arras, Sơ Marie-Françoise nổi tiếng với sự tận tâm quên mình khi đi bộ khắp các khu phố nghèo để băng bó vết thương, phát thuốc và an ủi các gia đình lao động gặp cảnh khốn khó. Khi bị bắt giữ vì khước từ lời tuyên thệ cách mạng năm 1794, ngài đứng vững bên cạnh ba chị em cộng đoàn, kiên quyết không đánh đổi đức tin để đổi lấy tự do.',
      'Ngày 26/06/1794, trong trang phục Nữ Tử Bác Ái với chuỗi Mân Côi trong tay, ngài cùng Mẹ Marie-Madeleine Fontaine, Sơ Thérèse Fantou và Sơ Jeanne Gérard đón nhận triều thiên tử đạo trên máy chém tại Cambrai. Ngài được Đức Giáo Hoàng Bênêđictô XV phong Chân phước ngày 13/06/1920.',
    ].join('\n\n'),
    en: [
      'Blessed Marie-Françoise Lanel (1745–1794), born in Normandy, entered the Daughters of Charity in 1764 and served the poor of Arras alongside Sister Marie-Madeleine Fontaine.',
      'Steadfast in refusing the schismatic oath, she was guillotined with her three sisters in Cambrai on 26 June 1794 and beatified in 1920.',
    ].join('\n\n'),
  },

  'blessed-therese-fantou': {
    vi: [
      'Chân phước Thérèse-Madeleine Fantou (1747–1794) sinh ngày 29/07/1747 tại Miniac-Morvan, vùng Brittany (Pháp). Mang trong mình đức tin bền bỉ đặc trưng của miền đất Breton, ngài gia nhập Tu Hội Nữ Tử Bác Ái năm 1771 và sau thời gian phục vụ tại Paris đã được sai đến cộng đoàn Arras.',
      'Tại đây, ngài sống đời sống chiêm niệm gắn liền với hành động bác ái, chăm lo cho bệnh nhân nghèo và dạy giáo lý cho các bé gái. Giữa cơn bách hại dữ dội của tòa án cách mạng Arras do tên bạo chúa Joseph Le Bon cầm đầu, Sơ Thérèse vẫn điềm tĩnh bảo vệ phẩm giá đời tu và trung thành với Giáo Hội Rôma.',
      'Ngày 26/06/1794, trên xe giải ra pháp trường Cambrai, ngài cùng ba chị em đồng dòng cất cao lời kinh Ave Maris Stella (Kính chào Ngôi Sao Biển) làm xúc động bao người chứng kiến, rồi hiến dâng mạng sống cho Chúa trên máy chém. Ngài được Đức Giáo Hoàng Bênêđictô XV phong Chân phước Tử đạo ngày 13/06/1920.',
    ].join('\n\n'),
    en: [
      'Blessed Thérèse-Madeleine Fantou (1747–1794), born in Brittany, entered the Daughters of Charity in 1771 and ministered to the sick and poor children in Arras.',
      'Singing the Ave Maris Stella with her three companions on the way to the scaffold, she was guillotined in Cambrai on 26 June 1794 and beatified in 1920.',
    ].join('\n\n'),
  },

  'blessed-jeanne-gerard': {
    vi: [
      'Chân phước Jeanne Gérard (1752–1794) chào đời ngày 23/10/1752 tại Cumières, vùng Lorraine (Pháp), là thành viên trẻ tuổi nhất trong nhóm bốn Nữ Tử Bác Ái Tử đạo Arras. Gia nhập Tu Hội năm 1776, ngài sớm nổi bật bởi tâm hồn đơn sơ, vui tươi và lòng nhiệt huyết phục vụ những người đau yếu nhất.',
      'Được sai đến cộng đoàn Arras, Sơ Jeanne gắn bó mật thiết với các chị em trong lời cầu nguyện và công tác thăm viếng bệnh nhân nghèo. Khi chính quyền Cách mạng Pháp bắt giam cả cộng đoàn năm 1794 và tìm cách mua chuộc người nữ tu trẻ tuổi này từ bỏ lời khấn để thoát chết, ngài dứt khoát từ chối và xin được chung số phận tử đạo với các chị em mình.',
      'Ngày 26/06/1794 tại Cambrai, ngài bình an tiến lên máy chém khi mới 41 tuổi, làm trọn lời giao ước tận hiến cho Đức Kitô nơi người nghèo. Ngài được Đức Giáo Hoàng Bênêđictô XV tôn phong Chân phước Tử đạo ngày 13/06/1920.',
    ].join('\n\n'),
    en: [
      'Blessed Jeanne Gérard (1752–1794), the youngest of the four Martyred Daughters of Charity of Arras, joined the community in 1776 and served the poor with joyful simplicity.',
      'Refusing every offer to save her life by renouncing her vows, she was guillotined with her three sisters in Cambrai on 26 June 1794 and beatified in 1920.',
    ].join('\n\n'),
  },

  'blessed-lindalva-justo': {
    vi: [
      'Chân phước Lindalva Justo de Oliveira (1953–1993) chào đời ngày 20/10/1953 tại Sítio Malhada da Areia (bang Rio Grande do Norte, miền đông bắc Brazil) trong một gia đình nông dân nghèo nhưng giàu tình yêu thương và lòng đạo đức. Sau khi học nghề hành chính và làm việc để phụ giúp cha mẹ, ngài nhận ra tiếng Chúa mời gọi dấn thân sâu hơn cho người nghèo và gia nhập Tu Hội Nữ Tử Bác Ái Thánh Vinh Sơn Phaolô năm 1988.',
      'Tháng 01/1991, Sơ Lindalva được sai đến Nhà dưỡng lão Dom Pedro II tại Salvador da Bahia, trực tiếp chăm sóc khoảng 40 cụ ông neo đơn, bệnh tật. Với nét mặt luôn tươi cười, sự dịu dàng và kiên nhẫn hiếm có, ngài phục vụ các cụ như phục vụ chính Đức Kitô, đồng thời tích cực dạy giáo lý và thăm viếng các khu ổ chuột lân cận.',
      'Đầu năm 1993, một người đàn ông mới được tiếp nhận vào nhà dưỡng lão đã nảy sinh ý định xấu và nhiều lần quấy rối ngài. Dù biết rõ nguy hiểm, Sơ Lindalva vẫn kiên quyết bảo vệ đức khiết tịnh mà không rời bỏ bổn phận chăm sóc các cụ già. Sáng Thứ Sáu Tuần Thánh ngày 09/04/1993, ngay sau khi đi Đàng Thánh Giá trở về và đang rót cà phê sáng cho các cụ, ngài bị kẻ ác đâm 44 nhát dao; ngài thốt lên lời cuối “Chúa bảo vệ con!” rồi trút hơi thở cuối cùng. Ngài được phong Chân phước Tử đạo ngày 02/12/2007 tại Salvador da Bahia.',
      'Lời nguyện: Lạy Chúa, Chúa đã ban cho Chân phước Lindalva Justo de Oliveira lòng trung kiên bảo vệ đức trong sạch và tình yêu tận tụy với người già neo đơn; xin dạy chúng con biết sống ngay thẳng và hiến thân vì Nước Trời.',
    ].join('\n\n'),
    en: [
      'Blessed Lindalva Justo de Oliveira (1953–1993), born in rural northeastern Brazil, joined the Daughters of Charity in 1988 and served elderly men at the Dom Pedro II shelter in Salvador da Bahia.',
      'Known for her radiant joy and tenderness toward the abandoned elderly, she steadfastly defended her vow of chastity against persistent harassment while refusing to abandon her residents.',
      'On Good Friday, 9 April 1993, while serving breakfast after the Stations of the Cross, she was fatally stabbed and died a martyr of purity. She was beatified in Salvador da Bahia on 2 December 2007.',
    ].join('\n\n'),
  },

  'blessed-giuseppina-nicoli': {
    vi: [
      'Chân phước Giuseppina Nicoli (1863–1924) sinh ngày 18/11/1863 tại Casatisma (vùng Lombardy, miền bắc nước Ý) trong một gia đình khá giả và đạo đức. Tốt nghiệp ngành sư phạm nhưng khát khao dâng mình phục vụ Đức Kitô nơi người nghèo, ngài gia nhập Tu Hội Nữ Tử Bác Ái tại Turin năm 1883 và ngay sau đó được sai đến đảo Sardinia nghèo khó — nơi ngài gắn bó suốt gần 40 năm cuộc đời.',
      'Từ năm 1885 đến 1924 tại Cagliari và Sassari, Sơ Giuseppina mở trường học cho các bé gái nghèo, đào tạo giáo lý viên, thành lập nhóm “Các Thiên Thần Mùa Hè” và đặc biệt dấn thân cứu vớt các trẻ em bụi đời gọi là “Marianelli” (các cậu bé đánh giày, lang thang nơi bến cảng Cagliari). Ngài lập nhà nội trú, dạy chữ, dạy nghề và mang lại mái ấm gia đình đích thực cho hàng trăm thiếu niên bị xã hội lãng quên.',
      'Trong thời kỳ chống giáo sĩ gay gắt và những năm đói kém của Thế chiến I, ngài vẫn hiền hòa vượt qua mọi vu cáo, xây dựng tình liên đới qua nhóm Hội Bác Ái Vinh Sơn và phục vụ bệnh nhân lao đến khi chính ngài kiệt sức. Ngài qua đời tại Cagliari ngày 31/12/1924 và được Đức Giáo Hoàng Bênêđictô XVI tôn phong Chân phước ngày 03/02/2008.',
    ].join('\n\n'),
    en: [
      'Blessed Giuseppina Nicoli (1863–1924), born in Lombardy, joined the Daughters of Charity in 1883 and spent nearly forty years serving the poor on the island of Sardinia.',
      'In Cagliari and Sassari she educated poor girls, organized lay Vincentian volunteers, and became the devoted mother of street boys (“Marianelli”), giving them shelter, literacy, and vocational training.',
      'She died on 31 December 1924 and was beatified in Cagliari on 3 February 2008.',
    ].join('\n\n'),
  },

  'blessed-vicente-queralt-lloret': {
    vi: [
      'Chân phước Vicente Queralt Lloret (1894–1936) sinh ngày 17/11/1894 tại Barcelona (Tây Ban Nha), gia nhập Tu Hội Truyền Giáo năm 1911 và thụ phong linh mục năm 1919. Là vị linh mục đa tài, nhiệt thành với âm nhạc thánh và công tác giới trẻ, ngài đồng hành sâu sát với phong trào Thanh Niên Đức Mẹ Ảnh Phép Lạ (JMV) và đào tạo hàng trăm thanh thiếu niên Công Giáo tại Barcelona và Madrid.',
      'Khi cuộc bách hại tôn giáo khốc liệt bùng nổ trong Nội chiến Tây Ban Nha năm 1936, cha Vicente không rời bỏ đoàn chiên mà tìm cách ẩn náu tại Madrid để tiếp tục cử hành Thánh Lễ bí mật và nâng đỡ tinh thần các giáo dân cũng như anh em đồng dòng. Ngài đứng đầu danh sách 60 Vị Tử đạo Gia đình Vinh Sơn (gồm các linh mục, tu huynh CM, Nữ Tử Bác Ái và giáo dân Hiệp hội Ảnh Phép Lạ).',
      'Bị bắt giữ vào cuối tháng 11/1936 vì bị nhận diện là linh mục, ngài bị giải đi hành quyết trong đêm 30/11/1936 gần Madrid khi miệng vẫn chúc lành và tha thứ cho những kẻ sát hại mình. Ngài cùng 59 Bạn Tử đạo Gia đình Vinh Sơn được Đức Giáo Hoàng Phanxicô tuyên phong Chân phước ngày 11/11/2017 tại Madrid.',
    ].join('\n\n'),
    en: [
      'Blessed Vicente Queralt Lloret (1894–1936), born in Barcelona and ordained a Vincentian priest in 1919, was a dedicated youth chaplain, musician, and director of Marian Youth groups.',
      'Arrested in Madrid during the 1936 religious persecution in Spain while ministering clandestinely, he was martyred on 30 November 1936 and beatified on 11 November 2017 at the head of 60 Vincentian Family martyrs.',
    ].join('\n\n'),
  },

  'blessed-jose-maria-fernandez': {
    vi: [
      'Chân phước José María Fernández Sánchez (1875–1936) chào đời ngày 04/09/1875 tại Oviedo (Tây Ban Nha). Gia nhập Tu Hội Truyền Giáo năm 1891 và thụ phong linh mục năm 1898, ngài đảm nhận nhiều trọng trách quan trọng: giảng dạy thần học, Giám đốc Tập viện, Phó Giám tỉnh và đặc biệt là người hướng dẫn tinh thần cho các cộng đoàn Nữ Tử Bác Ái và chủng sinh trẻ.',
      'Giữa cơn bão bách hại tôn giáo năm 1936 tại Madrid, cha José María kiên quyết ở lại Nhà Trung ương Tu Hội phố García de Paredes để bảo vệ các chủng sinh và lo nơi trú ẩn an toàn cho anh em. Ngài từng nhắn nhủ các cộng sự hãy tin tưởng trọn vẹn vào Chúa Quan Phòng và sẵn sàng đón nhận thánh ý Thiên Chúa dẫu phải đổ máu đào.',
      'Bị lực lượng dân quân bắt giữ cùng nhóm chủng sinh và linh mục đồng dòng, cha José María cùng các bạn đồng hành bị xử bắn ngày 23/10/1936 tại Vallecas (Madrid) trong niềm tín thác bình an. Ngài được tôn phong Chân phước Tử đạo ngày 11/11/2017 tại Madrid.',
    ].join('\n\n'),
    en: [
      'Blessed José María Fernández Sánchez (1875–1936) was a Spanish Vincentian priest, seminary director, and Vice-Provincial who stayed in Madrid during the 1936 persecution to safeguard seminarians and confreres.',
      'Arrested and executed with his companions at Vallecas on 23 October 1936, he was beatified as a martyr in Madrid on 11 November 2017.',
    ].join('\n\n'),
  },

  'blessed-fortunato-velasco': {
    vi: [
      'Chân phước Fortunato Velasco Tobar (1906–1936) sinh ngày 07/04/1906 tại Tardajos, vùng Burgos (Tây Ban Nha). Gia nhập Tu Hội Truyền Giáo từ tuổi thiếu niên và thụ phong linh mục năm 1930, ngài nổi bật với tâm hồn đơn sơ, giọng giảng truyền cảm và lòng yêu mến đặc biệt đối với các buổi giảng đại phúc miền thôn quê cũng như chăm sóc giới trẻ.',
      'Được sai đến cộng đoàn Tu Hội tại Alcañiz rồi vùng Catalonia, khi cuộc bách hại tôn giáo năm 1936 ập đến, cha Fortunato vẫn điềm tĩnh ở lại phục vụ các tín hữu và chuẩn bị tinh thần đối diện với cái chết tử đạo. Dù bị bắt giam, tra khảo và giễu cợt đức tin, ngài không hề nao núng mà còn khích lệ các bạn tù cùng cầu nguyện.',
      'Ngày 25/08/1936, ở tuổi 30 tràn đầy sức sống, cha Fortunato cùng 13 anh em Tu Hội Truyền Giáo khác đã hiến dâng mạng sống vì Đức Kitô. Ngài được tôn phong Chân phước Tử đạo ngày 13/10/2013 tại Tarragona (Tây Ban Nha) trong lễ phong Chân phước 522 Vị Tử đạo.',
    ].join('\n\n'),
    en: [
      'Blessed Fortunato Velasco Tobar (1906–1936), a young Spanish Vincentian priest ordained in 1930, devoted himself to popular parish missions and youth formation.',
      'Arrested during the 1936 persecution, he remained steadfast in faith and was martyred at age 30 on 25 August 1936. He was beatified in Tarragona on 13 October 2013.',
    ].join('\n\n'),
  },

  'blessed-melchora-cortes': {
    vi: [
      'Chân phước Melchora Adoración Cortés Bueno (1894–1936) sinh ngày 06/01/1894 tại Sos del Rey Católico (vùng Zaragoza, Tây Ban Nha). Gia nhập Tu Hội Nữ Tử Bác Ái năm 1916, ngài phục vụ tận tụy trong lĩnh vực giáo dục và chăm sóc trẻ em nghèo tại Trường Thánh Vinh Sơn ở Madrid, nổi tiếng về sự điềm đạm, lòng đạo đức sâu xa và tình yêu thương các em nhỏ.',
      'Tháng 07/1936, khi trường học và nhà dòng bị chiếm đóng trong cuộc bách hại đạo tại Tây Ban Nha, Sơ Melchora cùng 14 Nữ Tử Bác Ái khác trú ẩn tạm thời trong căn hộ nhỏ tại Madrid để tiếp tục đời sống cầu nguyện và giúp đỡ nhau. Dù biết mình đang bị theo dõi, các sơ không bao giờ chối bỏ căn tính nữ tu của mình.',
      'Bị bắt giữ ngày 12/08/1936 và bị thẩm vấn suốt đêm, Sơ Melchora cùng hai chị em cộng đoàn bị giải ra ngoại ô Madrid và xử bắn trong rạng sáng ngày 13/08/1936. Ngài đón nhận cái chết tử đạo với lời tha thứ và được tôn phong Chân phước ngày 13/10/2013 tại Tarragona.',
    ].join('\n\n'),
    en: [
      'Blessed Melchora Adoración Cortés Bueno (1894–1936) entered the Daughters of Charity in 1916 and dedicated her life to educating poor children in Madrid.',
      'Arrested during the 1936 religious persecution for her fidelity to Christ and her religious vocation, she was martyred outside Madrid on 13 August 1936 and beatified in Tarragona in 2013.',
    ].join('\n\n'),
  },

  'blessed-toribia-marticorena': {
    vi: [
      'Chân phước Toribia Marticorena Sola (1882–1936) sinh ngày 27/04/1882 tại Muruzábal, vùng Navarre (Tây Ban Nha). Gia nhập Tu Hội Nữ Tử Bác Ái năm 1903, ngài hiến trọn hơn ba mươi năm đời tu làm nữ y tá tận tụy tại các bệnh viện công và đặc biệt tại Bệnh viện Lao phổi Santa Marina và các cơ sở y tế ở Madrid, chăm sóc các bệnh nhân truyền nhiễm nguy hiểm mà nhiều người e ngại.',
      'Khi cuộc Nội chiến và bách hại Công Giáo nổ ra năm 1936, thay vì tìm cách ẩn trốn về quê, Sơ Toribia chọn ở lại bệnh viện tiếp tục băng bó và an ủi các bệnh nhân nặng cho đến phút cuối cùng. Sự hiện diện hiền hòa nhưng kiên định của ngài trở thành mục tiêu của những phần tử bài tôn giáo.',
      'Bị bắt giữ cùng Sơ Dorinda Sotelo khi đang chăm sóc người bệnh vào tháng 10/1936, ngài kiên quyết tuyên xưng đức tin và bị xử bắn ngày 24/10/1936 tại ngoại ô Madrid ở tuổi 54. Ngài được Đức Giáo Hoàng Phanxicô tôn phong Chân phước Tử đạo ngày 11/11/2017.',
    ].join('\n\n'),
    en: [
      'Blessed Toribia Marticorena Sola (1882–1936), a Daughter of Charity from Navarre, spent over thirty years nursing tuberculosis and indigent hospital patients in Madrid.',
      'Refusing to abandon her sick patients during the 1936 persecution, she was arrested and executed on 24 October 1936 alongside Sister Dorinda Sotelo. She was beatified in Madrid in 2017.',
    ].join('\n\n'),
  },

  'blessed-dorinda-sotelo': {
    vi: [
      'Chân phước Dorinda Sotelo Rodríguez (1915–1936) chào đời ngày 11/03/1915 tại Lodoselo (vùng Ourense, Tây Ban Nha) trong một gia đình nông dân đạo đức. Yêu mến người nghèo từ thuở thiếu thời, ngài gia nhập Tu Hội Nữ Tử Bác Ái năm 1933 khi mới 18 tuổi và được sai đến Bệnh viện ở Madrid làm việc bên cạnh Sơ Toribia Marticorena để chăm sóc bệnh nhân lao phổi.',
      'Mới bước sang tuổi 21 với tâm hồn trong trẻo và tràn đầy nhiệt huyết phục vụ, Sơ Dorinda không hề run sợ khi làn sóng bách hại tu sĩ lan rộng năm 1936. Ngài ở lại bên giường bệnh nâng đỡ người đau yếu và trung thành mặc nhận mình là Nữ Tử Bác Ái của Đức Kitô.',
      'Ngày 24/10/1936, cùng với Sơ Toribia Marticorena, ngài bị giải đi hành quyết tại ngoại ô Madrid; tuổi xuân 21 của ngài trở thành đóa hoa tử đạo tinh tuyền dâng lên Thiên Chúa. Ngài được tôn phong Chân phước Tử đạo ngày 11/11/2017 tại Madrid.',
    ].join('\n\n'),
    en: [
      'Blessed Dorinda Sotelo Rodríguez (1915–1936) entered the Daughters of Charity at age 18 and served tuberculosis patients in Madrid alongside Sister Toribia Marticorena.',
      'Arrested for her Catholic faith, she joyfully offered her young life as a martyr at age 21 on 24 October 1936 and was beatified in Madrid in 2017.',
    ].join('\n\n'),
  },

  'blessed-juana-perez-abascal': {
    vi: [
      'Chân phước Juana Pérez Abascal (1886–1936) sinh ngày 24/06/1886 tại Santander (Tây Ban Nha). Gia nhập Tu Hội Nữ Tử Bác Ái năm 1906, ngài phục vụ suốt ba thập kỷ tại các trường học, bệnh viện và nhà nuôi trẻ mồ côi tại vùng Valencia và Catalonia, luôn được học sinh lẫn bệnh nhân yêu quý vì trái tim hiền mẫu và đức khiêm nhường sâu sắc.',
      'Khi cuộc bách hại năm 1936 giải tán cộng đoàn và truy lùng các nữ tu, Sơ Juana vẫn giữ vững đời sống cầu nguyện, lặng lẽ tương trợ những gia đình giáo dân lâm nạn và sẵn sàng đón nhận mọi hy sinh vì danh Chúa Giêsu.',
      'Bị bắt giữ vào mùa thu năm 1936 tại vùng Valencia, ngài can đảm tuyên xưng đức tin trước tòa án dân quân và bị xử bắn ngày 09/12/1936. Ngài được tôn phong Chân phước Tử đạo ngày 13/10/2013 tại Tarragona trong nhóm các Nữ Tử Bác Ái Tử đạo Tây Ban Nha.',
    ].join('\n\n'),
    en: [
      'Blessed Juana Pérez Abascal (1886–1936) joined the Daughters of Charity in 1906 and spent three decades educating poor children and caring for orphans in Valencia.',
      'Arrested during the 1936 Spanish persecution, she professed her faith courageously until her martyrdom on 9 December 1936 and was beatified in Tarragona in 2013.',
    ].join('\n\n'),
  },

  'blessed-maria-josefa-del-rio': {
    vi: [
      'Chân phước María Josefa del Río Messa (1895–1936) chào đời ngày 29/04/1895 tại Tafalla (vùng Navarre, Tây Ban Nha) trong một gia đình giàu truyền thống Công Giáo. Sau khi gia nhập Tu Hội Nữ Tử Bác Ái, ngài được sai đến phục vụ tại cộng đoàn giáo dục và bác ái ở Madrid, tận tụy chăm sóc trẻ em thiếu thốn và các bệnh nhân nghèo.',
      'Mùa hè năm 1936, khi các nhà dòng bị tịch thu và các nữ tu bị truy bắt gắt gao, Sơ María Josefa vẫn bình tĩnh giữ trọn lời khấn và hiệp nhất sâu xa với các chị em trong lời cầu nguyện phó thác cho Chúa Quan Phòng.',
      'Bị bắt giữ ngày 23/09/1936 vì bị nhận ra là Nữ Tử Bác Ái, ngài hiên ngang xưng mình là con cái Giáo Hội và đón nhận cái chết tử đạo trong cùng ngày với tâm hồn tràn đầy tha thứ. Ngài được tôn phong Chân phước Tử đạo ngày 13/10/2013 tại Tarragona.',
    ].join('\n\n'),
    en: [
      'Blessed María Josefa del Río Messa (1895–1936), a Daughter of Charity from Navarre serving in Madrid, dedicated herself to the education and care of poor children.',
      'Recognized and arrested as a religious sister during the 1936 persecution, she died a martyr on 23 September 1936 and was beatified in Tarragona in 2013.',
    ].join('\n\n'),
  },

  'blessed-federico-albert': {
    vi: [
      'Chân phước Federico Albert (1820–1876) chào đời ngày 16/10/1820 tại Turin (Ý) trong một gia đình quân nhân trung lưu. Thụ phong linh mục năm 1843 dưới sự đào tạo thiêng liêng của Thánh Giuse Cafasso, ngài từng là tuyên úy hoàng gia có uy tín lớn nhưng lại chọn rời bỏ vinh hoa triều đình để về làm cha sở miền quê Lanzo Torinese suốt 24 năm (1852–1876).',
      'Thấm nhuần tinh thần bác ái của Thánh Vinh Sơn Phaolô và Thánh Giuse Bênêđictô Cottolengo, cha Federico biến giáo xứ Lanzo thành trung tâm bác ái sống động: lập trường học cho trẻ em nghèo, nhà lưu trú cho thiếu nữ lao động, trại trẻ mồ côi và phòng khám cho bệnh nhân neo đơn. Để bảo đảm sứ vụ lâu dài, năm 1869 ngài sáng lập Dòng Nữ Tu Vinh Sơn Đức Mẹ Vô Nhiễm (Suore Vincenzine di Maria Immacolata).',
      'Khi đang trực tiếp leo giàn giáo kiểm tra công trình xây dựng nhà trẻ mồ côi cho dân nghèo, ngài không may bị ngã nặng và qua đời ngày 30/09/1876 sau khi hiến dâng những đau đớn cuối cùng cho giáo xứ. Ngài được Đức Giáo Hoàng Gioan Phaolô II phong Chân phước ngày 30/09/1984.',
    ].join('\n\n'),
    en: [
      'Blessed Federico Albert (1820–1876), formed by Saint Joseph Cafasso in Turin, left royal chaplaincy honors to serve as parish priest of Lanzo Torinese for 24 years.',
      'Rooted in Vincentian charity, he founded schools, orphanages, and in 1869 the Vincentian Sisters of Mary Immaculate. He died on 30 September 1876 and was beatified by Pope John Paul II in 1984.',
    ].join('\n\n'),
  },

  'blessed-luigi-biraghi': {
    vi: [
      'Chân phước Luigi Biraghi (1801–1879) sinh ngày 02/11/1801 tại Vignate, gần thành phố Milan (Ý). Thụ phong linh mục năm 1825, ngài trở thành giáo sư môn Giáo phụ học, cha linh hướng uy tín tại Đại chủng viện Milan và Phó Giám đốc Thư viện lừng danh Biblioteca Ambrosiana, góp phần to lớn vào việc đào tạo nhiều thế hệ linh mục bác học và thánh thiện.',
      'Sống trong mạch nguồn linh đạo mục tử kết hợp đức ái Vinh Sơn và lòng tôn sùng Thánh nữ Marcellina, cha Luigi đặc biệt quan tâm đến việc giáo dục toàn diện các thiếu nữ và xây dựng nền tảng gia đình Kitô giáo vững mạnh giữa những biến động xã hội thế kỷ XIX. Năm 1838, cùng với Mẹ Marina Videmari, ngài sáng lập Hội dòng Nữ Tu Thánh nữ Marcellina chuyên về giáo dục văn hóa và đức tin.',
      'Dù nổi tiếng về học thức sâu rộng và tình bạn với nhiều học giả châu Âu, ngài vẫn sống cực kỳ đơn sơ, khiêm tốn và quảng đại chia sẻ với người nghèo cho đến ngày qua đời 11/08/1879 tại Milan. Ngài được Đức Giáo Hoàng Bênêđictô XVI tôn phong Chân phước ngày 30/04/2006.',
    ].join('\n\n'),
    en: [
      'Blessed Luigi Biraghi (1801–1879), priest of Milan, patristics scholar, seminary spiritual director, and Vice-Prefect of the Ambrosian Library, formed generations of holy clergy.',
      'In 1838 he founded the Sisters of Saint Marcellina for the Christian education of young women. He died on 11 August 1879 and was beatified in Milan on 30 April 2006.',
    ].join('\n\n'),
  },

  'blessed-anna-maria-taigi': {
    vi: [
      'Chân phước Anna Maria Taigi (1769–1837) sinh ngày 29/05/1769 tại Siena và sớm theo gia đình nghèo khó chuyển đến Rôma. Năm 20 tuổi, ngài kết hôn với ông Domenico Taigi, một người hầu bàn hiền lành nhưng nóng tính, và sinh bảy người con. Sau một cuộc hoán cải thiêng liêng sâu sắc, ngài biến chính căn nhà chật hẹp giữa lòng Rôma thành đền thờ cầu nguyện và bác ái.',
      'Vừa tần tảo may vá nuôi gia đình đông con, ngài vừa hằng ngày đi thăm bệnh nhân tại các bệnh viện Rôma, mang thức ăn chia sẻ cho những người ăn xin túng quẫn hơn mình theo tinh thần bác ái Vinh Sơn, đồng thời nhận được đặc sủng chiêm niệm phi thường — nhiều Hồng y, Giám mục và cả các vị Giáo Hoàng đã tìm đến xin lời khuyên khôn ngoan từ người nội trợ bình dị này.',
      'Mặc dù nhiều lần đối diện với bệnh tật và túng thiếu, ngài luôn kiên nhẫn, dịu dàng cảm hóa cả gia đình và hiến dâng mọi đau khổ cầu nguyện cho hòa bình Giáo Hội. Ngài qua đời tại Rôma ngày 09/06/1837 và được Đức Giáo Hoàng Bênêđictô XV phong Chân phước ngày 30/05/1920 — mẫu gương tuyệt đẹp về sự nên thánh giữa đời sống hôn nhân gia đình.',
    ].join('\n\n'),
    en: [
      'Blessed Anna Maria Taigi (1769–1837) was a Roman wife, mother of seven, and mystic who sanctified ordinary domestic labor through tireless prayer and care for the sick poor in Rome’s hospitals.',
      'Sought out for spiritual counsel by popes, cardinals, and the poor alike, she died on 9 June 1837 and was beatified by Pope Benedict XV in 1920.',
    ].join('\n\n'),
  },
};
