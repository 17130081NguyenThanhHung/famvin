import type {
  CelebrationRecord,
  LiturgicalColor,
  RankRuleRecord,
} from '../types/liturgy';

/**
 * Complete canonical Liturgical Rank precedence table (GNLYC #59 — Bảng Thứ Tự Ưu Tiên Các Ngày Phụng Vụ).
 * Lower `precedenceWeight` = higher precedence.
 */
export const CANONICAL_RANKS: Record<string, RankRuleRecord> = {
  TRIDUUM: {
    code: 'TRIDUUM',
    precedenceWeight: 1,
    hasFirstVespers: false,
    hasSecondReading: true,
    hasGloria: true,
    hasCredo: false,
    labels: {
      vi: 'Tam Nhật Vượt Qua',
      en: 'Paschal Triduum',
      fr: 'Triduum Pascal',
      es: 'Triduo Pascual',
      it: 'Triduo Pasquale',
    },
  },
  SOLEMNITY_LORD: {
    code: 'SOLEMNITY_LORD',
    precedenceWeight: 2,
    hasFirstVespers: true,
    hasSecondReading: true,
    hasGloria: true,
    hasCredo: true,
    labels: {
      vi: 'Lễ Trọng của Chúa',
      en: 'Solemnity of the Lord',
      fr: 'Solennité du Seigneur',
      es: 'Solemnidad del Señor',
      it: 'Solennità del Signore',
    },
  },
  ASH_WEDNESDAY: {
    code: 'ASH_WEDNESDAY',
    precedenceWeight: 2,
    hasFirstVespers: false,
    hasSecondReading: false,
    hasGloria: false,
    hasCredo: false,
    labels: {
      vi: 'Thứ Tư Lễ Tro (Ngày Đặc Ưu)',
      en: 'Ash Wednesday',
      fr: 'Mercredi des Cendres',
      es: 'Miércoles de Ceniza',
      it: 'Mercoledì delle Ceneri',
    },
  },
  PRIVILEGED_WEEKDAY_HOLY_WEEK: {
    code: 'PRIVILEGED_WEEKDAY_HOLY_WEEK',
    precedenceWeight: 2,
    hasFirstVespers: false,
    hasSecondReading: false,
    hasGloria: false,
    hasCredo: false,
    labels: {
      vi: 'Ngày Tuần Thánh',
      en: 'Weekday of Holy Week',
      fr: 'Férie de la Semaine Sainte',
      es: 'Feria de Semana Santa',
      it: 'Feria della Settimana Santa',
    },
  },
  EASTER_OCTAVE: {
    code: 'EASTER_OCTAVE',
    precedenceWeight: 2,
    hasFirstVespers: false,
    hasSecondReading: false,
    hasGloria: true,
    hasCredo: false,
    labels: {
      vi: 'Tuần Bát Nhật Phục Sinh',
      en: 'Octave of Easter',
      fr: 'Octave de Pâques',
      es: 'Octava de Pascua',
      it: 'Ottava di Pasqua',
    },
  },
  SUNDAY_ADVENT_LENT_EASTER: {
    code: 'SUNDAY_ADVENT_LENT_EASTER',
    precedenceWeight: 3,
    hasFirstVespers: true,
    hasSecondReading: true,
    hasGloria: false,
    hasCredo: true,
    labels: {
      vi: 'Chúa Nhật (Mùa Vọng / Chay / Phục Sinh)',
      en: 'Privileged Sunday',
      fr: 'Dimanche Privilégié',
      es: 'Domingo Privilegiado',
      it: 'Domenica Privilegiata',
    },
  },
  ALL_SOULS: {
    code: 'ALL_SOULS',
    precedenceWeight: 3,
    hasFirstVespers: false,
    hasSecondReading: false,
    hasGloria: false,
    hasCredo: false,
    labels: {
      vi: 'Lễ Cầu Hồn (Hàng ưu tiên đặc biệt)',
      en: 'Commemoration of All the Faithful Departed',
      fr: 'Commémoration de tous les fidèles défunts',
      es: 'Conmemoración de Todos los Fieles Difuntos',
      it: 'Commemorazione di tutti i fedeli defunti',
    },
  },
  SOLEMNITY_GENERAL: {
    code: 'SOLEMNITY_GENERAL',
    precedenceWeight: 4,
    hasFirstVespers: true,
    hasSecondReading: true,
    hasGloria: true,
    hasCredo: true,
    labels: {
      vi: 'Lễ Trọng',
      en: 'Solemnity',
      fr: 'Solennité',
      es: 'Solemnidad',
      it: 'Solennità',
    },
  },
  SOLEMNITY_PROPER: {
    code: 'SOLEMNITY_PROPER',
    precedenceWeight: 5,
    hasFirstVespers: true,
    hasSecondReading: true,
    hasGloria: true,
    hasCredo: true,
    labels: {
      vi: 'Đại Lễ / Lễ Trọng Riêng Hội Dòng',
      en: 'Proper Solemnity',
      fr: 'Solennité Propre',
      es: 'Solemnidad Propia',
      it: 'Solennità Propria',
    },
  },
  FEAST_LORD: {
    code: 'FEAST_LORD',
    precedenceWeight: 6,
    hasFirstVespers: false,
    hasSecondReading: false,
    hasGloria: true,
    hasCredo: false,
    labels: {
      vi: 'Lễ Kính của Chúa',
      en: 'Feast of the Lord',
      fr: 'Fête du Seigneur',
      es: 'Fiesta del Señor',
      it: 'Festa del Signore',
    },
  },
  SUNDAY_ORDINARY: {
    code: 'SUNDAY_ORDINARY',
    precedenceWeight: 7,
    hasFirstVespers: true,
    hasSecondReading: true,
    hasGloria: true,
    hasCredo: true,
    labels: {
      vi: 'Chúa Nhật Thường Niên',
      en: 'Sunday in Ordinary Time',
      fr: 'Dimanche Ordinaire',
      es: 'Domingo del Tiempo Ordinario',
      it: 'Domenica del Tempo Ordinario',
    },
  },
  FEAST: {
    code: 'FEAST',
    precedenceWeight: 8,
    hasFirstVespers: false,
    hasSecondReading: false,
    hasGloria: true,
    hasCredo: false,
    labels: {
      vi: 'Lễ Kính',
      en: 'Feast',
      fr: 'Fête',
      es: 'Fiesta',
      it: 'Festa',
    },
  },
  PRIVILEGED_WEEKDAY: {
    code: 'PRIVILEGED_WEEKDAY',
    precedenceWeight: 9,
    hasFirstVespers: false,
    hasSecondReading: false,
    hasGloria: false,
    hasCredo: false,
    labels: {
      vi: 'Ngày Thường Đặc Ưu',
      en: 'Privileged Weekday',
      fr: 'Férie Privilégiée',
      es: 'Feria Privilegiada',
      it: 'Feria Privilegiata',
    },
  },
  MEMORIAL_OBLIGATORY: {
    code: 'MEMORIAL_OBLIGATORY',
    precedenceWeight: 10,
    hasFirstVespers: false,
    hasSecondReading: false,
    hasGloria: false,
    hasCredo: false,
    labels: {
      vi: 'Lễ Nhớ Bắt Buộc',
      en: 'Obligatory Memorial',
      fr: 'Mémoire Obligatoire',
      es: 'Memoria Obligatoria',
      it: 'Memoria Obbligatoria',
    },
  },
  MEMORIAL_OPTIONAL: {
    code: 'MEMORIAL_OPTIONAL',
    precedenceWeight: 11,
    hasFirstVespers: false,
    hasSecondReading: false,
    hasGloria: false,
    hasCredo: false,
    labels: {
      vi: 'Lễ Nhớ Tự Do',
      en: 'Optional Memorial',
      fr: 'Mémoire Facultative',
      es: 'Memoria Libre',
      it: 'Memoria Facoltativa',
    },
  },
  MEMORIAL_COMMEMORATION: {
    code: 'MEMORIAL_COMMEMORATION',
    precedenceWeight: 12,
    hasFirstVespers: false,
    hasSecondReading: false,
    hasGloria: false,
    hasCredo: false,
    labels: {
      vi: 'Lễ Nhớ Tự Do · Kính Nhớ (Mùa Đặc Ưu)',
      en: 'Optional Memorial · Commemoration (Privileged Season)',
      fr: 'Mémoire Facultative · Commémoration',
      es: 'Memoria Libre · Conmemoración',
      it: 'Memoria Facoltativa · Commemorazione',
    },
  },
  WEEKDAY: {
    code: 'WEEKDAY',
    precedenceWeight: 13,
    hasFirstVespers: false,
    hasSecondReading: false,
    hasGloria: false,
    hasCredo: false,
    labels: {
      vi: 'Ngày Thường',
      en: 'Weekday',
      fr: 'Férie',
      es: 'Feria',
      it: 'Feria',
    },
  },
};

type CompactFixedSeed = [
  month: number,
  day: number,
  slug: string,
  rank: string,
  color: LiturgicalColor,
  viTitle: string,
  enTitle: string,
  viSub?: string,
  enSub?: string,
  isVietnamProper?: boolean,
  transferRule?: CelebrationRecord['transferRule'],
];

/**
 * Complete General Roman Calendar (Calendarium Romanum Generale) + Proper Calendar of Vietnam (HĐGMVN).
 * Covers all 12 months (Solemnities, Feasts, Obligatory Memorials, Optional Memorials).
 */
const FIXED_SANCTORALE_SEED: CompactFixedSeed[] = [
  // ================= JANUARY =================
  [1, 1, 'mary-mother-of-god', 'SOLEMNITY_GENERAL', 'WHITE', 'Thánh Maria, Đức Mẹ Chúa Trời', 'Solemnity of Mary, the Holy Mother of God', 'Ngày Bát Nhật Giáng Sinh · Ngày Thế Giới Hòa Bình', 'Octave Day of the Nativity · World Day of Peace', false, 'NONE'],
  [1, 2, 'sts-basil-gregory', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Basiliô Cả và Thánh Grêgôriô Nazianzênô, Giám mục, Tiến sĩ Hội Thánh', 'Saints Basil the Great and Gregory Nazianzen, Bishops and Doctors of the Church'],
  [1, 3, 'most-holy-name-of-jesus', 'MEMORIAL_OPTIONAL', 'WHITE', 'Danh Thánh Chúa Giêsu', 'The Most Holy Name of Jesus'],
  [1, 7, 'st-raymond-of-penyafort', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Raymunđô Pêñafort, Linh mục', 'Saint Raymond of Penyafort, Priest'],
  [1, 13, 'st-hilary', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Hilariô, Giám mục, Tiến sĩ Hội Thánh', 'Saint Hilary, Bishop and Doctor of the Church'],
  [1, 17, 'st-anthony-abbot', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Antôn, Viện phụ', 'Saint Anthony, Abbot'],
  [1, 20, 'st-fabian', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Phabianô, Giáo hoàng, Tử đạo', 'Saint Fabian, Pope and Martyr'],
  [1, 20, 'st-sebastian', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Sêbastianô, Tử đạo', 'Saint Sebastian, Martyr'],
  [1, 21, 'st-agnes', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Anê, Trinh nữ, Tử đạo', 'Saint Agnes, Virgin and Martyr'],
  [1, 22, 'st-vincent-deacon', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Vinh Sơn, Phó tế, Tử đạo', 'Saint Vincent, Deacon and Martyr'],
  [1, 24, 'st-francis-de-sales', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Phanxicô đờ Xan (Sales), Giám mục, Tiến sĩ Hội Thánh', 'Saint Francis de Sales, Bishop and Doctor of the Church'],
  [1, 25, 'conversion-of-st-paul', 'FEAST', 'WHITE', 'Thánh Phaolô Tông Đồ Trở Lại', 'The Conversion of Saint Paul the Apostle', 'Kết thúc Tuần Cầu Nguyện cho sự Hiệp Nhất các Kitô hữu', 'End of the Week of Prayer for Christian Unity'],
  [1, 26, 'sts-timothy-and-titus', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Timôthê và Thánh Titô, Giám mục', 'Saints Timothy and Titus, Bishops'],
  [1, 27, 'st-angela-merici', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Angiêla Mêrisi, Trinh nữ', 'Saint Angela Merici, Virgin'],
  [1, 28, 'st-thomas-aquinas', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Tôma Aquinô, Linh mục, Tiến sĩ Hội Thánh', 'Saint Thomas Aquinas, Priest and Doctor of the Church'],
  [1, 31, 'st-john-bosco', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Gioan Boscô, Linh mục', 'Saint John Bosco, Priest'],

  // ================= FEBRUARY =================
  [2, 2, 'presentation-of-the-lord', 'FEAST_LORD', 'WHITE', 'Lễ Dâng Chúa Giêsu Trong Đền Thánh', 'The Presentation of the Lord', 'Ngày Thế Giới Đời Sống Thánh Hiến', 'World Day for Consecrated Life'],
  [2, 3, 'st-blaise', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Blaxiô, Giám mục, Tử đạo', 'Saint Blaise, Bishop and Martyr'],
  [2, 3, 'st-ansgar', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Angariô, Giám mục', 'Saint Ansgar, Bishop'],
  [2, 5, 'st-agatha', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Agata, Trinh nữ, Tử đạo', 'Saint Agatha, Virgin and Martyr'],
  [2, 6, 'st-paul-miki-companions', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Phaolô Miki và các bạn, Tử đạo', 'Saint Paul Miki and Companions, Martyrs'],
  [2, 8, 'st-jerome-emiliani', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Giêrônimô Êmiliani', 'Saint Jerome Emiliani'],
  [2, 8, 'st-josephine-bakhita', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Giusephina Bakhita, Trinh nữ', 'Saint Josephine Bakhita, Virgin'],
  [2, 10, 'st-scholastica', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Côlastica, Trinh nữ', 'Saint Scholastica, Virgin'],
  [2, 11, 'our-lady-of-lourdes', 'MEMORIAL_OPTIONAL', 'WHITE', 'Đức Mẹ Lộ Đức', 'Our Lady of Lourdes', 'Ngày Quốc Tế Bệnh Nhân', 'World Day of the Sick'],
  [2, 14, 'sts-cyril-and-methodius', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Cyrillô, Đan sĩ và Thánh Mêtôđiô, Giám mục', 'Saints Cyril, Monk, and Methodius, Bishop'],
  [2, 17, 'seven-holy-founders-servites', 'MEMORIAL_OPTIONAL', 'WHITE', 'Bảy Thánh Lập Dòng Tôi Tớ Đức Mẹ', 'The Seven Holy Founders of the Servite Order'],
  [2, 21, 'st-peter-damian', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Phêrô Đamianô, Giám mục, Tiến sĩ Hội Thánh', 'Saint Peter Damian, Bishop and Doctor of the Church'],
  [2, 22, 'chair-of-st-peter', 'FEAST', 'WHITE', 'Lập Tông Tòa Thánh Phêrô Tông Đồ', 'The Chair of Saint Peter the Apostle'],
  [2, 23, 'st-polycarp', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Pôlicarpô, Giám mục, Tử đạo', 'Saint Polycarp, Bishop and Martyr'],
  [2, 27, 'st-gregory-of-narek', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Grêgôriô Narek, Viện phụ, Tiến sĩ Hội Thánh', 'Saint Gregory of Narek, Abbot and Doctor of the Church'],

  // ================= MARCH =================
  [3, 4, 'st-casimir', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Caximia', 'Saint Casimir'],
  [3, 7, 'sts-perpetua-and-felicity', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Pêpêtua và Thánh Phêlixita, Tử đạo', 'Saints Perpetua and Felicity, Martyrs'],
  [3, 8, 'st-john-of-god', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Gioan Thiên Chúa, Tu sĩ', 'Saint John of God, Religious'],
  [3, 9, 'st-frances-of-rome', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Phanxica Rôma, Nữ tu', 'Saint Frances of Rome, Religious'],
  [3, 17, 'st-patrick', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Patriciô, Giám mục', 'Saint Patrick, Bishop'],
  [3, 18, 'st-cyril-of-jerusalem', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Cyrillô Giêrusalem, Giám mục, Tiến sĩ Hội Thánh', 'Saint Cyril of Jerusalem, Bishop and Doctor of the Church'],
  [3, 19, 'st-joseph', 'SOLEMNITY_GENERAL', 'WHITE', 'Thánh Giuse, Bạn Trăm Năm Đức Trinh Nữ Maria', 'Saint Joseph, Spouse of the Blessed Virgin Mary', 'Bổn mạng Giáo Hội Hoàn Vũ và Giáo Hội Việt Nam', 'Patron of the Universal Church & Church in Vietnam', true, 'ST_JOSEPH'],
  [3, 23, 'st-turibius-of-mogrovejo', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Tôribiô Môngrôvêjô, Giám mục', 'Saint Turibius of Mogrovejo, Bishop'],
  [3, 25, 'annunciation', 'SOLEMNITY_LORD', 'WHITE', 'Lễ Truyền Tin', 'The Annunciation of the Lord', 'Ngôi Lời đã làm người và ở giữa chúng ta', 'The Word became flesh and dwelt among us', false, 'ANNUNCIATION'],

  // ================= APRIL =================
  [4, 2, 'st-francis-of-paola', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Phanxicô Paola, Ẩn tu', 'Saint Francis of Paola, Hermit'],
  [4, 4, 'st-isidore', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Isiđôrô, Giám mục, Tiến sĩ Hội Thánh', 'Saint Isidore, Bishop and Doctor of the Church'],
  [4, 5, 'st-vincent-ferrer', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Vinh Sơn Phêriê, Linh mục', 'Saint Vincent Ferrer, Priest'],
  [4, 7, 'st-john-baptist-de-la-salle', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Gioan Baotixita Lasan, Linh mục', 'Saint John Baptist de la Salle, Priest'],
  [4, 11, 'st-stanislaus', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Stanislaô, Giám mục, Tử đạo', 'Saint Stanislaus, Bishop and Martyr'],
  [4, 13, 'st-martin-i', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Máctinô I, Giáo hoàng, Tử đạo', 'Saint Martin I, Pope and Martyr'],
  [4, 21, 'st-anselm', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Anxelmô, Giám mục, Tiến sĩ Hội Thánh', 'Saint Anselm, Bishop and Doctor of the Church'],
  [4, 23, 'st-george', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Giôrgiô, Tử đạo', 'Saint George, Martyr'],
  [4, 23, 'st-adalbert', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Ađanbertô, Giám mục, Tử đạo', 'Saint Adalbert, Bishop and Martyr'],
  [4, 24, 'st-fidelis-of-sigmaringen', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Phêđêlê Sigmaringa, Linh mục, Tử đạo', 'Saint Fidelis of Sigmaringen, Priest and Martyr'],
  [4, 25, 'st-mark', 'FEAST', 'RED', 'Thánh Máccô, Tác Giả Sách Tin Mừng', 'Saint Mark, Evangelist'],
  [4, 28, 'st-peter-chanel', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Phêrô Chanel, Linh mục, Tử đạo', 'Saint Peter Chanel, Priest and Martyr'],
  [4, 28, 'st-louis-de-montfort', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Luy Maria Grignion de Montfort, Linh mục', 'Saint Louis Grignion de Montfort, Priest'],
  [4, 29, 'st-catherine-of-siena', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Catarina Siêna, Trinh nữ, Tiến sĩ Hội Thánh', 'Saint Catherine of Siena, Virgin and Doctor of the Church'],
  [4, 30, 'st-pius-v', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Piô V, Giáo hoàng', 'Saint Pius V, Pope'],

  // ================= MAY =================
  [5, 1, 'st-joseph-the-worker', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Giuse Thợ', 'Saint Joseph the Worker'],
  [5, 2, 'st-athanasius', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Atanaxiô, Giám mục, Tiến sĩ Hội Thánh', 'Saint Athanasius, Bishop and Doctor of the Church'],
  [5, 3, 'sts-philip-and-james', 'FEAST', 'RED', 'Thánh Philípphê và Thánh Giacôbê, Tông Đồ', 'Saints Philip and James, Apostles'],
  [5, 10, 'st-john-of-avila', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Gioan Ávila, Linh mục, Tiến sĩ Hội Thánh', 'Saint John of Ávila, Priest and Doctor of the Church'],
  [5, 12, 'sts-nereus-and-achilleus', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Nêrêô và Thánh Akilêô, Tử đạo', 'Saints Nereus and Achilleus, Martyrs'],
  [5, 12, 'st-pancras', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Pancrasiô, Tử đạo', 'Saint Pancras, Martyr'],
  [5, 13, 'our-lady-of-fatima', 'MEMORIAL_OPTIONAL', 'WHITE', 'Đức Mẹ Fatima', 'Our Lady of Fatima'],
  [5, 14, 'st-matthias', 'FEAST', 'RED', 'Thánh Mátthia, Tông Đồ', 'Saint Matthias, Apostle'],
  [5, 18, 'st-john-i', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Gioan I, Giáo hoàng, Tử đạo', 'Saint John I, Pope and Martyr'],
  [5, 20, 'st-bernardine-of-siena', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Bênađinô Siêna, Linh mục', 'Saint Bernardine of Siena, Priest'],
  [5, 21, 'st-christopher-magallanes-companions', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Kitôphôrô Magallanes, Linh mục, và các bạn, Tử đạo', 'Saint Christopher Magallanes, Priest, and Companions, Martyrs'],
  [5, 22, 'st-rita-of-cascia', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Rita Cascia, Nữ tu', 'Saint Rita of Cascia, Religious'],
  [5, 25, 'st-bede-the-venerable', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Bêđa Khả Kính, Linh mục, Tiến sĩ Hội Thánh', 'Saint Bede the Venerable, Priest and Doctor of the Church'],
  [5, 25, 'st-gregory-vii', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Grêgôriô VII, Giáo hoàng', 'Saint Gregory VII, Pope'],
  [5, 25, 'st-mary-magdalene-de-pazzi', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Maria Mađalêna Pazzi, Trinh nữ', 'Saint Mary Magdalene de’ Pazzi, Virgin'],
  [5, 26, 'st-philip-neri', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Philípphê Nêri, Linh mục', 'Saint Philip Neri, Priest'],
  [5, 27, 'st-augustine-of-canterbury', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Augustinô thành Cantơbơri, Giám mục', 'Saint Augustine of Canterbury, Bishop'],
  [5, 29, 'st-paul-vi', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Phaolô VI, Giáo hoàng', 'Saint Paul VI, Pope'],
  [5, 31, 'visitation-of-mary', 'FEAST', 'WHITE', 'Đức Trinh Nữ Maria Thăm Viếng Bà Êlisabét', 'The Visitation of the Blessed Virgin Mary'],

  // ================= JUNE =================
  [6, 1, 'st-justin-martyr', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Justinô, Tử đạo', 'Saint Justin, Martyr'],
  [6, 2, 'sts-marcellinus-and-peter', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Marcellinô và Thánh Phêrô, Tử đạo', 'Saints Marcellinus and Peter, Martyrs'],
  [6, 3, 'st-charles-lwanga-companions', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Carôlô Lwanga và các bạn, Tử đạo', 'Saint Charles Lwanga and Companions, Martyrs'],
  [6, 5, 'st-boniface', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Bônifaciô, Giám mục, Tử đạo', 'Saint Boniface, Bishop and Martyr'],
  [6, 6, 'st-norbert', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Nôbertô, Giám mục', 'Saint Norbert, Bishop'],
  [6, 9, 'st-ephrem', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Êphrem, Phó tế, Tiến sĩ Hội Thánh', 'Saint Ephrem, Deacon and Doctor of the Church'],
  [6, 11, 'st-barnabas', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Barnabê, Tông Đồ', 'Saint Barnabas, Apostle'],
  [6, 13, 'st-anthony-of-padua', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Antôn Pađua, Linh mục, Tiến sĩ Hội Thánh', 'Saint Anthony of Padua, Priest and Doctor of the Church'],
  [6, 19, 'st-romuald', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Rômualđô, Viện phụ', 'Saint Romuald, Abbot'],
  [6, 21, 'st-aloysius-gonzaga', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Luy Gonzaga, Tu sĩ', 'Saint Aloysius Gonzaga, Religious'],
  [6, 22, 'st-paulinus-of-nola', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Paolinô thành Nôla, Giám mục', 'Saint Paulinus of Nola, Bishop'],
  [6, 22, 'sts-john-fisher-thomas-more', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Gioan Fisher, Giám mục và Thánh Tôma More, Tử đạo', 'Saints John Fisher, Bishop, and Thomas More, Martyrs'],
  [6, 24, 'nativity-of-john-the-baptist', 'SOLEMNITY_GENERAL', 'WHITE', 'Sinh Nhật Thánh Gioan Tẩy Giả', 'The Nativity of Saint John the Baptist', undefined, undefined, false, 'SOLEMNITY_STANDARD'],
  [6, 27, 'st-cyril-of-alexandria', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Cyrillô Alexandria, Giám mục, Tiến sĩ Hội Thánh', 'Saint Cyril of Alexandria, Bishop and Doctor of the Church'],
  [6, 28, 'st-irenaeus', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Irênê, Giám mục, Tiến sĩ Hội Thánh, Tử đạo', 'Saint Irenaeus, Bishop, Martyr, and Doctor of the Church'],
  [6, 29, 'sts-peter-and-paul', 'SOLEMNITY_GENERAL', 'RED', 'Thánh Phêrô và Thánh Phaolô, Tông Đồ', 'Saints Peter and Paul, Apostles', undefined, undefined, false, 'SOLEMNITY_STANDARD'],
  [6, 30, 'first-martyrs-of-rome', 'MEMORIAL_OPTIONAL', 'RED', 'Các Thánh Tử Đạo Tiên Khởi Giáo Hội Rôma', 'The First Martyrs of the Holy Roman Church'],

  // ================= JULY =================
  [7, 3, 'st-thomas-apostle', 'FEAST', 'RED', 'Thánh Tôma, Tông Đồ', 'Saint Thomas, Apostle'],
  [7, 4, 'st-elizabeth-of-portugal', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh nữ Êlisabét nước Bồ Đào Nha', 'Saint Elizabeth of Portugal'],
  [7, 5, 'st-anthony-zaccaria', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Antôn Maria Dacaria, Linh mục', 'Saint Anthony Zaccaria, Priest'],
  [7, 6, 'st-maria-goretti', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Maria Gorétti, Trinh nữ, Tử đạo', 'Saint Maria Goretti, Virgin and Martyr'],
  [7, 9, 'st-augustine-zhao-rong-companions', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Augustinô Triệu Vinh, Linh mục, và các bạn, Tử đạo Trung Hoa', 'Saint Augustine Zhao Rong, Priest, and Companions, Martyrs'],
  [7, 11, 'st-benedict', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Biển Đức (Bênêđíctô), Viện phụ', 'Saint Benedict, Abbot'],
  [7, 13, 'st-henry', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Henricô', 'Saint Henry'],
  [7, 14, 'st-camillus-de-lellis', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Camilô Lellis, Linh mục', 'Saint Camillus de Lellis, Priest'],
  [7, 15, 'st-bonaventure', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Bônaventura, Giám mục, Tiến sĩ Hội Thánh', 'Saint Bonaventure, Bishop and Doctor of the Church'],
  [7, 16, 'our-lady-of-mount-carmel', 'MEMORIAL_OPTIONAL', 'WHITE', 'Đức Mẹ Núi Cát Minh (Carmêlô)', 'Our Lady of Mount Carmel'],
  [7, 20, 'st-apollinaris', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Apôlinarê, Giám mục, Tử đạo', 'Saint Apollinaris, Bishop and Martyr'],
  [7, 21, 'st-lawrence-of-brindisi', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Lôrenxô Brinđixi, Linh mục, Tiến sĩ Hội Thánh', 'Saint Lawrence of Brindisi, Priest and Doctor of the Church'],
  [7, 22, 'st-mary-magdalene', 'FEAST', 'WHITE', 'Thánh nữ Maria Mađalêna', 'Saint Mary Magdalene', 'Tông đồ của các Tông đồ', 'Apostle to the Apostles'],
  [7, 23, 'st-bridget', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh nữ Brigítta, Nữ tu', 'Saint Bridget, Religious'],
  [7, 24, 'st-sharbel-makhluf', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Sharbel Makhlūf, Linh mục', 'Saint Sharbel Makhlūf, Priest'],
  [7, 25, 'st-james-apostle', 'FEAST', 'RED', 'Thánh Giacôbê, Tông Đồ', 'Saint James, Apostle'],
  [7, 26, 'sts-joachim-and-anne', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Gioakim và Thánh Anna, Song Thân Đức Trinh Nữ Maria', 'Saints Joachim and Anne, Parents of the Blessed Virgin Mary'],
  [7, 29, 'sts-martha-mary-lazarus', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Mácta, Thánh Maria và Thánh Ladarô', 'Saints Martha, Mary and Lazarus'],
  [7, 30, 'st-peter-chrysologus', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Phêrô Kim Ngôn, Giám mục, Tiến sĩ Hội Thánh', 'Saint Peter Chrysologus, Bishop and Doctor of the Church'],
  [7, 31, 'st-ignatius-of-loyola', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Inhaxiô Loyola, Linh mục', 'Saint Ignatius of Loyola, Priest'],

  // ================= AUGUST =================
  [8, 1, 'st-alphonsus-liguori', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Anphong Maria Ligôri, Giám mục, Tiến sĩ Hội Thánh', 'Saint Alphonsus Liguori, Bishop and Doctor of the Church'],
  [8, 2, 'st-eusebius-of-vercelli', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Êuxêbiô thành Vercelli, Giám mục', 'Saint Eusebius of Vercelli, Bishop'],
  [8, 2, 'st-peter-julian-eymard', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Phêrô Giulianô Eymard, Linh mục', 'Saint Peter Julian Eymard, Priest'],
  [8, 4, 'st-john-vianney', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Gioan Maria Vianney, Linh mục', 'Saint John Vianney, Priest'],
  [8, 5, 'dedication-of-st-mary-major', 'MEMORIAL_OPTIONAL', 'WHITE', 'Cung Hiến Vương Cung Thánh Đường Đức Maria', 'The Dedication of the Basilica of Saint Mary Major'],
  [8, 6, 'transfiguration-of-the-lord', 'FEAST_LORD', 'WHITE', 'Chúa Hiển Dung', 'The Transfiguration of the Lord'],
  [8, 7, 'st-sixtus-ii-companions', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Xíttô II, Giáo hoàng, và các bạn, Tử đạo', 'Saint Sixtus II, Pope, and Companions, Martyrs'],
  [8, 7, 'st-cajetan', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Gaêtanô, Linh mục', 'Saint Cajetan, Priest'],
  [8, 8, 'st-dominic', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Đaminh, Linh mục', 'Saint Dominic, Priest'],
  [8, 9, 'st-teresa-benedicta-of-the-cross', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Têrêsa Bênêđícta Thánh Giá (Edith Stein), Trinh nữ, Tử đạo', 'Saint Teresa Benedicta of the Cross, Virgin and Martyr'],
  [8, 10, 'st-lawrence', 'FEAST', 'RED', 'Thánh Lôrenxô, Phó Tế, Tử Đạo', 'Saint Lawrence, Deacon and Martyr'],
  [8, 11, 'st-clare', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh nữ Clara, Trinh nữ', 'Saint Clare, Virgin'],
  [8, 12, 'st-jane-frances-de-chantal', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Gioanna Phanxica Chantal, Nữ tu', 'Saint Jane Frances de Chantal, Religious'],
  [8, 13, 'sts-pontian-and-hippolytus', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Ponxianô, Giáo hoàng, và Thánh Hipôlitô, Linh mục, Tử đạo', 'Saints Pontian, Pope, and Hippolytus, Priest, Martyrs'],
  [8, 14, 'st-maximilian-kolbe', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Maximianô Maria Kônbê, Linh mục, Tử đạo', 'Saint Maximilian Kolbe, Priest and Martyr'],
  [8, 15, 'assumption-of-mary', 'SOLEMNITY_GENERAL', 'WHITE', 'Đức Trinh Nữ Maria Hồn Xác Lên Trời', 'The Assumption of the Blessed Virgin Mary', undefined, undefined, false, 'SOLEMNITY_STANDARD'],
  [8, 16, 'st-stephen-of-hungary', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Têphanô nước Hunggari', 'Saint Stephen of Hungary'],
  [8, 19, 'st-john-eudes', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Gioan Eudes, Linh mục', 'Saint John Eudes, Priest'],
  [8, 20, 'st-bernard', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Bênađô, Viện phụ, Tiến sĩ Hội Thánh', 'Saint Bernard, Abbot and Doctor of the Church'],
  [8, 21, 'st-pius-x', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Piô X, Giáo hoàng', 'Saint Pius X, Pope'],
  [8, 22, 'queenship-of-mary', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Đức Trinh Nữ Maria Nữ Vương', 'The Queenship of the Blessed Virgin Mary'],
  [8, 23, 'st-rose-of-lima', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Rôxa thành Lima, Trinh nữ', 'Saint Rose of Lima, Virgin'],
  [8, 24, 'st-bartholomew', 'FEAST', 'RED', 'Thánh Batôlômêô, Tông Đồ', 'Saint Bartholomew, Apostle'],
  [8, 25, 'st-louis-ix', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Luy Vua', 'Saint Louis'],
  [8, 25, 'st-joseph-calasanz', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Giuse Calasanz, Linh mục', 'Saint Joseph Calasanz, Priest'],
  [8, 27, 'st-monica', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh nữ Mônica', 'Saint Monica'],
  [8, 28, 'st-augustine', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Augustinô, Giám mục, Tiến sĩ Hội Thánh', 'Saint Augustine, Bishop and Doctor of the Church'],
  [8, 29, 'passion-of-john-the-baptist', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Gioan Tẩy Giả Bị Trảm Quyết', 'The Passion of Saint John the Baptist'],

  // ================= SEPTEMBER =================
  [9, 3, 'st-gregory-the-great', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Grêgôriô Cả, Giáo hoàng, Tiến sĩ Hội Thánh', 'Saint Gregory the Great, Pope and Doctor of the Church'],
  [9, 5, 'st-teresa-of-calcutta', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Têrêsa Calcutta, Trinh nữ', 'Saint Teresa of Calcutta, Virgin'],
  [9, 8, 'nativity-of-mary', 'FEAST', 'WHITE', 'Sinh Nhật Đức Trinh Nữ Maria', 'The Nativity of the Blessed Virgin Mary'],
  [9, 9, 'st-peter-claver', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Phêrô Claver, Linh mục', 'Saint Peter Claver, Priest'],
  [9, 12, 'most-holy-name-of-mary', 'MEMORIAL_OPTIONAL', 'WHITE', 'Danh Thánh Đức Trinh Nữ Maria', 'The Most Holy Name of Mary'],
  [9, 13, 'st-john-chrysostom', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Gioan Kim Khẩu, Giám mục, Tiến sĩ Hội Thánh', 'Saint John Chrysostom, Bishop and Doctor of the Church'],
  [9, 14, 'exaltation-of-the-holy-cross', 'FEAST_LORD', 'RED', 'Suy Tôn Thánh Giá', 'The Exaltation of the Holy Cross'],
  [9, 15, 'our-lady-of-sorrows', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Đức Mẹ Sầu Bi', 'Our Lady of Sorrows'],
  [9, 16, 'sts-cornelius-and-cyprian', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Cornêliô, Giáo hoàng, và Thánh Cyprianô, Giám mục, Tử đạo', 'Saints Cornelius, Pope, and Cyprian, Bishop, Martyrs'],
  [9, 17, 'st-robert-bellarmine', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Rôbertô Bellarminô, Giám mục, Tiến sĩ Hội Thánh', 'Saint Robert Bellarmine, Bishop and Doctor of the Church'],
  [9, 17, 'st-hildegard-of-bingen', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Hildegard thành Bingen, Trinh nữ, Tiến sĩ Hội Thánh', 'Saint Hildegard of Bingen, Virgin and Doctor of the Church'],
  [9, 19, 'st-januarius', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Gianuariô, Giám mục, Tử đạo', 'Saint Januarius, Bishop and Martyr'],
  [9, 20, 'st-andrew-kim-taegon-companions', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Anrê Kim Têgon, Phaolô Chong Hasang và các bạn, Tử đạo Hàn Quốc', 'Saints Andrew Kim Tae-gŏn, Paul Chŏng Ha-sang, and Companions, Martyrs'],
  [9, 21, 'st-matthew', 'FEAST', 'RED', 'Thánh Mátthêu, Tông Đồ, Tác Giả Sách Tin Mừng', 'Saint Matthew, Apostle and Evangelist'],
  [9, 23, 'st-pius-of-pietrelcina', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Piô Năm Dấu (Pietrelcina), Linh mục', 'Saint Pius of Pietrelcina, Priest'],
  [9, 26, 'sts-cosmas-and-damian', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Cosma và Thánh Đamianô, Tử đạo', 'Saints Cosmas and Damian, Martyrs'],
  [9, 27, 'st-vincent-de-paul', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Vinh Sơn Phaolô, Linh mục', 'Saint Vincent de Paul, Priest', 'Đấng Sáng Lập Tu Hội Truyền Giáo & Nữ Tử Bác Ái', 'Founder of the Congregation of the Mission & Daughters of Charity'],
  [9, 28, 'st-wenceslaus', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Venceslaô, Tử đạo', 'Saint Wenceslaus, Martyr'],
  [9, 28, 'st-lawrence-ruiz-companions', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Lôrenxô Ruiz và các bạn, Tử đạo', 'Saint Lawrence Ruiz and Companions, Martyrs'],
  [9, 29, 'sts-michael-gabriel-raphael', 'FEAST', 'WHITE', 'Các Tổng Lãnh Thiên Thần Micae, Gabriel và Raphael', 'Saints Michael, Gabriel and Raphael, Archangels'],
  [9, 30, 'st-jerome', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Giêrônimô, Linh mục, Tiến sĩ Hội Thánh', 'Saint Jerome, Priest and Doctor of the Church'],

  // ================= OCTOBER =================
  [10, 1, 'st-therese-of-lisieux', 'FEAST', 'WHITE', 'Thánh Têrêsa Hài Đồng Giêsu, Trinh nữ, Tiến sĩ Hội Thánh', 'Saint Thérèse of the Child Jesus, Virgin and Doctor of the Church', 'Đồng Bổn Mạng các Xứ Truyền Giáo', 'Co-Patroness of the Missions', true],
  [10, 2, 'holy-guardian-angels', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Các Thiên Thần Hộ Thủ', 'The Holy Guardian Angels'],
  [10, 4, 'st-francis-of-assisi', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Phanxicô Assisi', 'Saint Francis of Assisi'],
  [10, 5, 'st-faustina-kowalska', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Faustina Kowalska, Trinh nữ', 'Saint Faustina Kowalska, Virgin'],
  [10, 6, 'st-bruno', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Brunô, Linh mục', 'Saint Bruno, Priest'],
  [10, 7, 'our-lady-of-the-rosary', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Đức Mẹ Mân Côi', 'Our Lady of the Rosary'],
  [10, 9, 'st-denis-companions', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Điônixiô, Giám mục, và các bạn, Tử đạo', 'Saint Denis, Bishop, and Companions, Martyrs'],
  [10, 9, 'st-john-leonardi', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Gioan Lêônađô, Linh mục', 'Saint John Leonardi, Priest'],
  [10, 11, 'st-john-xxiii', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Gioan XXIII, Giáo hoàng', 'Saint John XXIII, Pope'],
  [10, 14, 'st-callistus-i', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Callistô I, Giáo hoàng, Tử đạo', 'Saint Callistus I, Pope and Martyr'],
  [10, 15, 'st-teresa-of-avila', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Têrêsa Giêsu (Avila), Trinh nữ, Tiến sĩ Hội Thánh', 'Saint Teresa of Jesus, Virgin and Doctor of the Church'],
  [10, 16, 'st-hedwig', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Hêđviga, Nữ tu', 'Saint Hedwig, Religious'],
  [10, 16, 'st-margaret-mary-alacoque', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Magarita Maria Alacoque, Trinh nữ', 'Saint Margaret Mary Alacoque, Virgin'],
  [10, 17, 'st-ignatius-of-antioch', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Inhaxiô thành Antiôkia, Giám mục, Tử đạo', 'Saint Ignatius of Antioch, Bishop and Martyr'],
  [10, 18, 'st-luke', 'FEAST', 'RED', 'Thánh Luca, Tác Giả Sách Tin Mừng', 'Saint Luke, Evangelist'],
  [10, 19, 'sts-john-de-brebeuf-isaac-jogues', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Gioan Brébeuf, Isaac Jogues, Linh mục, và các bạn, Tử đạo', 'Saints John de Brébeuf and Isaac Jogues, Priests, and Companions, Martyrs'],
  [10, 19, 'st-paul-of-the-cross', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Phaolô Thánh Giá, Linh mục', 'Saint Paul of the Cross, Priest'],
  [10, 22, 'st-john-paul-ii', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Gioan Phaolô II, Giáo hoàng', 'Saint John Paul II, Pope'],
  [10, 23, 'st-john-of-capistrano', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Gioan Capistranô, Linh mục', 'Saint John of Capistrano, Priest'],
  [10, 24, 'st-anthony-mary-claret', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Antôn Maria Claret, Giám mục', 'Saint Anthony Mary Claret, Bishop'],
  [10, 28, 'sts-simon-and-jude', 'FEAST', 'RED', 'Thánh Simon và Thánh Giuđa, Tông Đồ', 'Saints Simon and Jude, Apostles'],

  // ================= NOVEMBER =================
  [11, 1, 'all-saints', 'SOLEMNITY_GENERAL', 'WHITE', 'Lễ Các Thánh Nam Nữ', 'All Saints', undefined, undefined, false, 'SOLEMNITY_STANDARD'],
  [11, 2, 'all-souls', 'ALL_SOULS', 'VIOLET', 'Lễ Cầu Cho Các Tín Hữu Đã Qua Đời', 'The Commemoration of All the Faithful Departed (All Souls’ Day)', 'Áo lễ Tím hoặc Đen', 'Violet or Black vestments', false, 'NONE'],
  [11, 3, 'st-martin-de-porres', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Máctinô Porres, Tu sĩ', 'Saint Martin de Porres, Religious'],
  [11, 4, 'st-charles-borromeo', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Carôlô Bôrômêô, Giám mục', 'Saint Charles Borromeo, Bishop'],
  [11, 9, 'dedication-of-lateran-basilica', 'FEAST_LORD', 'WHITE', 'Cung Hiến Vương Cung Thánh Đường Latêranô', 'The Dedication of the Lateran Basilica'],
  [11, 10, 'st-leo-the-great', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Lêô Cả, Giáo hoàng, Tiến sĩ Hội Thánh', 'Saint Leo the Great, Pope and Doctor of the Church'],
  [11, 11, 'st-martin-of-tours', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Máctinô thành Tours, Giám mục', 'Saint Martin of Tours, Bishop'],
  [11, 12, 'st-josaphat', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Giôsaphát, Giám mục, Tử đạo', 'Saint Josaphat, Bishop and Martyr'],
  [11, 15, 'st-albert-the-great', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Anbertô Cả, Giám mục, Tiến sĩ Hội Thánh', 'Saint Albert the Great, Bishop and Doctor of the Church'],
  [11, 16, 'st-margaret-of-scotland', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh nữ Magarita nước Scotland', 'Saint Margaret of Scotland'],
  [11, 16, 'st-gertrude', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Gêtruđê, Trinh nữ', 'Saint Gertrude, Virgin'],
  [11, 17, 'st-elizabeth-of-hungary', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh nữ Êlisabét nước Hunggari, Nữ tu', 'Saint Elizabeth of Hungary, Religious'],
  [11, 18, 'dedication-of-peter-and-paul-basilicas', 'MEMORIAL_OPTIONAL', 'WHITE', 'Cung Hiến Vương Cung Thánh Đường Thánh Phêrô và Thánh Phaolô', 'The Dedication of the Basilicas of Saints Peter and Paul, Apostles'],
  [11, 21, 'presentation-of-mary', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Đức Trinh Nữ Maria Dâng Mình Trong Đền Thờ', 'The Presentation of the Blessed Virgin Mary'],
  [11, 22, 'st-cecilia', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Xêxilia, Trinh nữ, Tử đạo', 'Saint Cecilia, Virgin and Martyr'],
  [11, 23, 'st-clement-i', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Clêmentê I, Giáo hoàng, Tử đạo', 'Saint Clement I, Pope and Martyr'],
  [11, 23, 'st-columban', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Côlumbanô, Viện phụ', 'Saint Columban, Abbot'],
  [11, 24, 'vietnamese-martyrs', 'SOLEMNITY_GENERAL', 'RED', 'Các Thánh Tử Đạo Việt Nam (Thánh Anrê Dũng Lạc và Các Bạn)', 'Saint Andrew Dũng-Lạc, Priest, and Companions, Martyrs of Vietnam', 'Lễ Trọng theo Lịch Riêng Giáo Hội Việt Nam (HĐGMVN)', 'Solemnity in the Proper Calendar of Vietnam', true, 'SOLEMNITY_STANDARD'],
  [11, 25, 'st-catherine-of-alexandria', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Catarina Alexandria, Trinh nữ, Tử đạo', 'Saint Catherine of Alexandria, Virgin and Martyr'],
  [11, 30, 'st-andrew', 'FEAST', 'RED', 'Thánh Anrê, Tông Đồ', 'Saint Andrew, Apostle'],

  // ================= DECEMBER =================
  [12, 3, 'st-francis-xavier', 'FEAST', 'WHITE', 'Thánh Phanxicô Xaviê, Linh mục', 'Saint Francis Xavier, Priest', 'Bổn Mạng các Xứ Truyền Giáo · Lễ Kính theo Lịch Riêng Giáo Hội Việt Nam', 'Patron of the Missions · Feast in the Proper Calendar of Vietnam', true],
  [12, 4, 'st-john-damascene', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Gioan Đamát (Damascênô), Linh mục, Tiến sĩ Hội Thánh', 'Saint John Damascene, Priest and Doctor of the Church'],
  [12, 6, 'st-nicholas', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Nicôla, Giám mục', 'Saint Nicholas, Bishop'],
  [12, 7, 'st-ambrose', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Ambrôsiô, Giám mục, Tiến sĩ Hội Thánh', 'Saint Ambrose, Bishop and Doctor of the Church'],
  [12, 8, 'immaculate-conception', 'SOLEMNITY_GENERAL', 'WHITE', 'Đức Trinh Nữ Maria Vô Nhiễm Nguyên Tội', 'The Immaculate Conception of the Blessed Virgin Mary', undefined, undefined, false, 'SOLEMNITY_STANDARD'],
  [12, 9, 'st-juan-diego', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Gioan Điêgô Cuauhtlatoatzin', 'Saint Juan Diego Cuauhtlatoatzin'],
  [12, 10, 'our-lady-of-loreto', 'MEMORIAL_OPTIONAL', 'WHITE', 'Đức Mẹ Lôrêtô', 'Our Lady of Loreto'],
  [12, 11, 'st-damasus-i', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Đamasô I, Giáo hoàng', 'Saint Damasus I, Pope'],
  [12, 12, 'our-lady-of-guadalupe', 'MEMORIAL_OPTIONAL', 'WHITE', 'Đức Mẹ Guađalupê', 'Our Lady of Guadalupe'],
  [12, 13, 'st-lucy', 'MEMORIAL_OBLIGATORY', 'RED', 'Thánh Luxia, Trinh nữ, Tử đạo', 'Saint Lucy, Virgin and Martyr'],
  [12, 14, 'st-john-of-the-cross', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Thánh Gioan Thánh Giá, Linh mục, Tiến sĩ Hội Thánh', 'Saint John of the Cross, Priest and Doctor of the Church'],
  [12, 21, 'st-peter-canisius', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Phêrô Canixiô, Linh mục, Tiến sĩ Hội Thánh', 'Saint Peter Canisius, Priest and Doctor of the Church'],
  [12, 23, 'st-john-of-kanty', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Gioan Kêty (Kanty), Linh mục', 'Saint John of Kanty, Priest'],
  [12, 25, 'nativity-of-the-lord', 'SOLEMNITY_LORD', 'WHITE', 'Lễ Chúa Giáng Sinh', 'The Nativity of the Lord (Christmas)', 'Ngôi Lời đã làm người và ở giữa chúng ta', 'The Word became flesh and dwelt among us', false, 'NONE'],
  [12, 26, 'st-stephen', 'FEAST', 'RED', 'Thánh Têphanô, Tử Đạo Tiên Khởi', 'Saint Stephen, the First Martyr'],
  [12, 27, 'st-john-apostle', 'FEAST', 'WHITE', 'Thánh Gioan, Tông Đồ, Tác Giả Sách Tin Mừng', 'Saint John, Apostle and Evangelist'],
  [12, 28, 'holy-innocents', 'FEAST', 'RED', 'Các Thánh Anh Hài, Tử Đạo', 'The Holy Innocents, Martyrs'],
  [12, 29, 'st-thomas-becket', 'MEMORIAL_OPTIONAL', 'RED', 'Thánh Tôma Becket, Giám mục, Tử đạo', 'Saint Thomas Becket, Bishop and Martyr'],
  [12, 31, 'st-sylvester-i', 'MEMORIAL_OPTIONAL', 'WHITE', 'Thánh Sylvestê I, Giáo hoàng', 'Saint Sylvester I, Pope'],
];

type CompactMoveableSeed = [
  formula: string,
  slug: string,
  rank: string,
  color: LiturgicalColor,
  viTitle: string,
  enTitle: string,
  viSub?: string,
  enSub?: string,
  isVietnamProper?: boolean,
];

const MOVEABLE_CELEBRATIONS_SEED: CompactMoveableSeed[] = [
  ['HOLY_FAMILY', 'holy-family', 'FEAST_LORD', 'WHITE', 'Lễ Thánh Gia Thất: Chúa Giêsu, Đức Maria và Thánh Giuse', 'The Holy Family of Jesus, Mary and Joseph'],
  ['EPIPHANY', 'epiphany-of-the-lord', 'SOLEMNITY_LORD', 'WHITE', 'Lễ Chúa Hiển Linh', 'The Epiphany of the Lord', 'Cử hành Chúa Nhật từ 02/01 – 08/01 theo Lịch Việt Nam', 'Celebrated on Sunday Jan 2–8 (Vietnam Norm)', true],
  ['BAPTISM_OF_LORD', 'baptism-of-the-lord', 'FEAST_LORD', 'WHITE', 'Lễ Chúa Giêsu Chịu Phép Rửa', 'The Baptism of the Lord', 'Kết thúc Mùa Giáng Sinh', 'Conclusion of Christmas Time'],
  ['TET_EVE_TAT_NIEN', 'tet-eve-tat-nien', 'MEMORIAL_OPTIONAL', 'WHITE', 'Lễ Tất Niên · Tạ Ơn Cuối Năm Âm Lịch', 'Lunar New Year’s Eve · Thanksgiving Mass (Tất Niên)', 'Chiều cuối năm Âm lịch (29/30 Tết) · Tạ ơn Thiên Chúa cuối năm', 'Afternoon Thanksgiving Mass on Lunar New Year’s Eve (Vietnam)', true],
  ['TET_EVE_GIAO_THUA', 'tet-eve-giao-thua', 'MEMORIAL_OPTIONAL', 'WHITE', 'Lễ Giao Thừa · Đón Chào Năm Mới Âm Lịch', 'Lunar New Year’s Eve · Midnight Vigil Mass (Giao Thừa)', 'Tối & đêm 29/30 Tết · Dâng năm mới cho Thiên Chúa', 'Evening/Night Vigil Mass welcoming the Lunar New Year (Vietnam)', true],
  ['TET_DAY_1', 'tet-nguyen-dan-mung-1', 'SOLEMNITY_GENERAL', 'WHITE', 'Mùng 1 Tết Nguyên Đán · Lễ Cầu Bình An Cho Năm Mới', 'Lunar New Year (Day 1) · Mass for Peace in the New Year', 'Tạ Ơn Thiên Chúa · Cầu Bình An Cho Năm Mới', 'Thanksgiving & Prayer for Peace in the New Year', true],
  ['TET_DAY_2', 'tet-nguyen-dan-mung-2', 'FEAST', 'WHITE', 'Mùng 2 Tết Nguyên Đán · Kính Nhớ Tổ Tiên và Ông Bà Cha Mẹ', 'Lunar New Year (Day 2) · Veneration of Ancestors & Parents', 'Đạo Hiếu · Cầu Cho Tổ Tiên và Ông Bà Cha Mẹ', 'Filial Piety · Veneration of Ancestors and Parents', true],
  ['TET_DAY_3', 'tet-nguyen-dan-mung-3', 'FEAST', 'WHITE', 'Mùng 3 Tết Nguyên Đán · Thánh Hóa Công Ăn Việc Làm', 'Lunar New Year (Day 3) · Sanctification of Human Labor', 'Cầu Xin Ơn Thánh Hóa Công Ăn Việc Làm', 'Sanctification of Human Labor', true],
  ['MID_AUTUMN_FESTIVAL', 'mid-autumn-festival', 'MEMORIAL_OPTIONAL', 'WHITE', 'Ngày Tết Trung Thu · Thánh Lễ Cầu Cho Thiếu Nhi', 'Mid-Autumn Festival · Mass for Children (15th of 8th Lunar Month)', 'Rằm tháng Tám Âm lịch · Cầu xin Chúa chúc lành cho các em thiếu nhi', '15th day of the 8th Lunar Month · Prayer for Children (Vietnam)', true],
  ['EASTER-46', 'ash-wednesday', 'ASH_WEDNESDAY', 'VIOLET', 'Thứ Tư Lễ Tro', 'Ash Wednesday', 'Khởi đầu Mùa Chay Thánh · Giữ chay và kiêng thịt', 'Beginning of Lent · Day of Fasting and Abstinence'],
  ['EASTER-7', 'palm-sunday', 'SUNDAY_ADVENT_LENT_EASTER', 'RED', 'Chúa Nhật Lễ Lá · Tưởng Niệm Cuộc Thương Khó của Chúa', 'Palm Sunday of the Passion of the Lord', 'Khai mạc Tuần Thánh', 'Beginning of Holy Week'],
  ['EASTER-6', 'monday-holy-week', 'PRIVILEGED_WEEKDAY_HOLY_WEEK', 'VIOLET', 'Thứ Hai Tuần Thánh', 'Monday of Holy Week'],
  ['EASTER-5', 'tuesday-holy-week', 'PRIVILEGED_WEEKDAY_HOLY_WEEK', 'VIOLET', 'Thứ Ba Tuần Thánh', 'Tuesday of Holy Week'],
  ['EASTER-4', 'wednesday-holy-week', 'PRIVILEGED_WEEKDAY_HOLY_WEEK', 'VIOLET', 'Thứ Tư Tuần Thánh', 'Wednesday of Holy Week'],
  ['EASTER-3', 'holy-thursday', 'TRIDUUM', 'WHITE', 'Thứ Năm Tuần Thánh · Tiệc Ly của Chúa', 'Thursday of the Lord’s Supper (Holy Thursday)', 'Khai mạc Tam Nhật Vượt Qua', 'Beginning of the Paschal Triduum'],
  ['EASTER-2', 'good-friday', 'TRIDUUM', 'RED', 'Thứ Sáu Tuần Thánh · Tưởng Niệm Cuộc Thương Khó của Chúa', 'Friday of the Passion of the Lord (Good Friday)', 'Giữ chay và kiêng thịt', 'Day of Fasting and Abstinence'],
  ['EASTER-1', 'holy-saturday', 'TRIDUUM', 'VIOLET', 'Thứ Bảy Tuần Thánh · Canh Thức Vượt Qua', 'Holy Saturday · Easter Vigil', 'Hội Thánh thinh lặng bên mồ Chúa chờ Đêm Vọng Phục Sinh', 'Silent vigil at the Lord’s tomb awaiting the Easter Vigil'],
  ['EASTER+0', 'easter-sunday', 'TRIDUUM', 'WHITE', 'Chúa Nhật Phục Sinh · Mừng Chúa Sống Lại', 'Easter Sunday of the Resurrection of the Lord', 'Đại Lễ của các Đại Lễ · Halêluia!', 'Solemnity of Solemnities · Alleluia!'],
  ['EASTER+1', 'monday-easter-octave', 'EASTER_OCTAVE', 'WHITE', 'Thứ Hai Trong Tuần Bát Nhật Phục Sinh', 'Monday within the Octave of Easter'],
  ['EASTER+2', 'tuesday-easter-octave', 'EASTER_OCTAVE', 'WHITE', 'Thứ Ba Trong Tuần Bát Nhật Phục Sinh', 'Tuesday within the Octave of Easter'],
  ['EASTER+3', 'wednesday-easter-octave', 'EASTER_OCTAVE', 'WHITE', 'Thứ Tư Trong Tuần Bát Nhật Phục Sinh', 'Wednesday within the Octave of Easter'],
  ['EASTER+4', 'thursday-easter-octave', 'EASTER_OCTAVE', 'WHITE', 'Thứ Năm Trong Tuần Bát Nhật Phục Sinh', 'Thursday within the Octave of Easter'],
  ['EASTER+5', 'friday-easter-octave', 'EASTER_OCTAVE', 'WHITE', 'Thứ Sáu Trong Tuần Bát Nhật Phục Sinh', 'Friday within the Octave of Easter'],
  ['EASTER+6', 'saturday-easter-octave', 'EASTER_OCTAVE', 'WHITE', 'Thứ Bảy Trong Tuần Bát Nhật Phục Sinh', 'Saturday within the Octave of Easter'],
  ['EASTER+7', 'divine-mercy-sunday', 'SUNDAY_ADVENT_LENT_EASTER', 'WHITE', 'Chúa Nhật II Phục Sinh · Kính Lòng Chúa Thương Xót', 'Second Sunday of Easter (Divine Mercy Sunday)'],
  ['EASTER+42', 'ascension-of-the-lord', 'SOLEMNITY_LORD', 'WHITE', 'Lễ Chúa Giêsu Lên Trời', 'The Ascension of the Lord', 'Cử hành Chúa Nhật VII Phục Sinh theo Lịch Việt Nam', 'Celebrated on 7th Sunday of Easter (Vietnam Norm)', true],
  ['EASTER+49', 'pentecost-sunday', 'SOLEMNITY_LORD', 'RED', 'Lễ Chúa Thánh Thần Hiện Xuống', 'Pentecost Sunday', 'Hoàn tất 50 ngày Mùa Phục Sinh', 'Completion of the 50 days of Easter Time'],
  ['EASTER+50', 'mary-mother-of-the-church', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Đức Trinh Nữ Maria, Mẹ Hội Thánh', 'The Blessed Virgin Mary, Mother of the Church', 'Thứ Hai sau Lễ Chúa Thánh Thần Hiện Xuống', 'Monday after Pentecost'],
  ['EASTER+56', 'most-holy-trinity', 'SOLEMNITY_LORD', 'WHITE', 'Lễ Chúa Ba Ngôi', 'The Most Holy Trinity'],
  ['EASTER+63', 'corpus-christi', 'SOLEMNITY_LORD', 'WHITE', 'Lễ Mình và Máu Thánh Chúa Kitô', 'The Most Holy Body and Blood of Christ (Corpus Christi)', 'Cử hành Chúa Nhật sau Lễ Chúa Ba Ngôi theo Lịch Việt Nam', 'Celebrated on Sunday after Trinity (Vietnam Norm)', true],
  ['EASTER+68', 'sacred-heart', 'SOLEMNITY_LORD', 'WHITE', 'Lễ Thánh Tâm Chúa Giêsu', 'The Most Sacred Heart of Jesus', 'Ngày Thế Giới Xin Ơn Thánh Hóa Các Linh Mục', 'World Day of Prayer for the Sanctification of Priests'],
  ['EASTER+69', 'immaculate-heart', 'MEMORIAL_OBLIGATORY', 'WHITE', 'Trái Tim Vô Nhiễm Đức Trinh Nữ Maria', 'The Immaculate Heart of the Blessed Virgin Mary'],
  ['VIETNAMESE_MARTYRS_SUNDAY', 'vietnamese-martyrs-solemn-sunday', 'SOLEMNITY_GENERAL', 'RED', 'Chúa Nhật Kính Trọng Thể Các Thánh Tử Đạo Việt Nam', 'Solemnity of the Vietnamese Martyrs (Penultimate Sunday)', 'Chúa Nhật áp cuối Năm Phụng Vụ (trước Lễ Chúa Kitô Vua) · Lịch Riêng Giáo Hội Việt Nam', 'Penultimate Sunday of the Liturgical Year · Proper Calendar of Vietnam', true],
  ['CHRIST_THE_KING', 'christ-the-king', 'SOLEMNITY_LORD', 'WHITE', 'Lễ Đức Giêsu Kitô Vua Vũ Trụ', 'Our Lord Jesus Christ, King of the Universe', 'Chúa Nhật XXXIV Mùa Thường Niên · Kết thúc Năm Phụng Vụ', '34th and Last Sunday in Ordinary Time'],
];

const VIETNAM_TRADITIONAL_EXTRA_TRANSLATIONS: Record<
  string,
  Record<string, { title: string; subtitle?: string }>
> = {
  'tet-eve-tat-nien': {
    fr: {
      title: 'Veille du Nouvel An Lunaire · Messe d’Action de Grâce (Tất Niên)',
      subtitle: 'Tradition catholique vietnamienne · Fin d’année lunaire',
    },
    es: {
      title: 'Víspera del Año Nuevo Lunar · Misa de Acción de Gracias (Tất Niên)',
      subtitle: 'Tradición católica vietnamita · Fin del año lunar',
    },
    it: {
      title: 'Vigilia del Capodanno Lunare · Messa di Ringraziamento (Tất Niên)',
      subtitle: 'Tradizione cattolica vietnamita · Fine dell’anno lunare',
    },
  },
  'tet-eve-giao-thua': {
    fr: {
      title: 'Veille du Nouvel An Lunaire · Messe de Minuit (Giao Thừa)',
      subtitle: 'Passage à la Nouvelle Année lunaire (Vietnam)',
    },
    es: {
      title: 'Víspera del Año Nuevo Lunar · Misa de Medianoche (Giao Thừa)',
      subtitle: 'Bienvenida al Año Nuevo lunar (Vietnam)',
    },
    it: {
      title: 'Vigilia del Capodanno Lunare · Messa di Mezzanotte (Giao Thừa)',
      subtitle: 'Accoglienza del Nuovo Anno lunare (Vietnam)',
    },
  },
  'tet-nguyen-dan-mung-1': {
    fr: {
      title: 'Nouvel An Lunaire (Jour 1) · Messe pour la Paix',
      subtitle: 'Action de grâce et prière pour la paix (Propre du Vietnam)',
    },
    es: {
      title: 'Año Nuevo Lunar (Día 1) · Misa por la Paz',
      subtitle: 'Acción de gracias y oración por la paz (Propio de Vietnam)',
    },
    it: {
      title: 'Capodanno Lunare (Giorno 1) · Messa per la Pace',
      subtitle: 'Ringraziamento e preghiera per la pace (Proprio del Vietnam)',
    },
  },
  'tet-nguyen-dan-mung-2': {
    fr: {
      title: 'Nouvel An Lunaire (Jour 2) · Vénération des Ancêtres et Parents',
      subtitle: 'Piété filiale · Prière pour les ancêtres et les parents (Vietnam)',
    },
    es: {
      title: 'Año Nuevo Lunar (Día 2) · Veneración de los Antepasados y Padres',
      subtitle: 'Piedad filial · Oración por los antepasados y padres (Vietnam)',
    },
    it: {
      title: 'Capodanno Lunare (Giorno 2) · Venerazione degli Antenati e Genitori',
      subtitle: 'Pietà filiale · Preghiera per gli antenati e genitori (Vietnam)',
    },
  },
  'tet-nguyen-dan-mung-3': {
    fr: {
      title: 'Nouvel An Lunaire (Jour 3) · Sanctification du Travail Humain',
      subtitle: 'Bénédiction du travail au début de l’année (Vietnam)',
    },
    es: {
      title: 'Año Nuevo Lunar (Día 3) · Santificación del Trabajo Humano',
      subtitle: 'Bendición del trabajo al comienzo del año (Vietnam)',
    },
    it: {
      title: 'Capodanno Lunare (Giorno 3) · Santificazione del Lavoro Umano',
      subtitle: 'Benedizione del lavoro all’inizio dell’anno (Vietnam)',
    },
  },
  'mid-autumn-festival': {
    fr: {
      title: 'Fête de la Mi-Automne · Messe pour les Enfants',
      subtitle: '15e jour du 8e mois lunaire · Prière pour les enfants (Vietnam)',
    },
    es: {
      title: 'Fiesta del Medio Otoño · Misa por los Niños',
      subtitle: 'Día 15 del 8.º mes lunar · Oración por los niños (Vietnam)',
    },
    it: {
      title: 'Festa di Metà Autunno · Messa per i Bambini',
      subtitle: '15º giorno dell’8º mese lunare · Preghiera per i bambini (Vietnam)',
    },
  },
  'vietnamese-martyrs-solemn-sunday': {
    fr: {
      title: 'Solennité des Saints Martyrs du Vietnam (Avant-dernier Dimanche)',
      subtitle: 'Dimanche précédant le Christ Roi · Propre du Vietnam',
    },
    es: {
      title: 'Solemnidad de los Santos Mártires de Vietnam (Penúltimo Domingo)',
      subtitle: 'Domingo anterior a Cristo Rey · Propio de Vietnam',
    },
    it: {
      title: 'Solennità dei Santi Martiri del Vietnam (Penultima Domenica)',
      subtitle: 'Domenica precedente Cristo Re · Proprio del Vietnam',
    },
  },
};

export const ROMAN_VIETNAM_CELEBRATIONS: CelebrationRecord[] = [
  ...FIXED_SANCTORALE_SEED.map(
    ([
      fixedMonth,
      fixedDay,
      slug,
      baseRankCode,
      liturgicalColor,
      viTitle,
      enTitle,
      viSub,
      enSub,
      isVietnamProper,
      transferRule,
    ]): CelebrationRecord => ({
      id: `roman-${slug}`,
      slug,
      calendarScope: isVietnamProper ? 'LOCAL' : 'GENERAL_ROMAN',
      celebrationType: 'FIXED_DATE',
      fixedMonth,
      fixedDay,
      baseRankCode,
      liturgicalColor,
      linkedSaintIds: [],
      isVietnamProper: Boolean(isVietnamProper),
      transferRule,
      translations: {
        vi: { title: viTitle, ...(viSub ? { subtitle: viSub } : {}) },
        en: { title: enTitle, ...(enSub ? { subtitle: enSub } : {}) },
      },
    })
  ),
  ...MOVEABLE_CELEBRATIONS_SEED.map(
    ([
      moveableFormula,
      slug,
      baseRankCode,
      liturgicalColor,
      viTitle,
      enTitle,
      viSub,
      enSub,
      isVietnamProper,
    ]): CelebrationRecord => ({
      id: `moveable-${slug}`,
      slug,
      calendarScope: isVietnamProper ? 'LOCAL' : 'GENERAL_ROMAN',
      celebrationType: 'MOVEABLE',
      moveableFormula,
      baseRankCode,
      liturgicalColor,
      linkedSaintIds: [],
      isVietnamProper: Boolean(isVietnamProper),
      translations: {
        ...(VIETNAM_TRADITIONAL_EXTRA_TRANSLATIONS[slug] ?? {}),
        vi: { title: viTitle, ...(viSub ? { subtitle: viSub } : {}) },
        en: { title: enTitle, ...(enSub ? { subtitle: enSub } : {}) },
      },
    })
  ),
];

/**
 * Merges custom/Vincentian CMS celebrations with the built-in 365-day General Roman & Vietnam Proper catalog.
 * Any CMS celebration with the same `id` or `slug` takes precedence over the built-in entry so
 * Admin edits and Vincentian saint links (e.g., `cel-vincent`, `cel-conversion-paul`, `cel-peter-claver`)
 * are preserved without duplication.
 */
export function mergeCanonicalCelebrations(
  cmsCelebrations: CelebrationRecord[]
): CelebrationRecord[] {
  const validCmsCelebrations = Array.isArray(cmsCelebrations)
    ? cmsCelebrations.filter(
        (cel): cel is CelebrationRecord =>
          Boolean(cel && typeof cel === 'object' && typeof cel.id === 'string' && cel.id.trim() && typeof cel.slug === 'string' && cel.slug.trim())
      )
    : [];

  const customIds = new Set<string>();
  const customSlugs = new Set<string>();
  for (const cel of validCmsCelebrations) {
    customIds.add(cel.id);
    customSlugs.add(cel.slug);
  }
  const builtInFiltered = ROMAN_VIETNAM_CELEBRATIONS.filter(
    (cel) => !customIds.has(cel.id) && !customSlugs.has(cel.slug)
  );
  return [...validCmsCelebrations, ...builtInFiltered];
}

/**
 * Merges CMS ranks with all canonical GNLYC rank rules so legacy IndexedDB/Firestore snapshots
 * always have Ash Wednesday, Holy Week, Easter Octave, All Souls, Privileged Weekday, and Commemoration rules.
 */
export function mergeCanonicalRanks(
  cmsRanks: Record<string, RankRuleRecord>
): Record<string, RankRuleRecord> {
  const merged: Record<string, RankRuleRecord> = { ...CANONICAL_RANKS };
  if (!cmsRanks || typeof cmsRanks !== 'object') {
    return merged;
  }
  for (const [key, value] of Object.entries(cmsRanks)) {
    if (
      value &&
      typeof value === 'object' &&
      typeof value.code === 'string' &&
      typeof value.precedenceWeight === 'number' &&
      Number.isFinite(value.precedenceWeight)
    ) {
      merged[key] = value;
    }
  }
  return merged;
}
