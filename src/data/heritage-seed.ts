import type {
  ConferenceCode,
  GlobalProvinceItem,
  LibraryBook,
  SuperiorGeneralProfile,
  VincentianPrayerItem,
} from '../types/heritage';
import { VINCENTIAN_BOOKLET_PRAYERS } from './vincentian-daily-prayers';

export const LIBRARY_COVER_IMAGE = '/src/assets/images/vincentian_library_manuscript_1795740440175.jpg';
export const CHAPEL_PRAYER_IMAGE = '/src/assets/images/miraculous_medal_chapel_1795740438672.jpg';

export const INITIAL_BOOKS: LibraryBook[] = [
  {
    id: 'book-coste-xi',
    slug: 'coste-conferences-to-cm',
    category: 'COSTE_CONFERENCES',
    publicationYear: 1924,
    coverUrl: LIBRARY_COVER_IMAGE,
    translations: {
      vi: {
        title: 'Thư Từ, Huấn Dụ & Tài Liệu (Bộ Coste Tập XI–XII)',
        subtitle: 'Pierre Coste, CM (Chủ biên)',
        authorDisplay: 'Thánh Vinh Sơn Phaolô',
        description:
          'Tuyển tập cốt lõi các bài huấn dụ tại Nhà Mẹ Saint-Lazare về Năm Nhân Đức Đặc Thù, tình yêu hiệu quả với người nghèo và tinh thần truyền giáo.',
      },
      en: {
        title: 'Correspondence, Conferences & Documents (Coste Vol. XI–XII)',
        subtitle: 'Edited by Pierre Coste, CM',
        authorDisplay: 'Saint Vincent de Paul',
        description:
          'Core spiritual conferences delivered at Saint-Lazare on the Five Characteristic Virtues, affective and effective love of the poor, and missionary zeal.',
      },
      fr: {
        title: 'Correspondance, Entretiens, Documents (Coste XI–XII)',
        subtitle: 'Édition critique par Pierre Coste, CM',
        authorDisplay: 'Saint Vincent de Paul',
        description:
          'Entretiens spirituels donnés à Saint-Lazare sur les cinq vertus propres et le service des pauvres.',
      },
    },
    chapters: [
      {
        id: 'ch-coste-01',
        chapterNumber: 1,
        chapterCode: 'COSTE_XI_32',
        translations: {
          vi: {
            title: 'Chương 1: Năm Nhân Đức Đặc Thù của Tu Hội Truyền Giáo',
            contentMarkdown: `Anh em rất thân mến,\n\nĐể bước theo Đức Giêsu Kitô, Đấng Rao Giảng Tin Mừng cho Người Nghèo, Tu Hội Nhỏ Bé của chúng ta cần mặc lấy Năm Nhân Đức Đặc Thù như năm viên đá nhẵn của Đa-vít:\n\n1. Sự Đơn Sơ (Simplicity): Luôn nói sự thật cách ngay thẳng, nhắm duy nhất đến Thiên Chúa, không quanh co vụ lợi.\n\n2. Sự Khiêm Nhường (Humility): Nhìn nhận mọi ơn lành đều đến từ Thiên Chúa và vui lòng đón nhận chỗ rốt hết.\n\n3. Sự Hiền Hậu (Meekness): Đón tiếp mọi anh chị em, đặc biệt những người nghèo khó cùng cực bằng ánh mắt dịu dàng và lời nói nâng đỡ.\n\n4. Sự Hãm Mình (Mortification): Làm chủ giác quan, cảm xúc và ý riêng để sẵn sàng ra đi đến những miền truyền giáo gian khó nhất.\n\n5. Lòng Nhiệt Thành Cứu Các Linh Hồn (Zeal for Souls): Đặt phần rỗi và phẩm giá người nghèo lên trên mọi sự tiện nghi bản thân.`,
          },
          en: {
            title: 'Chapter 1: The Five Characteristic Virtues of the Mission',
            contentMarkdown: `My dear confreres,\n\nTo follow Jesus Christ, Evangelizer of the Poor, our Little Company must clothe itself in the Five Characteristic Virtues:\n\n1. Simplicity: Speaking the truth openly and seeking God alone without duplicity.\n\n2. Humility: Recognizing that every good comes from God and embracing the lowest place.\n\n3. Meekness: Welcoming every person—above all the most abandoned poor—with gentleness and patience.\n\n4. Mortification: Mastering our senses and self-will so we remain free for the hardest missions.\n\n5. Zeal for Souls: Placing the salvation and dignity of the poor above personal comfort.`,
          },
          fr: {
            title: 'Chapitre 1 : Les Cinq Vertus Propres de la Mission',
            contentMarkdown: `Mes chers confrères,\n\nPour suivre Jésus-Christ évangélisateur des pauvres, la Petite Compagnie doit revêtir cinq vertus fondamentales : la Simplicité, l’Humilité, la Douceur, la Mortification et le Zèle pour le salut des âmes.`,
          },
        },
      },
      {
        id: 'ch-coste-02',
        chapterNumber: 2,
        chapterCode: 'COSTE_I_198',
        translations: {
          vi: {
            title: 'Chương 2: Bỏ Chúa Để Đi Gặp Chúa Nơi Người Nghèo',
            contentMarkdown: `Cha Antoine Portail thân mến,\n\nCầu nguyện là hơi thở của người thừa sai. Chúng ta không bao giờ tự ý bỏ giờ kinh nguyện cộng đoàn. Tuy nhiên, nếu ngay giữa giờ cầu nguyện có một người nghèo đang hấp hối hoặc cần cứu giúp khẩn cấp, anh em đừng ngần ngại: hãy rời bàn thờ để đến với họ.\n\nĐó không phải là bỏ Chúa, nhưng là “bỏ Chúa để đi gặp Chúa” — rời bỏ Chúa trong giờ kinh để gặp chính Chúa đang hiện diện sống động nơi thân xác người nghèo khổ.`,
          },
          en: {
            title: 'Chapter 2: Leaving God for God in the Poor',
            contentMarkdown: `Dear Father Antoine Portail,\n\nPrayer is the lifeblood of the missioner; we never casually neglect it. Yet if during prayer a poor person in agony calls for urgent aid, do not hesitate: go immediately to serve them.\n\nThis is never abandoning God; rather, it is “leaving God for God”—leaving Christ in prayer to meet the very same Christ suffering in the poor.`,
          },
        },
      },
      {
        id: 'ch-coste-03',
        chapterNumber: 3,
        chapterCode: 'COSTE_XI_393',
        translations: {
          vi: {
            title: 'Chương 3: Đức Ái Cảm Xúc và Đức Ái Hiệu Quả',
            contentMarkdown: `Chúng ta hãy yêu mến Thiên Chúa, thưa anh em, hãy yêu mến Thiên Chúa; nhưng phải yêu bằng sức mạnh đôi cánh tay và bằng mồ hôi trên trán.\n\nBởi lẽ nhiều khi các tâm tình đạo đức cảm xúc rất tốt đẹp, nhưng nếu không dẫn tới thực hành đức ái hiệu quả — lo cơm áo, thuốc men, giáo dục và nâng cao phẩm giá người nghèo — thì lòng yêu mến ấy vẫn còn dang dở.`,
          },
          en: {
            title: 'Chapter 3: Affective and Effective Love',
            contentMarkdown: `Let us love God, my brothers, let us love God, but let it be with the strength of our arms and the sweat of our brows.\n\nAffective devotion is precious, yet it must always blossom into effective love—providing bread, medicine, education, and dignity for the poor.`,
          },
        },
      },
    ],
  },
  {
    id: 'book-cm-constitutions',
    slug: 'cm-constitutions-statutes',
    category: 'CONSTITUTIONS',
    publicationYear: 1984,
    coverUrl: LIBRARY_COVER_IMAGE,
    translations: {
      vi: {
        title: 'Hiến Pháp & Quy Chế Tu Hội Truyền Giáo (CM)',
        subtitle: 'Văn kiện Canh tân hậu Công đồng Vaticanô II',
        authorDisplay: 'Tu Hội Truyền Giáo',
        description:
          'Bản Hiến Pháp trình bày mục đích, đời sống huynh đệ cộng đoàn, các lời khấn và sứ vụ loan báo Tin Mừng cho người nghèo trên toàn thế giới.',
      },
      en: {
        title: 'Constitutions and Statutes of the Congregation of the Mission',
        subtitle: 'Post-Vatican II Renewed Constitutions',
        authorDisplay: 'Congregation of the Mission',
        description:
          'Foundational text defining the purpose, vows, community life, and global missionary ministry of the Congregation.',
      },
    },
    chapters: [
      {
        id: 'ch-const-01',
        chapterNumber: 1,
        chapterCode: 'CONST_ART_01',
        translations: {
          vi: {
            title: 'Điều 1–2: Mục Đích & Bản Chất Sứ Vụ Tu Hội',
            contentMarkdown: `Điều 1: Mục đích của Tu Hội Truyền Giáo là bước theo Đức Kitô, Đấng Rao Giảng Tin Mừng cho Người Nghèo. Mục đích này được thực hiện khi các thành viên và cộng đoàn trung thành với Thánh Vinh Sơn:\n\n• Hết sức mặc lấy tinh thần của chính Đức Kitô;\n• Hiến thân loan báo Tin Mừng cho người nghèo, nhất là những người bị bỏ rơi hơn cả;\n• Giúp đào tạo hàng giáo sĩ và giáo dân, đưa họ đến sự tham dự trọn vẹn hơn vào công cuộc loan báo Tin Mừng cho người nghèo.\n\nĐiều 2: Để trung thành với sứ vụ ấy, Tu Hội luôn nhạy bén lắng nghe dấu chỉ thời đại và sẵn sàng lên đường đến những vùng ngoại biên mới.`,
          },
          en: {
            title: 'Articles 1–2: Purpose and Missionary Nature',
            contentMarkdown: `Article 1: The purpose of the Congregation of the Mission is to follow Christ evangelizing the poor. This purpose is achieved when members and communities, faithful to St. Vincent:\n\n• Make every effort to put on the spirit of Christ Himself;\n• Give themselves to evangelizing the poor, especially the most abandoned;\n• Help in the formation of clergy and laity for fuller participation in evangelizing the poor.`,
          },
        },
      },
      {
        id: 'ch-const-02',
        chapterNumber: 2,
        chapterCode: 'CONST_ART_40',
        translations: {
          vi: {
            title: 'Điều 40–45: Đời Sống Cầu Nguyện & Giờ Kinh Phụng Vụ',
            contentMarkdown: `Cầu nguyện là nguồn sức mạnh không thể thiếu của cộng đoàn thừa sai. Mỗi ngày các thành viên cử hành Thánh Thể, đọc Giờ Kinh Phụng Vụ chung hoặc riêng theo truyền thống Giáo hội, dành thời gian suy niệm Lời Chúa và xét mình hằng ngày theo lời dạy của Thánh Vinh Sơn.`,
          },
          en: {
            title: 'Articles 40–45: Prayer and the Liturgy of the Hours',
            contentMarkdown: `Prayer is the indispensable vitality of the missionary community. Each day confreres celebrate the Eucharist, pray the Liturgy of the Hours, devote time to mental prayer, and practice the daily Examen taught by St. Vincent.`,
          },
        },
      },
    ],
  },
  {
    id: 'book-louise-writings',
    slug: 'spiritual-writings-st-louise',
    category: 'LOUISE_WRITINGS',
    publicationYear: 1991,
    coverUrl: LIBRARY_COVER_IMAGE,
    translations: {
      vi: {
        title: 'Bút Tích Thiêng Liêng Thánh Nữ Louise de Marillac',
        subtitle: 'Thư từ và Suy niệm gửi các Nữ Tử Bác Ái',
        authorDisplay: 'Thánh nữ Louise de Marillac',
        description:
          'Những bức thư tràn đầy tình mẫu tử, sự khôn ngoan tổ chức và chiều sâu chiêm niệm giữa đời sống phục vụ người nghèo.',
      },
      en: {
        title: 'Spiritual Writings of Saint Louise de Marillac',
        subtitle: 'Letters and Meditations to the Daughters of Charity',
        authorDisplay: 'Saint Louise de Marillac',
        description:
          'Letters and spiritual reflections uniting deep contemplation with practical charity for the sick and abandoned.',
      },
    },
    chapters: [
      {
        id: 'ch-louise-01',
        chapterNumber: 1,
        chapterCode: 'LOUISE_A2',
        translations: {
          vi: {
            title: 'Ánh Sáng Lễ Hiện Xuống (Lumière de Pentecôte 1623)',
            contentMarkdown: `Vào ngày Lễ Chúa Thánh Thần Hiện Xuống năm 1623, khi đang cầu nguyện tại nhà thờ Saint-Nicolas-des-Champs ở Paris, tâm hồn tôi bỗng được chiếu sáng kỳ diệu. Mọi nghi ngờ tan biến và tôi nhận ra một ngày kia mình sẽ sống ơn gọi phục vụ người nghèo trong một cộng đoàn đi ra giữa phố phường, không còn bị ngăn cách bởi song sắt đan viện.`,
          },
          en: {
            title: 'The Light of Pentecost (1623)',
            contentMarkdown: `On the Feast of Pentecost 1623, while praying in Saint-Nicolas-des-Champs in Paris, my mind was suddenly freed from all doubt. I understood that a time would come when I would serve the poor in a community walking freely through the streets rather than enclosed behind cloister grilles.`,
          },
        },
      },
    ],
  },
  {
    id: 'book-ssvp-rule',
    slug: 'ssvp-international-rule',
    category: 'SPIRITUALITY',
    publicationYear: 2003,
    coverUrl: LIBRARY_COVER_IMAGE,
    translations: {
      vi: {
        title: 'Nội Quy Quốc Tế Hội Thánh Vinh Sơn Phaolô (SSVP)',
        subtitle: 'Di sản Chân phước Frédéric Ozanam',
        authorDisplay: 'Hội đồng Quốc tế SSVP',
        description:
          'Hướng dẫn hoạt động thăm viếng tại gia, liên kết các Hội đồng giáo xứ và sứ vụ bác ái giáo dân.',
      },
      en: {
        title: 'International Rule of the Society of St. Vincent de Paul',
        subtitle: 'Legacy of Blessed Frédéric Ozanam',
        authorDisplay: 'SSVP Council General International',
        description:
          'Principles of person-to-person home visits, parish conferences, and lay Vincentian solidarity.',
      },
    },
    chapters: [
      {
        id: 'ch-ssvp-01',
        chapterNumber: 1,
        chapterCode: 'SSVP_1_2',
        translations: {
          vi: {
            title: 'Sứ Vụ Thăm Viếng Tận Nhà & Tôn Trọng Phẩm Giá',
            contentMarkdown: `Không có việc bác ái nào xa lạ với Hội Thánh Vinh Sơn Phaolô. Cốt lõi của Hội là sự gặp gỡ trực tiếp từ trái tim đến trái tim tại chính ngôi nhà của người nghèo, lắng nghe họ như bạn hữu và đồng hành giúp họ tự đứng vững.`,
          },
          en: {
            title: 'Person-to-Person Home Visits & Dignity',
            contentMarkdown: `No work of charity is foreign to the Society. Its heart lies in direct, respectful home visits—meeting those in need as friends and walking alongside them toward self-reliance.`,
          },
        },
      },
    ],
  },
];

// Complete 25 Superiors General of the Congregation of the Mission (1625 – Present)
const RAW_25_SUPERIORS: {
  order: number;
  start: number;
  end: number | null;
  nat: string;
  name: string;
  viBio: string;
  enBio: string;
  assemblies: { number: number; year: number; location: string }[];
  letter?: { viTitle: string; enTitle: string; year: number; viEx: string; enEx: string };
}[] = [
  { order: 1, start: 1625, end: 1660, nat: 'FR', name: 'Thánh Vinh Sơn Phaolô (St. Vincent de Paul)', viBio: 'Đấng Sáng Lập và Bề Trên Tổng Quyền tiên khởi, đặt nền móng toàn bộ Gia đình Vinh Sơn.', enBio: 'Founder and First Superior General who shaped the charism of the entire Vincentian Family.', assemblies: [{ number: 1, year: 1651, location: 'Paris' }], letter: { viTitle: 'Quy Luật Chung Tu Hội Truyền Giáo', enTitle: 'Common Rules of the Congregation', year: 1658, viEx: 'Kim chỉ nam sống đơn sơ, khiêm nhường và truyền giáo cho người nghèo nông thôn.', enEx: 'Enduring spiritual roadmap of simplicity, humility, and rural missions.' } },
  { order: 2, start: 1661, end: 1672, nat: 'FR', name: 'Cha René Alméras, CM', viBio: 'Người kế vị trực tiếp Thánh Vinh Sơn, củng cố cơ cấu quản trị và mở rộng các nhà tại châu Âu.', enBio: 'Immediate successor of St. Vincent who consolidated governance and European foundations.', assemblies: [{ number: 2, year: 1661, location: 'Paris' }, { number: 3, year: 1668, location: 'Paris' }] },
  { order: 3, start: 1673, end: 1697, nat: 'FR', name: 'Cha Edme Jolly, CM', viBio: 'Hoàn thiện các quy chế chủng viện và phát triển mạnh sứ vụ truyền giáo tại Ý, Ba Lan.', enBio: 'Strengthened seminary formation and expanded missions in Italy and Poland.', assemblies: [{ number: 4, year: 1673, location: 'Paris' }, { number: 5, year: 1685, location: 'Paris' }] },
  { order: 4, start: 1697, end: 1703, nat: 'FR', name: 'Cha Nicolas Pierron, CM', viBio: 'Khởi đầu sứ vụ truyền giáo Tu Hội tại Trung Hoa (1699) và tiếp tục án phong thánh cho Đấng Sáng Lập.', enBio: 'Initiated the Congregation’s first mission to China (1699) and advanced St. Vincent’s canonization cause.', assemblies: [{ number: 6, year: 1697, location: 'Paris' }] },
  { order: 5, start: 1703, end: 1710, nat: 'FR', name: 'Cha François Watel, CM', viBio: 'Chăm lo đời sống thiêng liêng cộng đoàn trong thời kỳ chiến tranh và đói kém tại Pháp.', enBio: 'Shepherded communities through war and famine in early 18th-century France.', assemblies: [{ number: 7, year: 1703, location: 'Paris' }] },
  { order: 6, start: 1711, end: 1747, nat: 'FR', name: 'Cha Jean Bonnet, CM', viBio: 'Chứng kiến biến cố trọng đại phong Chân phước (1729) và Hiển Thánh (1737) cho Cha Thánh Vinh Sơn.', enBio: 'Witnessed the beatification (1729) and canonization (1737) of St. Vincent de Paul.', assemblies: [{ number: 8, year: 1711, location: 'Paris' }, { number: 9, year: 1724, location: 'Paris' }] },
  { order: 7, start: 1747, end: 1761, nat: 'FR', name: 'Cha Jean-Baptiste Couty, CM', viBio: 'Mở rộng hiện diện Tu Hội tại Bồ Đào Nha, Tây Ban Nha và các vùng truyền giáo Địa Trung Hải.', enBio: 'Expanded missions across Iberia and the Mediterranean.', assemblies: [{ number: 10, year: 1747, location: 'Paris' }] },
  { order: 8, start: 1762, end: 1787, nat: 'FR', name: 'Cha Antoine Jacquier, CM', viBio: 'Đón nhận sứ vụ kế thừa các trường học và truyền giáo tại Trung Hoa và Cận Đông.', enBio: 'Assumed major educational and missionary commitments in China and the Levant.', assemblies: [{ number: 11, year: 1762, location: 'Paris' }, { number: 12, year: 1774, location: 'Paris' }] },
  { order: 9, start: 1788, end: 1800, nat: 'FR', name: 'Cha Félix Cayla de la Garde, CM', viBio: 'Chèo lái Tu Hội qua bão tố Cách mạng Pháp 1789 khi Nhà Mẹ Saint-Lazare bị giải thể.', enBio: 'Guided the Congregation through the upheaval of the French Revolution and dispersion from Saint-Lazare.', assemblies: [{ number: 13, year: 1788, location: 'Paris' }] },
  { order: 10, start: 1827, end: 1828, nat: 'FR', name: 'Cha Pierre-Joseph de Wailly, CM', viBio: 'Bề Trên Tổng Quyền đầu tiên sau giai đoạn tái lập chính thức Tu Hội hậu Cách mạng.', enBio: 'First Superior General elected after the restoration of the Congregation.', assemblies: [{ number: 14, year: 1827, location: 'Paris' }] },
  { order: 11, start: 1829, end: 1834, nat: 'FR', name: 'Cha Dominique Salhorgne, CM', viBio: 'Tại vị trong thời điểm Đức Mẹ hiện ra ban Ảnh Phép Lạ (1830) và Hội SSVP ra đời (1833).', enBio: 'Served during the 1830 Miraculous Medal apparitions and the 1833 founding of SSVP.', assemblies: [{ number: 15, year: 1829, location: 'Paris' }] },
  { order: 12, start: 1835, end: 1842, nat: 'FR', name: 'Cha Jean-Baptiste Nozo, CM', viBio: 'Thúc đẩy sứ vụ tại Hoa Kỳ, Ethiopia (Thánh Justin de Jacobis) và Trung Hoa (Thánh Perboyre).', enBio: 'Supported key missions in the US, Ethiopia (St. Justin de Jacobis), and China.', assemblies: [{ number: 16, year: 1835, location: 'Paris' }] },
  { order: 13, start: 1843, end: 1874, nat: 'FR', name: 'Cha Jean-Baptiste Étienne, CM', viBio: 'Nhà canh tân vĩ đại thế kỷ XIX, phục hưng tinh thần Vinh Sơn toàn cầu và phát triển vượt bậc nhân sự.', enBio: 'Great 19th-century restorer who revitalized both CM and Daughters of Charity worldwide.', assemblies: [{ number: 17, year: 1843, location: 'Paris' }, { number: 18, year: 1849, location: 'Paris' }] },
  { order: 14, start: 1874, end: 1878, nat: 'FR', name: 'Cha Eugène Boré, CM', viBio: 'Học giả Đông phương học lừng danh, mở rộng đối thoại văn hóa và sứ vụ giáo dục tại Trung Đông.', enBio: 'Distinguished orientalist who strengthened educational missions in the Middle East.', assemblies: [{ number: 19, year: 1874, location: 'Paris' }] },
  { order: 15, start: 1878, end: 1914, nat: 'FR', name: 'Cha Antoine Fiat, CM', viBio: 'Nhiệm kỳ 36 năm phát triển mạnh các tỉnh dòng Châu Mỹ Latinh, Á Châu và Châu Phi.', enBio: '36-year tenure expanding provinces across Latin America, Asia, and Africa.', assemblies: [{ number: 20, year: 1878, location: 'Paris' }, { number: 21, year: 1902, location: 'Paris' }] },
  { order: 16, start: 1914, end: 1916, nat: 'FR', name: 'Cha Émile Villette, CM', viBio: 'Dẫn dắt cộng đoàn giữ vững bác ái trong những năm khốc liệt đầu Thế chiến Thứ nhất.', enBio: 'Guided the Congregation through the opening years of World War I.', assemblies: [{ number: 22, year: 1914, location: 'Paris' }] },
  { order: 17, start: 1919, end: 1933, nat: 'FR', name: 'Cha François Verdier, CM', viBio: 'Tổ chức mừng kỷ niệm 300 năm thành lập Tu Hội (1925) và ủng hộ bộ ấn bản kinh điển Pierre Coste.', enBio: 'Led the 300th Anniversary (1925) and supported Pierre Coste’s critical edition of St. Vincent.', assemblies: [{ number: 23, year: 1919, location: 'Paris' }, { number: 24, year: 1931, location: 'Paris' }] },
  { order: 18, start: 1933, end: 1947, nat: 'FR', name: 'Cha Charles Souvay, CM', viBio: 'Chứng kiến lễ phong hiển thánh cho Thánh nữ Louise de Marillac (1934) và dẫn dắt Tu Hội qua Thế chiến II.', enBio: 'Witnessed St. Louise de Marillac’s canonization (1934) and led through World War II.', assemblies: [{ number: 25, year: 1933, location: 'Paris' }] },
  { order: 19, start: 1947, end: 1968, nat: 'US', name: 'Cha William Slattery, CM', viBio: 'Bề Trên Tổng Quyền người Hoa Kỳ đầu tiên; dời Tổng Công Quyền về Rôma (1963) và tham dự Công đồng Vaticanô II.', enBio: 'First American Superior General; relocated the General Curia to Rome (1963) and attended Vatican II.', assemblies: [{ number: 30, year: 1947, location: 'Paris' }, { number: 33, year: 1963, location: 'Rome' }] },
  { order: 20, start: 1968, end: 1980, nat: 'US', name: 'Cha James Richardson, CM', viBio: 'Lãnh đạo tiến trình canh tân Hiến Pháp hậu Vaticanô II với trọng tâm “Theo Đức Kitô rao giảng Tin Mừng cho người nghèo”.', enBio: 'Guided the post-Vatican II renewal of the Constitutions centered on evangelizing the poor.', assemblies: [{ number: 34, year: 1968, location: 'Rome' }, { number: 35, year: 1974, location: 'Rome' }] },
  { order: 21, start: 1980, end: 1992, nat: 'US', name: 'Cha Richard McCullen, CM', viBio: 'Ban hành bản Hiến Pháp & Quy Chế chính thức năm 1984 và thúc đẩy hợp tác Gia đình Vinh Sơn.', enBio: 'Promulgated the 1984 Constitutions and Statutes and fostered global Vincentian collaboration.', assemblies: [{ number: 36, year: 1980, location: 'Rome' }, { number: 37, year: 1986, location: 'Rome' }] },
  { order: 22, start: 1992, end: 2004, nat: 'US', name: 'Cha Robert P. Maloney, CM', viBio: 'Tác giả nhiều công trình linh đạo Vinh Sơn hiện đại, kiến tạo liên kết chặt chẽ toàn cầu giữa các nhánh Gia đình Vinh Sơn.', enBio: 'Prolific spiritual writer who forged global collaboration across the entire Vincentian Family.', assemblies: [{ number: 38, year: 1992, location: 'Rome' }, { number: 39, year: 1998, location: 'Rome' }], letter: { viTitle: 'Con Đường Thánh Vinh Sơn Hôm Nay', enTitle: 'The Way of Vincent de Paul', year: 1998, viEx: 'Mười hai đặc nét linh đạo Vinh Sơn cho thiên niên kỷ mới.', enEx: 'Renewal of Vincentian spirituality for the third millennium.' } },
  { order: 23, start: 2004, end: 2016, nat: 'US', name: 'Cha G. Gregory Gay, CM', viBio: 'Đẩy mạnh thay đổi có hệ thống (Systemic Change) giúp người nghèo thoát nghèo bền vững và mở rộng truyền giáo Á – Phi.', enBio: 'Championed Systemic Change for sustainable poverty eradication and new missions in Asia and Africa.', assemblies: [{ number: 40, year: 2004, location: 'Rome' }, { number: 41, year: 2010, location: 'Paris' }] },
  { order: 24, start: 2016, end: 2022, nat: 'AR', name: 'Cha Tomaž Mavrič, CM (Nhiệm kỳ I)', viBio: 'Đắc cử tại Đại hội đồng 42 (Chicago 2016), khởi xướng chiến dịch toàn cầu Liên minh Gia đình Vinh Sơn cho người vô gia cư (FHA).', enBio: 'Elected at the 42nd General Assembly (Chicago 2016); launched the FamVin Homeless Alliance (FHA).', assemblies: [{ number: 42, year: 2016, location: 'Chicago' }], letter: { viTitle: 'Mặc Lấy Tinh Thần Thánh Vinh Sơn Trong Thế Giới Toàn Cầu', enTitle: 'Globalization of Charity', year: 2017, viEx: 'Kỷ niệm 400 năm Đoàn sủng Vinh Sơn (1617–2017).', enEx: '400th Anniversary of the Vincentian Charism (1617–2017).' } },
  { order: 25, start: 2022, end: null, nat: 'AR', name: 'Cha Tomaž Mavrič, CM (Đương kim Bề Trên Tổng Quyền)', viBio: 'Tái đắc cử tại Đại hội đồng 43 (Rôma 2022), lãnh đạo toàn Tu Hội mừng Năm Thánh 400 năm thành lập Tu Hội Truyền Giáo (1625–2025) và định hướng sứ vụ thời đại mới.', enBio: 'Re-elected at the 43rd General Assembly (Rome 2022), leading the 400th Anniversary of the Congregation of the Mission (1625–2025) and ongoing renewal.', assemblies: [{ number: 43, year: 2022, location: 'Rome' }], letter: { viTitle: '400 Năm Thành Lập Tu Hội Truyền Giáo (1625–2025)', enTitle: '400th Anniversary of the Congregation of the Mission', year: 2025, viEx: 'Canh tân ngọn lửa truyền giáo, đồng hành với người nghèo và sống hiệp hành trong Gia đình Vinh Sơn.', enEx: 'Renewing the missionary fire and walking synodally with the poor.' } },
];

export const INITIAL_SUPERIORS: SuperiorGeneralProfile[] = RAW_25_SUPERIORS.map((s) => ({
  id: `sg-${String(s.order).padStart(2, '0')}`,
  orderNumber: s.order,
  termStartYear: s.start,
  termEndYear: s.end,
  nationalityCode: s.nat,
  generalAssemblies: s.assemblies,
  translations: {
    vi: {
      fullName: s.name,
      summaryBio: s.viBio,
      pastoralLetters: s.letter
        ? [{ title: s.letter.viTitle, year: s.letter.year, excerpt: s.letter.viEx }]
        : [],
    },
    en: {
      fullName: s.name
        .replace(/^Thánh Vinh Sơn Phaolô \(St\. Vincent de Paul\)$/i, 'St. Vincent de Paul')
        .replace(/^Cha\s+/i, 'Fr. ')
        .replace(/\(Nhiệm kỳ I\)/gi, '(First Term)')
        .replace(/\(Đương kim Bề Trên Tổng Quyền\)/gi, '(Current Superior General)'),
      summaryBio: s.enBio,
      pastoralLetters: s.letter
        ? [{ title: s.letter.enTitle, year: s.letter.year, excerpt: s.letter.enEx }]
        : [],
    },
  },
}));

export const CONTINENTAL_CONFERENCES: {
  code: ConferenceCode;
  color: string;
  viName: string;
  enName: string;
  viRegion: string;
  enRegion: string;
}[] = [
  { code: 'ASPAC', color: '#0369A1', viName: 'ASPAC · Châu Á – Thái Bình Dương', enName: 'ASPAC · Asia-Pacific', viRegion: 'Việt Nam, Philippines, Trung Quốc, Ấn Độ, Indonesia, Úc...', enRegion: 'Vietnam, Philippines, China, India, Indonesia, Australia...' },
  { code: 'COVIAM', color: '#B45309', viName: 'COVIAM · Châu Phi & Madagascar', enName: 'COVIAM · Africa & Madagascar', viRegion: 'Madagascar, Ethiopia, Congo, Nigeria, Cameroon, Kenya...', enRegion: 'Madagascar, Ethiopia, Congo, Nigeria, Cameroon, Kenya...' },
  { code: 'CLAPVI', color: '#15803D', viName: 'CLAPVI · Châu Mỹ Latinh', enName: 'CLAPVI · Latin America', viRegion: 'Colombia, Brazil, Mexico, Peru, Argentina, Chile...', enRegion: 'Colombia, Brazil, Mexico, Peru, Argentina, Chile...' },
  { code: 'CEVIM', color: '#4338CA', viName: 'CEVIM · Châu Âu & Cận Đông', enName: 'CEVIM · Europe & Middle East', viRegion: 'Tổng Công Quyền Rôma, Pháp, Ba Lan, Slovakia, Tây Ban Nha, Ý...', enRegion: 'General Curia Rome, France, Poland, Slovakia, Spain, Italy...' },
  { code: 'NCV', color: '#9D174D', viName: 'NCV · Bắc Mỹ (Hoa Kỳ)', enName: 'NCV · North America (USA)', viRegion: 'Tỉnh dòng Miền Đông & Miền Tây Hoa Kỳ, các Đại học Vinh Sơn...', enRegion: 'Eastern & Western US Provinces, DePaul, St. John’s, Niagara...' },
];

export const INITIAL_PROVINCES: GlobalProvinceItem[] = [
  {
    id: 'prov-curia',
    conferenceCode: 'CEVIM',
    branchCode: 'CM',
    provinceType: 'GENERAL_CURIA',
    countries: ['IT'],
    headquartersCity: 'Rome, Italy',
    address: 'Via dei Capassini 70, 00164 Roma, Italy',
    lat: 41.9028,
    lng: 12.4964,
    websiteUrl: 'https://cmglobal.org',
    translations: {
      vi: { name: 'Tổng Công Quyền Tu Hội Truyền Giáo (General Curia)', ministryFields: 'Điều hành toàn cầu Tu Hội CM, hiệp thông Gia đình Vinh Sơn và các Miền truyền giáo Quốc tế.' },
      en: { name: 'General Curia of the Congregation of the Mission', ministryFields: 'Global governance, International Missions, and Vincentian Family coordination.' },
    },
  },
  {
    id: 'prov-vietnam',
    conferenceCode: 'ASPAC',
    branchCode: 'CM',
    provinceType: 'PROVINCE',
    countries: ['VN'],
    headquartersCity: 'Đà Lạt & TP. Hồ Chí Minh, Việt Nam',
    address: '42 Nguyễn Văn Trỗi, Đà Lạt / TP. Hồ Chí Minh, Việt Nam',
    lat: 11.9404,
    lng: 108.4583,
    websiteUrl: 'https://vinhson.net',
    translations: {
      vi: { name: 'Tỉnh Dòng Việt Nam (CM Vietnam)', ministryFields: 'Truyền giáo vùng sâu đồng bào dân tộc, mục vụ di dân, đào tạo giáo sĩ, giáo dục và bác ái xã hội.' },
      en: { name: 'Province of Vietnam (CM)', ministryFields: 'Indigenous outreach, migrant pastoral care, seminary formation, and social charity.' },
    },
  },
  {
    id: 'prov-dc-vietnam',
    conferenceCode: 'ASPAC',
    branchCode: 'DC',
    provinceType: 'PROVINCE',
    countries: ['VN'],
    headquartersCity: 'TP. Hồ Chí Minh, Việt Nam',
    address: '42 Tú Xương, Quận 3, TP. Hồ Chí Minh, Việt Nam',
    lat: 10.7769,
    lng: 106.6881,
    websiteUrl: 'https://filles-de-la-charite.org',
    translations: {
      vi: { name: 'Tỉnh Dòng Nữ Tử Bác Ái Việt Nam (DC)', ministryFields: 'Chăm sóc bệnh nhân phong, trẻ mồ côi, người khuyết tật, y tế cộng đồng và giáo dục.' },
      en: { name: 'Province of Vietnam (Daughters of Charity)', ministryFields: 'Healthcare, orphanages, disability care, and community education.' },
    },
  },
  {
    id: 'prov-philippines',
    conferenceCode: 'ASPAC',
    branchCode: 'CM',
    provinceType: 'PROVINCE',
    countries: ['PH'],
    headquartersCity: 'Quezon City, Philippines',
    address: '959 San Marcelino St., Ermita, Manila / Quezon City',
    lat: 14.5995,
    lng: 120.9842,
    websiteUrl: 'https://cmphilippines.org',
    translations: {
      vi: { name: 'Tỉnh Dòng Philippines (CM)', ministryFields: 'Đại học Adamson, mục vụ khu ổ chuột Payatas, đào tạo thần học St. Vincent School of Theology.' },
      en: { name: 'Province of the Philippines (CM)', ministryFields: 'Adamson University, urban poor ministries, St. Vincent School of Theology.' },
    },
  },
  {
    id: 'prov-china-taiwan',
    conferenceCode: 'ASPAC',
    branchCode: 'CM',
    provinceType: 'PROVINCE',
    countries: ['TW', 'CN'],
    headquartersCity: 'Taipei, Taiwan',
    address: 'Taipei & Kaohsiung, Taiwan',
    lat: 25.033,
    lng: 121.5654,
    websiteUrl: 'https://cmglobal.org',
    translations: {
      vi: { name: 'Tỉnh Dòng Trung Hoa (China Province)', ministryFields: 'Mục vụ giáo xứ, đồng hành giới trẻ và tiếp nối di sản Thánh Clet & Thánh Perboyre.' },
      en: { name: 'Province of China (CM)', ministryFields: 'Parish ministry, youth apostolate, and legacy of Sts. Clet and Perboyre.' },
    },
  },
  {
    id: 'prov-india-south',
    conferenceCode: 'ASPAC',
    branchCode: 'CM',
    provinceType: 'PROVINCE',
    countries: ['IN'],
    headquartersCity: 'Mysuru & Berhampur, India',
    address: 'De Paul Nagar, Mysuru, Karnataka, India',
    lat: 12.2958,
    lng: 76.6394,
    websiteUrl: 'https://cmsip.org',
    translations: {
      vi: { name: 'Tỉnh Dòng Nam & Bắc Ấn Độ (CM India)', ministryFields: 'Giáo dục nông thôn, nâng đỡ người Dalit, đào tạo linh mục và truyền giáo quốc tế.' },
      en: { name: 'Provinces of North & South India (CM)', ministryFields: 'Rural schools, Dalit empowerment, seminary formation, and international missions.' },
    },
  },
  {
    id: 'prov-indonesia',
    conferenceCode: 'ASPAC',
    branchCode: 'CM',
    provinceType: 'PROVINCE',
    countries: ['ID'],
    headquartersCity: 'Surabaya, Indonesia',
    address: 'Jl. Kepanjen 4, Surabaya, East Java, Indonesia',
    lat: -7.2575,
    lng: 112.7521,
    websiteUrl: 'https://cmindonesia.org',
    translations: {
      vi: { name: 'Tỉnh Dòng Indonesia (CM)', ministryFields: 'Đại chủng viện, mục vụ quần đảo, cứu trợ thiên tai và giáo dục.' },
      en: { name: 'Province of Indonesia (CM)', ministryFields: 'Seminaries, archipelago missions, disaster relief, and education.' },
    },
  },
  {
    id: 'prov-france',
    conferenceCode: 'CEVIM',
    branchCode: 'CM',
    provinceType: 'PROVINCE',
    countries: ['FR'],
    headquartersCity: 'Paris, France',
    address: '95 Rue de Sèvres, 75006 Paris (Nhà Mẹ CM) & 140 Rue du Bac (DC)',
    lat: 48.8495,
    lng: 2.323,
    websiteUrl: 'https://cmfrance.fr',
    translations: {
      vi: { name: 'Tỉnh Dòng Pháp (Nhà Mẹ Rue de Sèvres & Rue du Bac)', ministryFields: 'Đền Thánh Thánh Vinh Sơn & Đức Mẹ Ảnh Phép Lạ, lưu trữ di sản lịch sử và mục vụ di dân.' },
      en: { name: 'Province of France (Motherhouse Paris)', ministryFields: 'Shrines of St. Vincent & Miraculous Medal, heritage archives, migrant ministry.' },
    },
  },
  {
    id: 'prov-poland',
    conferenceCode: 'CEVIM',
    branchCode: 'CM',
    provinceType: 'PROVINCE',
    countries: ['PL'],
    headquartersCity: 'Kraków, Poland',
    address: 'ul. Stradomska 4, Kraków, Poland',
    lat: 50.052,
    lng: 19.941,
    websiteUrl: 'https://misjonarze.pl',
    translations: {
      vi: { name: 'Tỉnh Dòng Ba Lan (CM Poland)', ministryFields: 'Truyền giáo bình dân, học viện thần học, xuất bản và truyền giáo Đông Âu.' },
      en: { name: 'Province of Poland (CM)', ministryFields: 'Popular missions, theological institute, publishing, and Eastern European missions.' },
    },
  },
  {
    id: 'prov-slovakia',
    conferenceCode: 'CEVIM',
    branchCode: 'CM',
    provinceType: 'PROVINCE',
    countries: ['SK'],
    headquartersCity: 'Bratislava, Slovakia',
    address: 'Prievozská, Bratislava, Slovakia',
    lat: 48.1486,
    lng: 17.1077,
    websiteUrl: 'https://vincentini.sk',
    translations: {
      vi: { name: 'Tỉnh Dòng Slovakia (Quê hương Chân phước Ján Havlík)', ministryFields: 'Hiệp hội Đức Mẹ Ảnh Phép Lạ, tuần đại phúc giáo xứ và mục vụ người vô gia cư.' },
      en: { name: 'Province of Slovakia (Home of Bl. Ján Havlík)', ministryFields: 'Miraculous Medal Association, parish missions, and homeless outreach.' },
    },
  },
  {
    id: 'prov-madagascar',
    conferenceCode: 'COVIAM',
    branchCode: 'CM',
    provinceType: 'PROVINCE',
    countries: ['MG'],
    headquartersCity: 'Antananarivo, Madagascar',
    address: 'Akamasoa & Antananarivo, Madagascar',
    lat: -18.8792,
    lng: 47.5079,
    websiteUrl: 'https://cmglobal.org',
    translations: {
      vi: { name: 'Tỉnh Dòng Madagascar (COVIAM)', ministryFields: 'Làng Akamasoa xây nhà và trường học cho hàng chục ngàn gia đình nghèo, y tế và mục vụ nông thôn.' },
      en: { name: 'Province of Madagascar (COVIAM)', ministryFields: 'Akamasoa housing & education communities, rural healthcare, and evangelization.' },
    },
  },
  {
    id: 'prov-ethiopia',
    conferenceCode: 'COVIAM',
    branchCode: 'CM',
    provinceType: 'PROVINCE',
    countries: ['ET'],
    headquartersCity: 'Addis Ababa, Ethiopia',
    address: 'Addis Ababa & Jimma, Ethiopia',
    lat: 9.032,
    lng: 38.7469,
    websiteUrl: 'https://cmglobal.org',
    translations: {
      vi: { name: 'Tỉnh Dòng Ethiopia (Thánh Justin de Jacobis)', ministryFields: 'Tiếp nối di sản hội nhập phụng vụ Ge’ez, nước sạch nông thôn và giáo dục.' },
      en: { name: 'Province of Ethiopia (St. Justin de Jacobis)', ministryFields: 'Ge’ez liturgical heritage, clean water projects, and education.' },
    },
  },
  {
    id: 'prov-colombia',
    conferenceCode: 'CLAPVI',
    branchCode: 'CM',
    provinceType: 'PROVINCE',
    countries: ['CO'],
    headquartersCity: 'Bogotá, Colombia',
    address: 'Bogotá, Colombia',
    lat: 4.711,
    lng: -74.0721,
    websiteUrl: 'https://corazondepaul.org',
    translations: {
      vi: { name: 'Tỉnh Dòng Colombia (CLAPVI)', ministryFields: 'Truyền giáo vùng Amazon, đại học, mục vụ giáo xứ và kiến tạo hòa bình.' },
      en: { name: 'Province of Colombia (CLAPVI)', ministryFields: 'Amazonian missions, parish evangelization, education, and peacebuilding.' },
    },
  },
  {
    id: 'prov-brazil-rio',
    conferenceCode: 'CLAPVI',
    branchCode: 'CM',
    provinceType: 'PROVINCE',
    countries: ['BR'],
    headquartersCity: 'Rio de Janeiro, Brazil',
    address: 'Rio de Janeiro & Caraça, Brazil',
    lat: -22.9068,
    lng: -43.1729,
    websiteUrl: 'https://pbcm.org.br',
    translations: {
      vi: { name: 'Tỉnh Dòng Brazil (PBCM)', ministryFields: 'Bảo tồn khu di sản Caraça, giáo dục đại học và đồng hành với mạng lưới SSVP đông đảo nhất thế giới.' },
      en: { name: 'Province of Brazil (PBCM)', ministryFields: 'Caraça sanctuary, education, and accompaniment of Brazil’s vast SSVP network.' },
    },
  },
  {
    id: 'prov-usa-western',
    conferenceCode: 'NCV',
    branchCode: 'CM',
    provinceType: 'PROVINCE',
    countries: ['US'],
    headquartersCity: 'St. Louis & Chicago, USA',
    address: 'St. Louis, Missouri · DePaul University, Chicago',
    lat: 38.627,
    lng: -90.1994,
    websiteUrl: 'https://vincentian.org',
    translations: {
      vi: { name: 'Tỉnh Dòng Miền Tây & Miền Đông Hoa Kỳ (NCV)', ministryFields: 'Các Đại học Vinh Sơn (DePaul, St. John’s, Niagara), Hiệp hội Ảnh Phép Lạ và mục vụ di dân.' },
      en: { name: 'Western & Eastern US Provinces (NCV)', ministryFields: 'DePaul, St. John’s & Niagara Universities, Central Association of the Miraculous Medal, migrant outreach.' },
    },
  },
  {
    id: 'prov-solomon-mission',
    conferenceCode: 'ASPAC',
    branchCode: 'CM',
    provinceType: 'MISSION',
    countries: ['SB', 'PG'],
    headquartersCity: 'Honiara & Papua New Guinea',
    address: 'Papua New Guinea & Solomon Islands Mission',
    lat: -9.4456,
    lng: 159.9729,
    websiteUrl: 'https://cmglobal.org',
    translations: {
      vi: { name: 'Miền Truyền Giáo Quốc Tế Papua New Guinea & Quần đảo Solomon', ministryFields: 'Miền truyền giáo liên tỉnh dòng đào tạo giáo sĩ bản địa và phục vụ cộng đoàn hải đảo.' },
      en: { name: 'International Mission of PNG & Solomon Islands', ministryFields: 'Inter-provincial international mission serving island dioceses and local seminaries.' },
    },
  },
];

export const INITIAL_PRAYERS: VincentianPrayerItem[] = [
  ...VINCENTIAN_BOOKLET_PRAYERS,
  {
    id: 'prayer-vocation-daily',
    slug: 'daily-vincentian-offering',
    category: 'DAILY_PRAYER',
    branchCode: 'CM',
    translations: {
      vi: {
        title: 'Kinh Dâng Ngày Của Gia Đình Vinh Sơn',
        rubricInstruction: 'Đọc vào đầu ngày mới trước khi bước vào sứ vụ phục vụ người nghèo.',
        blocks: [
          { type: 'paragraph', text: 'Lạy Chúa Giêsu Kitô, Đấng Rao Giảng Tin Mừng cho Người Nghèo, con xin dâng lên Chúa trọn ngày hôm nay: mọi tư tưởng, lời nói, công việc và cả những khó khăn thử thách.' },
          { type: 'paragraph', text: 'Xin ban cho con tinh thần đơn sơ, khiêm nhường, hiền hậu, hãm mình và lòng nhiệt thành cứu các linh hồn của Cha Thánh Vinh Sơn và Mẹ Thánh Louise, để con biết nhận ra dung nhan Chúa nơi mọi anh chị em nghèo khổ con gặp gỡ hôm nay. Amen.' },
        ],
      },
      en: {
        title: 'Daily Offering of the Vincentian Family',
        rubricInstruction: 'Prayed at the start of the day before entering service of the poor.',
        blocks: [
          { type: 'paragraph', text: 'Lord Jesus Christ, Evangelizer of the Poor, I offer you this entire day: all my thoughts, words, labors, and trials.' },
          { type: 'paragraph', text: 'Grant me the spirit of simplicity, humility, meekness, mortification, and zeal for souls of St. Vincent and St. Louise, that I may recognize and serve your face in every poor sister and brother I encounter today. Amen.' },
        ],
      },
    },
  },
  {
    id: 'prayer-miraculous-medal-novena',
    slug: 'miraculous-medal-novena',
    category: 'MIRACULOUS_MEDAL_NOVENA',
    branchCode: 'VINCENTIAN_FAMILY',
    translations: {
      vi: {
        title: 'Tuần Cửu Nhật Kính Đức Mẹ Ban Ơn (Ảnh Phép Lạ)',
        rubricInstruction: 'Cử hành đặc biệt vào thứ Hai hằng tuần hoặc 9 ngày chuẩn bị Lễ 27/11.',
        blocks: [
          { type: 'response', leader: 'X. Lạy Mẹ Maria vô nhiễm nguyên tội.', people: 'Đ. Xin cầu cho chúng con hằng chạy đến kêu xin Mẹ.' },
          { type: 'paragraph', text: 'Lạy Chúa Giêsu Kitô, Chúa đã muốn cho Đức Trinh Nữ Maria, Mẹ Chúa, được tôn vinh qua vô số phép lạ với Ảnh Vô Nhiễm; xin cho những ai thành kính khẩn cầu ơn Mẹ trên trần gian này được vui hưởng vinh quang cùng Mẹ muôn đời trên trời.' },
          { type: 'paragraph', text: 'Lạy Mẹ Maria Vô Nhiễm, Mẹ Chúa Giêsu và Mẹ chúng con, với lòng tin cậy sâu xa vào lời chuyển cầu quyền năng của Mẹ qua Ảnh Phép Lạ, chúng con dâng lên Mẹ mọi nỗi lo âu, bệnh tật và lời cầu xin cho người nghèo khắp hoàn cầu.' },
          { type: 'rubric', text: 'Thinh lặng dâng ý nguyện riêng, sau đó đọc 3 lần lời nguyện tắt:' },
          { type: 'antiphon', label: 'Lời Nguyện Tắt', text: 'Lạy Mẹ Maria vô nhiễm nguyên tội, xin cầu cho chúng con hằng chạy đến kêu xin Mẹ. (3 lần)' },
        ],
      },
      en: {
        title: 'Novena to Our Lady of the Miraculous Medal',
        rubricInstruction: 'Prayed every Monday or during the nine days preparing for November 27.',
        blocks: [
          { type: 'response', leader: 'V. O Mary, conceived without sin.', people: 'R. Pray for us who have recourse to thee.' },
          { type: 'paragraph', text: 'O Lord Jesus Christ, who have vouchsafed to glorify by numberless miracles the Blessed Virgin Mary, Immaculate from the first moment of her conception, grant that all who devoutly implore her protection on earth may eternally enjoy your presence in heaven.' },
          { type: 'paragraph', text: 'O Immaculate Virgin Mary, Mother of our Lord Jesus and our Mother, penetrated with the most lively confidence in your all-powerful intercession manifested through the Miraculous Medal, we lovingly implore you to obtain for us and for the poor the graces we ask.' },
          { type: 'antiphon', label: 'Invocation', text: 'O Mary, conceived without sin, pray for us who have recourse to thee. (3 times)' },
        ],
      },
    },
  },
  {
    id: 'prayer-litany-vincentian',
    slug: 'litany-vincentian-saints',
    category: 'LITANY',
    branchCode: 'VINCENTIAN_FAMILY',
    translations: {
      vi: {
        title: 'Kinh Cầu Các Thánh & Chân Phước Gia Đình Vinh Sơn',
        rubricInstruction: 'Đọc luân phiên giữa Chủ sự và Cộng đoàn trong các dịp tĩnh tâm hoặc lễ bổn mạng.',
        blocks: [
          { type: 'response', leader: 'Đức Mẹ Ban Ơn (Ảnh Phép Lạ),', people: 'Cầu cho chúng con.' },
          { type: 'response', leader: 'Thánh Vinh Sơn Phaolô, Cha của người nghèo,', people: 'Cầu cho chúng con.' },
          { type: 'response', leader: 'Thánh nữ Louise de Marillac, Mẹ của các Nữ Tử Bác Ái,', people: 'Cầu cho chúng con.' },
          { type: 'response', leader: 'Thánh Elizabeth Ann Seton & Thánh Catherine Labouré,', people: 'Cầu cho chúng con.' },
          { type: 'response', leader: 'Thánh Phanxicô Régis Clet & Thánh Gioan Gabriel Perboyre,', people: 'Cầu cho chúng con.' },
          { type: 'response', leader: 'Thánh Justin de Jacobis & Thánh Pier Giorgio Frassati,', people: 'Cầu cho chúng con.' },
          { type: 'response', leader: 'Chân phước Frédéric Ozanam & Chân phước Rosalie Rendu,', people: 'Cầu cho chúng con.' },
          { type: 'response', leader: 'Chân phước Marc Antonio Durando & Chân phước Ján Havlík,', people: 'Cầu cho chúng con.' },
          { type: 'response', leader: 'Các Thánh và Chân phước Tử đạo Gia đình Vinh Sơn,', people: 'Cầu cho chúng con.' },
        ],
      },
      en: {
        title: 'Litany of the Saints & Blesseds of the Vincentian Family',
        rubricInstruction: 'Alternated between Leader and Community during retreats and feast days.',
        blocks: [
          { type: 'response', leader: 'Our Lady of the Miraculous Medal,', people: 'Pray for us.' },
          { type: 'response', leader: 'Saint Vincent de Paul, Father of the Poor,', people: 'Pray for us.' },
          { type: 'response', leader: 'Saint Louise de Marillac, Mother of the Daughters of Charity,', people: 'Pray for us.' },
          { type: 'response', leader: 'Saint Elizabeth Ann Seton & Saint Catherine Labouré,', people: 'Pray for us.' },
          { type: 'response', leader: 'Saint Francis Régis Clet & Saint John Gabriel Perboyre,', people: 'Pray for us.' },
          { type: 'response', leader: 'Saint Justin de Jacobis & Saint Pier Giorgio Frassati,', people: 'Pray for us.' },
          { type: 'response', leader: 'Blessed Frédéric Ozanam & Blessed Rosalie Rendu,', people: 'Pray for us.' },
          { type: 'response', leader: 'Blessed Marco Antonio Durando & Blessed Ján Havlík,', people: 'Pray for us.' },
          { type: 'response', leader: 'All Holy Martyrs and Blesseds of the Vincentian Family,', people: 'Pray for us.' },
        ],
      },
    },
  },
  {
    id: 'prayer-community-examen',
    slug: 'vincentian-community-rite',
    category: 'COMMUNITY_RITE',
    branchCode: 'VINCENTIAN_FAMILY',
    translations: {
      vi: {
        title: 'Nghi Thức Sinh Hoạt Cộng Đoàn & Xét Mình Vinh Sơn',
        rubricInstruction: 'Dùng trong các buổi họp Hội đồng SSVP, tĩnh tâm tháng hoặc sinh hoạt cộng đoàn.',
        blocks: [
          { type: 'rubric', text: '1. Lời Mở Đầu & Lắng nghe Lời Chúa (5 phút).' },
          { type: 'response', leader: 'Chủ sự: Lạy Chúa Thánh Thần, xin ngự đến canh tân tâm hồn chúng con.', people: 'Cộng đoàn: Và đổi mới bộ mặt trái đất.' },
          { type: 'rubric', text: '2. Năm điểm Xét mình hằng ngày theo truyền thống Thánh Vinh Sơn:' },
          { type: 'paragraph', text: '• Tạ ơn Thiên Chúa vì muôn ân huệ nhận lãnh trong ngày.\n• Xin ánh sáng Thánh Thần soi chiếu lương tâm.\n• Nhìn lại thái độ phục vụ người nghèo: tôi đã sống đơn sơ, khiêm nhường và dịu dàng chưa?\n• Xin lỗi Chúa và tha nhân vì những thiếu sót.\n• Dốc lòng canh tân cho ngày mai bằng một hành động bác ái cụ thể.' },
        ],
      },
      en: {
        title: 'Vincentian Community Gathering & Daily Examen',
        rubricInstruction: 'For SSVP Conferences, monthly recollections, and community gatherings.',
        blocks: [
          { type: 'rubric', text: '1. Opening Invocation & Short Scripture Reading.' },
          { type: 'response', leader: 'Leader: Come, Holy Spirit, fill the hearts of your faithful.', people: 'All: And kindle in them the fire of your love.' },
          { type: 'rubric', text: '2. Five Steps of the Vincentian Examen:' },
          { type: 'paragraph', text: '• Give thanks to God for today’s graces.\n• Ask the Holy Spirit for light.\n• Review our encounters with the poor in simplicity, humility, and meekness.\n• Ask forgiveness for any lack of love.\n• Resolve upon one concrete act of charity for tomorrow.' },
        ],
      },
    },
  },
];
