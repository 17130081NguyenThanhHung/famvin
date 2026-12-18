/**
 * English Liturgy of the Hours Propers for the Congregation of the Mission (CM)
 * and the Daughters of Charity (DC).
 *
 * Source: "The Propers of the Liturgy of the Hours for the Congregation of the Mission
 * and the Daughters of Charity" (2019 edition, pp. 5–6 Proper Calendar for the Double Family).
 *
 * Scope: Strictly the 22 CM & DC celebrations mapped 1-to-1 to `INITIAL_CELEBRATIONS` slugs.
 * Excludes all Philippines diocesan feasts and non-Vincentian General Roman feasts.
 * Zero modifications to Vietnamese (`vi`) data or liturgical rank precedence rules.
 */

export type VincentianProperCommonSlug =
  | 'DUC_MARIA'
  | 'THANH_TU_DAO'
  | 'THANH_MUC_TU'
  | 'THANH_TRINH_NU'
  | 'THANH_NAM'
  | 'THANH_NU';

export interface VincentianEnHymn {
  title?: string;
  stanzas: string[][];
  credit?: string;
}

export interface VincentianEnInlinePsalm {
  title: string;
  citation?: string;
  antiphon: string;
  antiphonLabel: string;
  stanzas: string[][];
  includeDoxology?: boolean;
}

export interface VincentianEnResponsory {
  citation?: string;
  v1: string;
  r1: string;
  v2: string;
  r2: string;
  gloryResponse: string;
}

export interface VincentianEnIntercessions {
  intro: string;
  response: string;
  petitions: Array<{
    intention: string;
    response: string;
  }>;
}

export interface VincentianEnFullHour {
  hymn: VincentianEnHymn;
  alternativeHymn?: VincentianEnHymn;
  /**
   * Either 'INLINE' (full psalms/canticle transcribed verbatim in `inlinePsalms`),
   * 'SUNDAY_WEEK_1' (Sunday Week I Morning Prayer psalms/canticle paired with `antiphons`),
   * or 'COMMON_PASTORS_EP1' (Common of Pastors Evening Prayer I psalms/canticle paired with `antiphons`).
   */
  psalmodySource: 'INLINE' | 'SUNDAY_WEEK_1' | 'COMMON_PASTORS_EP1';
  psalmodyRubric?: string;
  antiphons?: [string, string, string];
  inlinePsalms?: VincentianEnInlinePsalm[];
  shortReading: {
    citation: string;
    text: string;
  };
  responsory: VincentianEnResponsory;
  gospelCanticle: {
    kind: 'BENEDICTUS' | 'MAGNIFICAT';
    antiphon: string;
  };
  intercessions: VincentianEnIntercessions;
  concludingPrayer: string;
}

export interface VincentianProperEnRecord {
  slug: string;
  month: number;
  day: number;
  titleEn: string;
  subtitleEn?: string;
  bookletRankEn: string;
  commonSlug?: VincentianProperCommonSlug;
  commonNoteEn?: string;
  /**
   * 'FULL_OFFICE': Full Invitatory + Morning Prayer + Evening Prayer (I & II or EP)
   * 'INHERIT_FULL_OFFICE': Inherits all hours from `inheritsFromSlug`, replacing only the Concluding Prayer
   * 'GENERAL_ROMAN_COLLECT_OVERLAY': Uses General Roman office for the day (e.g. Jan 25) except the Concluding Prayer
   * 'MEMORIAL_PROPER': Uses Psalter/Common base + Proper Collect (+ optional proper Benedictus/Magnificat Antiphons)
   */
  kind:
    | 'FULL_OFFICE'
    | 'INHERIT_FULL_OFFICE'
    | 'GENERAL_ROMAN_COLLECT_OVERLAY'
    | 'MEMORIAL_PROPER';
  inheritsFromSlug?: string;
  linkedSaintIds: string[];
  biographyEn: string;
  /** Optional extended appendix (e.g. Spanish Civil War Martyrs full list, PDF pp. 121–133) */
  appendixEn?: string;
  invitatoryAntiphonEn?: string;
  benedictusAntiphonEn?: string;
  magnificatAntiphonEn?: string;
  concludingPrayerEn: string;
  hours?: {
    EVENING_PRAYER_1?: VincentianEnFullHour;
    MORNING_PRAYER?: VincentianEnFullHour;
    EVENING_PRAYER_2?: VincentianEnFullHour;
  };
}

// Shared verbatim hymns & psalms used across St. Louise, St. Vincent, and Miraculous Medal
const ST_LOUISE_EP1_HYMN: VincentianEnHymn = {
  title: 'Let Us with Joy Our Voices Raise',
  stanzas: [
    [
      'Let us with joy our voices raise',
      "In that heroic woman's praise,",
      'Whose courage, strength, and holy fame',
      'Have given her an honored name.',
    ],
    [
      'Filled with a pure celestial glow,',
      'she spurned all love of things below;',
      'and heedless here on earth to stay,',
      'climbed to the skies her toilsome way.',
    ],
    [
      'With fasts her body she subdued,',
      'but filled her soul with prayer’s sweet food:',
      'In other worlds she tastes the bliss',
      'For which she left the joys of this.',
    ],
    [
      "O Strength of all the strong, God's Son,",
      'Through whom alone great things are done,',
      'By Your great strength and through her prayer',
      'May we bear witness everywhere.',
    ],
    [
      'Praise God the Father and the Son',
      'And Holy Spirit, Three in One,',
      'Who gave this noble woman grace,',
      'A life of virtue to embrace.',
    ],
  ],
  credit:
    'Melody: Eisenach LM · Music: Silvio Antoniano, 1540–1603 · Text: Johann Hermann Schein, 1586–1630',
};

const ST_LOUISE_MP_HYMN: VincentianEnHymn = {
  title: 'A Woman Named Louise',
  stanzas: [
    [
      'Through the narrow streets of Paris',
      'came the footsteps of a woman named Louise.',
      'The poor and hungry there waited for her loving care.',
      'Christ came to them in a woman named Louise.',
    ],
    [
      'The loneliness she felt in her childhood',
      'did not embitter the heart of Louise',
      'for she knew God’s love, and trusted in his care',
      'and the cross she carried',
      'prepared her for God’s work on earth.',
    ],
    [
      'O Saint Louise our fervent prayer',
      'with holy joy arise to thee.',
      'On your family gathered here on earth,',
      'Spread the glow of charity',
      'and its glorious guiding light.',
    ],
  ],
  credit: 'Music and Text: Sr. Donna Kramer, DC and Sr. Suzanne Ryan, DC',
};

const ST_LOUISE_PRAYER =
  'God our Father,\n' +
  'the source and reward of love,\n' +
  'who through your Son who became man\n' +
  'gave the new commandment of love to your Church;\n' +
  'grant, we pray, that we may follow the example of Saint Louise;\n' +
  'and by practicing your love on earth\n' +
  'we may obtain the kingdom promised to your servants who are faithful.\n\n' +
  'Through our Lord Jesus Christ, your Son,\n' +
  'who lives and reigns with you\n' +
  'in the unity of the Holy Spirit,\n' +
  'one God, for ever and ever.';

const ST_LOUISE_EP_INTERCESSIONS: VincentianEnIntercessions = {
  intro:
    'The Lord lives in our midst and builds us up in love through the working of his Spirit. Together with Saint Louise, let us humbly pray to him in these words:',
  response: 'Let your merciful love be upon us, Lord.',
  petitions: [
    {
      intention: 'Make the faith of Christians increase, Lord,',
      response: 'and make them all abound in love for one another.',
    },
    {
      intention: 'Teach us to recognize all people as your children,',
      response: 'and to care for them as our brothers and sisters.',
    },
    {
      intention: 'Help us to restrain our immoderate desire of earthly goods,',
      response: 'so as to see clearly the needs of the poor.',
    },
    {
      intention:
        'By the gift of your grace, make us acknowledge the dignity of every human being redeemed by the blood of your Son,',
      response: 'so that we may promote the liberty and the progress of our brothers and sisters.',
    },
    {
      intention: 'Grant that our deceased brothers and sisters enter the kingdom of eternal bliss,',
      response:
        'because you have promised eternal life to those who serve you in their neighbors.',
    },
  ],
};

const ST_VINCENT_EP1_HYMN: VincentianEnHymn = {
  title: 'He Who Is Wont to Bring Greatness from Littleness',
  stanzas: [
    [
      'He who is wont to bring greatness from littleness,',
      'transcendent Being surpassing created things,',
      'raises you, Vincent, from out of your lowliness,',
      'joining you with heaven’s blessed.',
    ],
    [
      'Low cottage roofbeam looked down on your humble birth,',
      'splendor, however, would conquer obscurity;',
      'molding her champion, poverty',
      'nourished you in her bosom.',
    ],
    [
      'Raised now shines the light of your works! And the',
      'bride of our Christ is resplendent, endured with your',
      'labors; so yesteryear’s honor returns to the clergy and',
      'faith wells again in the torpid.',
    ],
    [
      'Poor country people, the needy, the sick, and the',
      'orphaned ones, all peoples rightly proclaim you their',
      'Father; with joy you assist, their bodies restored',
      'and their minds at one with God.',
    ],
    [
      'Kings you advise, at their bidding, in councils of',
      'State, for they seek the clear light of your intellect;',
      'honor you suffer not, only the miserable',
      'gain by your royal reproofs.',
    ],
    [
      'Praise to the Father who bends to the needy ones,',
      'praise to the Son whence flows health to the suffering,',
      'like praise to you, Holy Spirit, whose soft wind blows',
      'through human hearts in renewal. Amen.',
    ],
  ],
  credit: 'Melody: Qui motare · Text: trans. Joseph I. Dirvin, CM',
};

const ST_VINCENT_MP_HYMN: VincentianEnHymn = {
  title: 'Vincent, Noble Father, Charity’s Apostle',
  stanzas: [
    [
      'Vincent, noble Father, charity’s apostle,',
      'bringing Christ to men.',
      'Solace to the sinner,',
      'father of the poor and lowly,',
      'joyfully we praise you.',
    ],
    [
      'Vincent, noble model, zealous for the chosen,',
      'forming Christ in them.',
      'Model for the clergy,',
      'leading priests to love’s renewal,',
      'gratefully we praise you.',
    ],
  ],
  credit: 'Melody: Jesu, Meine Freude · Text: trans. Joseph I. Dirvin, CM',
};

const ST_VINCENT_EP2_HYMN: VincentianEnHymn = {
  title: 'What New Rejoicing Triumphs Now in Heaven?',
  stanzas: [
    [
      'What new rejoicing triumphs now in heaven?',
      'Let hymns resound the celestial acclaim:',
      'light of the clergy, father of the needy',
      'see now in splendor.',
    ],
    [
      'Vincent, your actions now are your adornment:',
      'charity crowns you with the most precious jewels;',
      'you who on earth were clothed in humble raiment',
      'go now in glory.',
    ],
    [
      'Truths you once taught the lowliest of peoples',
      'now are revealed to you in all their beauty;',
      'what to the poor your hand dispensed so freely',
      'heaven exchanges.',
    ],
    [
      'Priests, even now, in following your precepts',
      'spread far and wide glad tidings of the Christ:',
      'through you the vineyard yields a richer harvest',
      'holy and joyful.',
    ],
    [
      'What floods of glory given by your daughters,',
      'virgins all pure, and their companion mothers!',
      'Like you, rejoicing in the poor their masters –',
      'servants most faithful.',
    ],
    [
      'Pure heart, who raised up misery and weakness',
      'learn now to hear the prayers of mankind:',
      'with friendly tumult all the earth’s forsaken',
      'claim you their patron.',
    ],
    [
      'Honor supreme to the eternal Father',
      'and to the Son, consoler of the wretched,',
      'and to the Spirit, Three in equal glory,',
      'praise be forever. Amen.',
    ],
  ],
  credit: 'Melody: Quis novus caelis · Text: trans. Joseph I. Dirvin, CM',
};

const ST_VINCENT_PRAYER =
  'O God, who for the relief of the poor\n' +
  'and the formation of the clergy\n' +
  'endowed the Priest Saint Vincent de Paul with apostolic virtues,\n' +
  'grant, we pray, that, afire with that same spirit,\n' +
  'we may love what he loved\n' +
  'and put into practice what he taught.\n\n' +
  'Through our Lord Jesus Christ, your Son,\n' +
  'who lives and reigns with you\n' +
  'in the unity of the Holy Spirit,\n' +
  'one God, for ever and ever.';

const ST_VINCENT_EP_INTERCESSIONS: VincentianEnIntercessions = {
  intro:
    'Now that we joyously celebrate the feast of Saint Vincent, let us humbly ask our merciful and loving God always to arouse and renew the spirit of our Father in the Vincentian family, and let us say to him with confidence:',
  response: 'Kindle in us the fire of your love.',
  petitions: [
    {
      intention:
        'O God, you have sent your Son into the world to preach his joyful message to the poor,',
      response: 'grant that your Church may never stop preaching the word of salvation.',
    },
    {
      intention: 'Give us a sincere and active love for our own nation and for all mankind.',
      response: 'May we work always to build a world of peace and goodness.',
    },
    {
      intention:
        'You have placed the perfection of the law in charity. Show us how to rejoice with those who rejoice and how to weep with those who weep,',
      response: 'so that our charity may more and more go out to all.',
    },
    {
      intention: 'You have created all men and women in your image.',
      response: 'Make us all work together in our ministry to eliminate all unjust inequality.',
    },
    {
      intention:
        'Let all who are sincerely trying to recognize and love your image in their destitute brothers and sisters,',
      response: 'come to see your unveiled face in your kingdom without end.',
    },
  ],
};

const MIRACULOUS_MEDAL_HYMN: VincentianEnHymn = {
  title: 'Hail, Thou Star of Ocean',
  stanzas: [
    [
      'Hail, thou Star of ocean, God’s own Mother blest;',
      'Ever stainless Virgin, Gate of heav’nly rest!',
      'Taking that sweet Ave Gabriel spoke of yore,',
      'Eva’s name reversing, Peace for us implore.',
    ],
    [
      'Break the bonds of sinners, lend us light to see;',
      'all our guilt expelling, plead our ev’ry plea;',
      'show thyself our Mother, may the Son divine,',
      'born for our salvation, grant our pray’rs through thine.',
    ],
    [
      'Virgin all excelling, mildest of the mild;',
      'Freed from guilt preserve us, meek and undefiled.',
      'Keep our life all spotless, make our way secure.',
      '’Till we find, in Jesus, Joy for ever more.',
    ],
  ],
  credit: 'Melody: J. Richardson, 1864 · Trans. Roman Hymnal, 1884, alt.',
};

const MIRACULOUS_MEDAL_PRAYER =
  'O God, who cause us to rejoice in your great goodness,\n' +
  'through the immaculate Virgin Mary,\n' +
  'so inexpressibly united with your Son.\n' +
  'Grant that, as we are supported by her motherly protection,\n' +
  'we may never be without your providential love;\n' +
  'and be always dedicated to the mystery of your redemption\n' +
  'with unbounded faith.\n\n' +
  'Through our Lord Jesus Christ, your Son,\n' +
  'who lives and reigns with you\n' +
  'in the unity of the Holy Spirit,\n' +
  'one God, for ever and ever.';

const PSALM_113_STANZAS: string[][] = [
  [
    'Praise, O servants of the Lord,',
    'praise the name of the Lord!',
    'May the name of the Lord be blessed',
    'both now and for evermore!',
    'From the rising of the sun to its setting',
    'praised be the name of the Lord!',
  ],
  [
    'High above all nations is the Lord,',
    'above the heavens his glory.',
    'Who is like the Lord, our God,',
    'who has risen on high to his throne',
    'yet stoops from the heights to look down,',
    'to look down upon heaven and earth?',
  ],
  [
    'From the dust he lifts up the lowly,',
    'from the dungheap he raises the poor',
    'to set them in the company of princes,',
    'yes, with the princes of his people.',
    'To the childless wife he gives a home',
    'and gladdens her heart with children.',
  ],
];

const PSALM_147_12_20_STANZAS: string[][] = [
  ['O praise the Lord, Jerusalem!', 'Zion praise your God!'],
  [
    'He has strengthened the bars of your gates,',
    'he has blessed the children within you.',
    'He established peace on your borders,',
    'he feeds you with finest wheat.',
  ],
  [
    'He sends out his word to the earth',
    'and swiftly runs his command.',
    'He showers down snow white as wool,',
    'he scatters hoar-frost like ashes.',
  ],
  [
    'He hurls down hailstones like crumbs.',
    'The waters are frozen at his touch;',
    'he sends forth his word and it melts them:',
    'at the breath of his mouth the waters flow.',
  ],
  [
    'He makes his word known to Jacob,',
    'to Israel his laws and decrees.',
    'He has not dealt thus with other nations;',
    'he has not taught them his decrees.',
  ],
];

const CANTICLE_EPHESIANS_1_3_10_STANZAS: string[][] = [
  [
    'Praised be the God and Father',
    'of our Lord Jesus Christ,',
    'who has bestowed on us in Christ',
    'every spiritual blessing in the heavens.',
    'God chose us in him',
    'before the world began',
    'to be holy',
    'and blameless in his sight.',
  ],
  [
    'He predestined us',
    'to be his adopted sons through Jesus Christ,',
    'such was his will and pleasure,',
    'that all might praise the glorious favor',
    'he has bestowed on us in his beloved.',
  ],
  [
    'In him and through his blood, we have been redeemed,',
    'and our sins forgiven,',
    'so immeasurably generous',
    'is God’s favor to us.',
  ],
  [
    'God has given us the wisdom',
    'to understand fully the mystery,',
    'the plan he was pleased',
    'to decree in Christ.',
  ],
  [
    'A plan to be carried out',
    'in Christ, in the fullness of time,',
    'to bring all things into one in him,',
    'in the heavens and on earth.',
  ],
];

const PSALM_122_STANZAS: string[][] = [
  [
    'I rejoiced when I heard them say:',
    "Let us go to God's house.",
    'And now our feet are standing',
    'within your gates, O Jerusalem.',
  ],
  [
    'Jerusalem is built as a city',
    'strongly compact.',
    'It is there that the tribes go up,',
    'the tribes of the Lord.',
  ],
  [
    "For Israel's law it is,",
    "there to praise the Lord's name.",
    'There were set the thrones of judgment',
    'of the house of David.',
  ],
  ['For the peace of Jerusalem pray:', 'Peace be to your homes!'],
  [
    'For love of my brethren and friends',
    'I say: Peace upon you.',
    'For love of the house of the Lord',
    'I will ask for your good.',
  ],
];

const PSALM_127_STANZAS: string[][] = [
  [
    'If the Lord does not build the house,',
    'in vain do its builders labor;',
    'if the Lord does not watch over the city,',
    'in vain does the watchman keep vigil.',
    'In vain is your earlier rising,',
    'your going later to rest,',
    'you who toil for the bread you eat,',
    'when he pours gifts on his beloved while they slumber.',
  ],
  [
    'Truly sons are a gift from the Lord,',
    'a blessing, the fruit of the womb.',
    'Indeed the sons of youth',
    'are like arrows in the hand of a warrior.',
  ],
  [
    'O the happiness of the man',
    'who has filled his quiver with these arrows!',
    'He will have no cause for shame',
    'when he disputes with his foes in the gateways.',
  ],
];

const PSALM_15_STANZAS: string[][] = [
  [
    'Lord, who shall be admitted to your tent',
    'And dwell on your holy mountain?',
    'He who walks without fault;',
    'He who acts with justice,',
    'And speaks the truth from his heart;',
    'He who does not slander with his tongue;',
  ],
  [
    'He who does no wrong to his brother,',
    'Who casts no slur on his neighbor,',
    'Who holds the godless in disdain,',
    'But honors those who fear the Lord;',
  ],
  [
    'He who keeps his pledge, come what may;',
    'Who takes no interest on a loan,',
    'And accepts no bribes against the innocent.',
    'Such a man will stand firm for ever.',
  ],
];

const PSALM_112_STANZAS: string[][] = [
  [
    'Happy the man who fears the Lord,',
    'who takes delight in all his commands.',
    'His sons shall be powerful on earth;',
    'the children of the upright are blessed.',
  ],
  [
    'Riches and wealth are in his house;',
    'his justice stands firm for ever.',
    'He is a light in the darkness for the upright:',
    'he is generous, merciful and just.',
  ],
  [
    'The good man takes pity and lends,',
    'he conducts his affairs with honor.',
    'The just man will never waver:',
    'he will be remembered for ever.',
  ],
  [
    'He has no fear of evil news;',
    'with a firm heart he trusts in the Lord.',
    'With a steadfast heart he will not fear;',
    'he will see the downfall of his foes.',
  ],
  [
    'Open-handed, he gives to the poor;',
    'his justice stands firm for ever.',
    'His head will be raised in glory.',
  ],
  [
    'The wicked man sees and is angry,',
    'grinds his teeth and fades away;',
    'the desire of the wicked leads to doom.',
  ],
];

const CANTICLE_REVELATION_19_1_7_STANZAS: string[][] = [
  [
    'Alleluia.',
    'Salvation, glory, and power to our God:',
    '(Alleluia.)',
    'his judgments are honest and true.',
    'Alleluia (alleluia).',
  ],
  [
    'Alleluia.',
    'Sing praise to our God, all you his servants,',
    '(Alleluia.)',
    'all who worship him reverently, great and small.',
    'Alleluia (alleluia).',
  ],
  [
    'Alleluia.',
    'The Lord our all-powerful God is King;',
    '(Alleluia.)',
    'Let us rejoice, sing praise, and give him glory.',
    'Alleluia (alleluia).',
  ],
  [
    'Alleluia.',
    'The wedding feast of the Lamb has begun,',
    '(Alleluia.)',
    'and his bride is prepared to welcome him.',
    'Alleluia (alleluia).',
  ],
];

const CANTICLE_REVELATION_15_3B_4_STANZAS: string[][] = [
  [
    'Mighty and wonderful are your works,',
    'Lord God Almighty!',
    'Righteous and true are your ways,',
    'O King of the nations!',
  ],
  [
    'Who would dare refuse you honor,',
    'Or the glory due your name, O Lord!',
  ],
  [
    'Since you alone are holy,',
    'All nations shall come and worship in your presence,',
    'Your mighty deeds are clearly seen.',
  ],
];

export const SPANISH_CIVIL_WAR_MARTYRS_APPENDIX_EN =
  'Full List of the Martyrs of the Vincentian Family during the Spanish Civil War (1930s)\n\n' +
  'I. MARTYRS BEATIFIED 13 OCTOBER 2013\n\n' +
  'From the Community of Leganés (Madrid) – Puerta de Hierro (Martyred, 12 August 1936)\n' +
  '• Sister Melchora Adoración Cortés Bueno. Born in Sos del Rey Católico (Zaragoza). She radiated the light of knowledge and faith in several schools where she taught, the last school being that of Leganés.\n' +
  '• Sister María Severina Díaz-Pardo Gauna. Born in Vitoria. Her joy was contagious to her students in Leganés where she taught music.\n' +
  '• Sister María Dolores Barroso Villaseñor. Born in Bonares (Huelva). She was noted for her kindness and her commitment to the elderly and the mentally infirm in Leganés.\n' +
  '• Sister Estefanía Saldaña Mayoral. Born in Tabé de las Calzadas (Burgos). She rejoiced in teaching the younger children and preparing them for First Communion.\n' +
  '• Sister María Asunción Mayoral Peña. Born in Tardajos (Burgos). She followed Jesus Christ as a dedicated nurse who cared for those who were blind or who were afflicted with tuberculosis.\n\n' +
  'Martyrs on the Road from Jaén to Madrid (Martyred, 12 August 1936)\n' +
  '• Sister Ramona Cao Fernández. Born in La Rúa de Valdeorras (Orense). She committed her life to caring for women with incurable diseases, soldiers wounded in the war and those who were afflicted with tuberculosis.\n' +
  '• Sister Juana Pérez Abascal. Born in Madrid. She was always available to others and faithful to Christ as she ministered to children and to those persons in Jaén who were afflicted with tuberculosis.\n\n' +
  'From the Community of the Asilo de San Eugenio, Valencia (Martyred, 18 August 1936)\n' +
  '• Sister María Rosario Ciércoles Gascón. Born in Zaragoza. Very creative in the evangelizing mission as she prepared children for their future teaching them different professional trades.\n' +
  '• Sister Micaela Hernán Martínez. Born in Burgos. Through her simplicity and responsibility she followed Jesus Christ as she ministered as a teacher and an educator.\n' +
  '• Sister María Bermúdez Ruiz. Born in Sabugueria (Coruña). A faithful servant of the Lord who engaged in various ministries, especially as a sewing teacher.\n\n' +
  'From the Community of Vallecas (Madrid) (Martyred, 3 September 1936)\n' +
  '• Sister María Dolores Úrsula Caro Martín. Born in Granátula de Calatrava (Ciudad Real). She was a generous and loving teacher and catechist and risked and offered her own life in order to save the life of her companion Sisters.\n' +
  '• Sister Concepción Pérez Giral. Born in Madrid. She served the Lord as she ministered among the sick and educated young children.\n' +
  '• Sister Andrea Calle González. Born in Plasencia (Cáceres). She continued the mission of Jesus Christ as she ministered among the sick and cared for people in the various Mercy Centers.\n' +
  '• Sister Martina Vázquez Gordo. Born in Cuéllar (Segovia). She was totally committed in the various ministries that were entrusted to her and was a courageous witness of the faith. She was martyred in Algar de Palancia (Valencia).\n' +
  '• Sister Josefa Martínez Pérez. Born in Alberique (Valencia). She was noted for her gentleness in ministering to children in the hospital and offered her own life to save the life of two other Sisters. She was martyred in Llosa de Ranes (Valencia).\n\n' +
  'From the Community of the Casa de Beneficencia (Valencia) (Martyred, 29 October 1936)\n' +
  '• Sister Victoria Arregui Guinea. Born in Bilbao. She served the Lord in the Charity Center in Valencia teaching in the school and offered workshops on sewing.\n' +
  '• Sister Joaquina Rey Aguirre. Born in Bilbao. She evangelized as an administrator and as a teacher of sports.\n\n' +
  'Martyrs of the Toledo Road (Martyred, 31 October 1936)\n' +
  '• Sister Modesta Moro Briz. Born in Santibáñez de Béjar (Salamanca). She was a witness to charity both in the School as well as in the Pharmacy at the Hospital.\n' +
  '• Sister Pilar Isabel Sánchez Suárez. Born in Madrid. She lived out her charitable commitment on a daily basis as she ministered in the shelters of the homeless and the wards of the hospital.\n' +
  '• Sister Gaudencia Benavides Herrero. Born in Valdemorilla (León). She was a missionary and experienced a slow martyrdom in prison. She was martyred in Madrid, in the prison of San Rafael de Chamartín.\n\n' +
  'From the Community of Las Vistillas (Madrid) (Martyred, 22 November 1936)\n' +
  '• Sister Josefa Gironés Arteta. Born in Garísoain (Navarra). She so loved the passion and the martyrdom of Jesus Christ that she asked for the gift of martyrdom at the time that she professed her vows.\n' +
  '• Sister Lorenza Díaz Bolaños. Born in Sta. María de Guía (Las Palmas de Gran Canaria). She was a catechist from the time of her youth and a witness of charity in the hospital.\n\n' +
  'From the Colegio de Bétera (Valencia) (Martyred, 9 December 1936)\n' +
  '• Sister Josefa Laborra Goyeneche. Born in Sangüesa (Navarra). She encouraged the Sisters to remain faithful to Christ during their life and death and asked to be the last one to be executed.\n' +
  '• Sister Carmen Rodríguez Banazal. Born in San Cristovo de Cea (Orense). During the time of her various assignments she left behind imprints of her goodness as she ministered to the children in the Asilo de Bétera.\n' +
  '• Sister Estefanía Irisarri Irigaray. Born in Peralta (Navarra). She was an apostle among the young children and a servant to many families during the time of epidemic and illness.\n' +
  '• Sister Pilar Nalda Franco. Born in Algodonales (Cádiz). She was an exemplary teacher and a witness to happiness and goodness in her ministry as choir director.\n' +
  '• Sister Isidora Izquierdo García. Born in Páramo del Arroyo (Burgos). She was faithful to her vocation and reflected the goodness of God as she ministered to the children of Bétera.\n' +
  '• Dolores Broseta Bonet (Layperson). Born in Bétera (Valencia). An apostle of the Miraculous Medal, she was martyred because she helped the Daughters of Charity who ministered in Bétera.\n\n' +
  'From the Community of Guadalajara\n' +
  '• Father Ireneo Rodríguez González. Born in Los Balbases (Burgos) on February 10, 1879. Ordained on November 1, 1903. Missioned to the seminary in the Philippines, then Cuba, and in 1931 to Guadalajara (Spain). On December 6, 1936 he was cruelly assassinated.\n' +
  '• Father Gregorio Cermeño Barceló. Born in Zaragoza in May 1873. Ordained on September 8, 1899. Assigned to Porto Alegre (Brazil) and in 1929 sent to Guadalajara; on December 6, 1936 gave witness of his faith and love for Christ.\n' +
  '• Father Vicente Vilumbrales Fuente. Born April 5, 1909 in Reinoso de Bureba (Burgos). Ordained on September 9, 1934 and sent to Guadalajara in February 1936. On December 6, 1936 his body was burned to ashes as he gave witness to his profound faith in Jesus Christ.\n' +
  '• Brother Narciso Pascual Pascual. Born in Sarreus de Tioira (Orense). Entered the Congregation on November 26, 1933, took vows on November 27, 1935, and assigned to Guadalajara in May 1936. On December 6, 1936, together with Father Vilumbrales, his body was reduced to ashes at nineteen years old.\n\n' +
  'From the Community of Alcorisa (Teruel)\n' +
  '• Father Fortunato Velasco Tobar. Born in Tardajos (Burgos) on June 1, 1906. Ordained on October 11, 1931. Ministered as an educator and formator in the apostolic seminaries of the Congregation in Álava, Teruel and Alcorisa (Teruel). Killed and shed his blood on August 24, 1936.\n' +
  '• Father Leoncio Pérez Nebreda. Born March 18, 1895 in Vallarmentero (Burgos). Ordained August 10, 1921. Assigned to the Vincentian seminary at Teruel (1921–1935) and Alcorisa (Teruel). In Oliete, near Alcorisa, he was betrayed and stoned to death like Saint Stephen on August 2, 1936.\n' +
  '• Brother Luis Aguirre Bilbao. Born August 19, 1914 in Munguía (Vizcaya). Entered the Congregation of the Mission on June 29, 1931 in order to prepare himself to be a Brother; took vows June 30, 1933. Assigned to Alcorisa (Teruel). With arms outstretched he cried out: "Long live Christ the King!" and was executed by a firing squad on July 29, 1936.\n\n' +
  'From the Community of Oviedo\n' +
  '• Father Tomás Pallarés Ibáñez. Born in La Iglesuela del Cid (Teruel) on March 6, 1890. Ordained August 29, 1915. Assigned to Tenerife (1915–1923) and in 1930 to the seminary in Oviedo. On October 13, 1934 he died giving witness of his faith and love.\n' +
  '• Brother Salustiano González Crespo. Born in Tapia de la Ribera (León) on May 1, 1871. Entered the Congregation of the Mission on October 28, 1894. Sent to Ávila, Valdemoro (Madrid), La Laguna (Tenerife), Santa Cruz de Tenerife, and finally Oviedo, tireless in ministry to the poor and children. On October 13, 1934, he gave witness to his faith and love.\n\n' +
  'From the Community of Seo de Urgel\n' +
  '• Father Antonio Carmanís y Mercader. Born in Rialp (Lérida) on April 17, 1860. Entered the Congregation of the Mission in 1879 and ordained in 1885. Missioned in Palma de Mallorca, Barcelona, and Rialp. Martyred in Llavorsí on August 17, 1936 before a firing squad, forgiving his executioners.\n\n' +
  'From the Community of Gijón\n' +
  '• Father Amado García Sánchez. Born in Moscardón (Teruel) on April 29, 1903. Ordained May 2, 1926. Assigned to Ávila, Granada, and Gijón (1929). Died October 24, 1936 (eve of the feast of Christ the King).\n' +
  '• Father Andrés Avelino Gutiérrez Moral. Born in Salazar de Amaya (Burgos) on November 12, 1886. Ordained October 1911. Sent to Limpias, Tardajos, Orense, and Gijón (1933). Cruelly executed on August 3, 1936.\n' +
  '• Father Ricardo Atanes Castro. Born August 5, 1875 in Cualedro (Orense). Ordained May 27, 1899; ministered in Mérida de Yucatán (Mexico), Fort Worth (Texas), Orense, and Gijón (1935). Died August 14, 1936 in Gijón.\n' +
  '• Father Pelayo José Granado Prieto. Born in Santa María de los Llanos (Cuenca) on July 30, 1895. Ordained May 25, 1923. Evangelized the poor in Écija, Granada, Sevilla, Badajoz, and Gijón (1936). Put to death on August 27, 1936.\n\n' +
  'II. MARTYRS BEATIFIED 11 NOVEMBER 2017\n\n' +
  'From the Communities in Madrid (Basilica of the Miraculous Medal, Atocha Mission House, Hortaleza Formation House, Community of Fernández de la Hoz)\n' +
  '• Seminarist Vicente Cecilia Gallardo (b. Sept 10, 1914, Cabra, Córdoba; d. July 19, 1936, Hortaleza, Madrid).\n' +
  '• Brother Manuel Trachiner Montaña (b. Sept 21, 1915, Puzol, Valencia; d. July 20, 1936, Hortaleza, Madrid).\n' +
  '• Brother Roque Catalán Domingo (b. Jan 24, 1874, Aldehuela, Teruel; d. July 22, 1936, Hortaleza, Madrid).\n' +
  '• Father José Ibáñez Mayandía (b. Aug 26, 1877, Puebla de Híjar, Teruel; d. July 27, 1936, Madrid).\n' +
  '• Brother Estanislao Páramo Marcos (b. May 7, 1885, Pedrosa del Río Urbel, Burgos; d. July 28, 1936, Madrid).\n' +
  '• Brother Perfecto del Río Páramo (b. Apr 18, 1882, Pedrosa del Río Urbel, Burgos; d. Aug 12, 1936, Madrid).\n' +
  '• Agustín Fernández Vásquez (Layperson; Member of the Association of the Miraculous Medal; b. Jan 25, 1895, El Escorial, Madrid; d. Aug 17, 1936, Paracuellos de Jarama, Madrid).\n' +
  '• Father Hilario Barriocanal Quintana (b. Jan 14, 1869, Quintanavides, Burgos; d. Aug 20, 1936, Boadilla del Monte, Madrid).\n' +
  '• José Garvi Calvente (Layperson; Member of the Association of the Miraculous Medal; b. Jan 1, 1881, Madrid; d. Aug 21, 1936, Aravaca, Madrid).\n' +
  '• Eduardo Campos Vasallo (Layperson; Member of the Association of the Miraculous Medal; b. Aug 22, 1884, Vizcaya; d. Nov 27, 1936, Paracuellos de Jarama, Madrid).\n' +
  '• Justo Ramón Piedrafita (Layperson; Member of the Association of the Miraculous Medal; b. Aug 22, 1884, Huesca; d. Aug 23, 1936, Madrid).\n' +
  '• Father Manuel Requejo Pérez (b. May 28, 1896, Aranda de Duero, Burgos; d. Aug 30, 1936, Madrid).\n' +
  '• Father José Santos Ortega (b. Sept 18, 1882, Rabé de las Calzadas, Burgos; d. Sept 23, 1936, Madrid).\n' +
  '• Brother Saturnino Tobar González (b. Dec 24, 1858, Tardajos, Burgos; d. Sept 28, 1936, Vallecas, Madrid).\n' +
  '• Father Eleuterio Castillo Gómez (b. Oct 18, 1903, Marmellar de Arriba, Burgos; d. Oct 3, 1936, Madrid).\n' +
  '• Father Benjamín Ortega Aranguren (b. Mar 30, 1885, Villalta, Burgos; d. Oct 19, 1936, Madrid).\n' +
  '• Father Teodoro Gómez Cervero (b. Dec 7, 1877, Deza, Soria; d. Oct 22, 1936, Madrid).\n' +
  '• Father José María Fernández Sánchez (b. Jan 15, 1875, Oviedo; d. Oct 23, 1936, Vallecas, Madrid).\n' +
  '• Father Roque Guillén Garcés (b. May 21, 1879, Sarrión, Teruel; d. Oct 23, 1936, Vallecas, Madrid).\n' +
  '• Brother Juan Núñez Orcajo (b. Sept 14, 1882, Fontioso, Burgos; d. Oct 23, 1936, Vallecas, Madrid).\n' +
  '• Brother Agustín Nogal Tobar (b. May 5, 1885, Tardajos, Burgos; d. Oct 23, 1936, Vallecas, Madrid).\n' +
  '• Brother César Elexagaray Otazua (b. Feb 25, 1904, Anteiglesia, Guipúzcoa; d. Oct 23, 1936, Vallecas, Madrid).\n' +
  '• Felipe Basauri Altube (Layperson; Member of the Association of the Miraculous Medal; b. Mar 18, 1881, Bilbao, Vizcaya; d. Oct 23, 1936, Madrid).\n' +
  '• Father Maurilio Tobar González (b. Sept 14, 1869, Tardajos, Burgos; d. Oct 29, 1936, Madrid).\n' +
  '• Father Ponciano Nieto Asensio (b. Mar 9, 1875, Valverde del Campo, Valladolid; d. Oct 29, 1936, Madrid).\n' +
  '• Father Benito Paradela Novoa (b. Oct 22, 1887, Amoeiro, Orense; d. Oct 29, 1936, Madrid).\n' +
  '• Father Victoriano Reguero Velasco (b. Jan 13, 1902, Valladolid; d. Nov 7, 1936, Paracuellos de Jarama, Madrid).\n' +
  '• Brother Gil Belascoín Ilagorri (b. Sept 1, 1883, Legarda, Navarra; d. Nov 7, 1936, Paracuellos de Jarama, Madrid).\n' +
  '• Father Laureano Pérez Carrascal (b. June 4, 1876, Valladolid; d. Nov 8, 1936, Paracuellos de Jarama, Madrid).\n' +
  '• Brother Bartolomé Gelabert Pericas (b. May 4, 1872, Consell, Mallorca; d. Nov 27, 1936, Canillas, Madrid).\n' +
  '• Brother Pedro Armendáriz Zabaleta (b. Apr 29, 1877, Tracheta, Navarra; d. Nov 27, 1936, Canillas, Madrid).\n' +
  '• Miguel Aguado Camarillo (Layperson; Member of the Association of the Miraculous Medal; b. Apr 3, 1903, Humanes, Guadalajara; d. Nov 27, 1936, Paracuellos de Jarama, Madrid).\n' +
  '• Seminarist José García Pérez (b. Jan 6, 1915, Lavadores-Tuy, Pontevedra; d. Nov 28, 1936, Paracuellos de Jarama, Madrid).\n' +
  '• Father Francisco Morquillas Fernández (b. June 16, 1889, Sarracín, Burgos; d. Nov 30, 1936, Paracuellos de Jarama, Madrid).\n' +
  '• Father Pedro Pascual García Martín (b. June 6, 1892, Monteagudo, Teruel; d. Nov 30, 1936, Paracuellos de Jarama, Madrid).\n' +
  '• Brother Joaquín Zubillaga Echarri (b. Jan 31, 1899, Echeverri, Navarra; d. Nov 30, 1936, Paracuellos de Jarama, Madrid).\n' +
  '• Father Benito Quintana Díaz (b. Apr 3, 1861, Lodoso, Burgos; d. Dec 12, 1936, Madrid).\n' +
  '• Father Isidro Alonso Peña (b. May 15, 1859, Zumel, Burgos; d. Dec 14, 1936, Madrid).\n\n' +
  'From the Communities in Barcelona\n' +
  '• Father Manuel Binimelis Cabré (b. Jan 31, 1892, Reus, Tarragona; d. Sept 12, 1936, Barcelona).\n' +
  '• Sister Toribia Marticorena Sola (b. Apr 27, 1882, Murugarren, Navarra; d. Oct 23, 1936, Barcelona).\n' +
  '• Sister Dorinda Sotelo Rodríguez (b. Feb 15, 1915, Lodoselo, Orense; d. Oct 23, 1936, Barcelona).\n' +
  '• Father Vicenç Queralt Lloret (b. Nov 16, 1894, Barcelona; d. Nov 30, 1936, Barcelona).\n' +
  '• Father Lluís Berenguer Moratona (b. July 5, 1869, Santa Maria d’Horta, Barcelona; d. May 28, 1937, Barcelona).\n\n' +
  'From the Community in Murcia\n' +
  '• Father Pedro Gambín Pérez (Diocesan Priest; b. July 17, 1886, Cartagena, Murcia; d. Aug 15, 1936, Cartagena, Murcia).\n' +
  '• Father Cayetano García Martínez (Diocesan Priest; b. Jan 6, 1895, Jumilla, Murcia; d. Aug 15, 1936, Jumilla, Murcia).\n' +
  '• Francisco García Balanza (Layperson; Association of the Children of Mary; b. Apr 2, 1901, Cartagena; d. Aug 25, 1936, Cartagena, Murcia).\n' +
  '• Modesto Allepuz Vera (Layperson; Association of the Children of Mary; b. Apr 5, 1906, Cartagena; d. Sept 22, 1936, Cartagena, Murcia).\n' +
  '• Enrique Pedro Gonzálvez Andreu (Layperson; Association of the Children of Mary; b. July 15, 1910, Cartagena; d. Sept 22, 1936, Cartagena, Murcia).\n' +
  '• José Ardil Lázaro (Layperson; Association of the Children of Mary; b. Aug 18, 1914, Cartagena; d. Sept 22, 1936, Cartagena, Murcia).\n' +
  '• Father José Sánchez Medina (Diocesan Priest; b. Aug 3, 1900, Archena, Murcia; d. Oct 17, 1936, Archena, Murcia).\n' +
  '• Francisco Roselló Hernández (Layperson; Association of the Children of Mary; b. Feb 28, 1907, Cartagena; d. Oct 18, 1936, Cartagena, Murcia).\n' +
  '• Isidro Juan Martínez (Layperson; Association of the Children of Mary; b. May 10, 1899, Cartagena; d. Oct 18, 1936, Cartagena, Murcia).\n' +
  '• Father José Acosta Alemán (b. May 27, 1880, Cartagena; d. Jan 31, 1937, Totana, Murcia).\n' +
  '• Father Juan José Martínez Romero (Diocesan Priest; b. Aug 21, 1889, Totana; d. Jan 31, 1937, Totana, Murcia).\n' +
  '• Father Pedro José Rodríguez Cabrera (Diocesan Priest; b. July 15, 1903, Totana; d. Jan 31, 1937, Totana, Murcia).\n\n' +
  'From the Community of Girona\n' +
  '• Father Joan Puig Serra (b. July 20, 1879, Sant Martí de Centelles, Barcelona; d. Oct 13, 1936, Figueres, Girona).\n\n' +
  'From the Community of Valencia\n' +
  '• Father Agapito Alcalde Garrido (b. Mar 24, 1867, Rubena, Burgos; d. July 31, 1936, Valencia).\n' +
  '• Father Rafael Vinagre Tomás Muñoz (b. Oct 24, 1867, Feria, Badajoz; d. Sept 11, 1936, Valencia).\n' +
  '• Rafael Lluch Garín (Layperson; Association of the Children of Mary; b. Feb 18, 1917, Valencia; d. Oct 12, 1936, Silla, Valencia).';

export const VINCENTIAN_PROPERS_EN_LIST: readonly VincentianProperEnRecord[] = [
  // 1. January 4 — Saint Elizabeth Ann Bayley Seton (PDF pp. 12–13)
  {
    slug: 'st-elizabeth-ann-seton',
    month: 1,
    day: 4,
    titleEn: 'Saint Elizabeth Ann Bayley Seton, Religious',
    bookletRankEn: 'Memorial',
    commonSlug: 'THANH_NU',
    commonNoteEn: 'Common of Holy Women: Religious',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: ['saint-elizabeth-ann-seton'],
    biographyEn:
      'Elizabeth was born in New York, August 28, 1774, and was brought up in the Episcopalian faith. She married William Seton, bore him five children, and was widowed, December 27, 1803. Overcoming many obstacles placed by friends and family, she embraced the Catholic faith, March 14, 1805. She devoted herself to the cultivation of the spiritual life, was solicitous about the education of her children, and felt the desire of dedicating herself to the works of charity and education. Accordingly, she founded in the diocese of Baltimore the Institute of the Sisters of Charity, under the patronage of Saint Joseph, for the purpose of educating girls. She died in the peace of the Lord at Emmitsburg in the same diocese, January 4, 1821. She was beatified by Pope John XXIII, March 17, 1963, and canonized by Pope Paul VI, September 14, 1975.',
    benedictusAntiphonEn: 'What joy to be near to my God, to place all my trust in the Lord.',
    magnificatAntiphonEn:
      'My heart sings for joy and overflows with gladness, for the Lord is my savior.',
    concludingPrayerEn:
      "O God, who crowned with the gift of true faith\nSaint Elizabeth Ann Seton's burning zeal to find you,\ngrant by her intercession and example\nthat we may always seek you with diligent love\nand find you in daily service with sincere faith.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.",
  },

  // 2. January 7 — Blessed Lindalva Justo de Oliveira (PDF p. 14)
  {
    slug: 'bl-lindalva-justo-de-oliveira',
    month: 1,
    day: 7,
    titleEn: 'Blessed Lindalva Justo de Oliveira, Virgin and Martyr',
    bookletRankEn: 'Optional Memorial',
    commonSlug: 'THANH_TU_DAO',
    commonNoteEn: 'Common of Virgins or Martyrs',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: ['blessed-lindalva-justo'],
    biographyEn:
      'Lindalva Justo de Oliveira was born on 20 October 1953 in Sitio Malhada de Areia, Açu, Brazil. From her childhood, she developed a special love for the poor. As a Daughter of Charity of Saint Vincent de Paul, she served the poor and the elderly in their nursing home. She was an outstanding example of work, commitment and building community with all, especially with the sisters. She advanced more and more in her service of charity and bravely defended her virginity unto death. Crowned with the gift of martyrdom, she died on 9 April 1993.',
    concludingPrayerEn:
      'O God, who in Blessed Lindalva\nhave blessed the service of the poor with the crown of martyrdom,\nthrough her intercession grant that,\nby practicing works of love,\nwe may learn to offer our lives joyfully\nas a sacrifice pleasing to you.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 3. January 25 — Conversion of Saint Paul, Anniversary of the Founding of the CM (PDF p. 15)
  {
    slug: 'conversion-of-st-paul',
    month: 1,
    day: 25,
    titleEn: 'Conversion of Saint Paul, Apostle',
    subtitleEn: 'Anniversary of the Founding of the Congregation of the Mission',
    bookletRankEn: 'Feast',
    commonNoteEn: 'Proper of January 25 (with CM Founding Collect)',
    kind: 'GENERAL_ROMAN_COLLECT_OVERLAY',
    linkedSaintIds: ['saint-vincent-de-paul'],
    biographyEn:
      'Today we traditionally commemorate the founding of the Congregation of the Mission. Saint Vincent considered the sermon on general confession, which he preached in the village of Folleville on this day in the year 1617, as the beginning of the missions to the Christian people and the origin of the Congregation itself.',
    concludingPrayerEn:
      'God our Father,\nthe beginning and the end of human vocation,\nyou chose Saint Paul the Apostle at his conversion\nto spread your name throughout the world.\nOn this day also, you brought forth through the zeal of Saint Vincent\na spiritual family to preach the Gospel to the poor.\nGrant that we may walk faithfully in the way of our vocation;\nas we imitate the Apostle of the Gentiles,\nmay we preach confidently the Gospel of truth and peace.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 4. February 1 — Blessed Marie-Anne Vaillot and Odile Baumgarten (PDF pp. 30–31)
  {
    slug: 'bl-marie-anne-vaillot-odile-baumgarten',
    month: 2,
    day: 1,
    titleEn: 'Blessed Marie-Anne Vaillot and Odile Baumgarten, Virgins and Martyrs',
    bookletRankEn: 'Optional Memorial',
    commonSlug: 'THANH_TU_DAO',
    commonNoteEn: 'Common of Martyrs (Several Martyrs) or Virgins',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: ['blessed-marie-anne-vaillot', 'blessed-odile-baumgarten'],
    biographyEn:
      'Daughters of Charity at Saint John’s Hospital, Angers, they were killed during the French Revolution on February 1, 1794, together with many other martyrs:\n\n' +
      '• Marie-Anne Vaillot was born in Fontainebleau on May 13, 1736 and entered the Company of the Daughters of Charity on September 25, 1761.\n' +
      '• Odile Baumgarten was born at Gondrexange in Lorraine on November 15, 1750, and entered the Company of the Daughters of Charity on August 4, 1775.\n\n' +
      'They were beatified by Saint John Paul II together with 97 other martyrs on February 19, 1984.',
    concludingPrayerEn:
      'O God, who animated\nthe blessed virgins Marie-Anne and Odile\nwith the charity of Christ,\nmaking them generous in the service of the poor,\nand ready to give their lives to you:\ngrant that we may be always united to you,\nobserving your commandment of love,\nwith our gaze fixed on the crown\nwhich you have reserved in your kingdom\nfor your faithful servants.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 5. February 3 — Blessed Giuseppina Nicoli (PDF p. 32)
  {
    slug: 'bl-giuseppina-nicoli',
    month: 2,
    day: 3,
    titleEn: 'Blessed Giuseppina Nicoli, Virgin',
    bookletRankEn: 'Optional Memorial',
    commonSlug: 'THANH_TRINH_NU',
    commonNoteEn: 'Common of Virgins',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: ['blessed-giuseppina-nicoli'],
    biographyEn:
      'Giuseppina Nicoli was born in Casatisma (Diocese of Tortona), Italy, on 18 November 1863. In 1883, she entered the Daughters of Charity of Saint Vincent de Paul. For almost her entire life, she educated children in Sardinia, first in Cagliari and then in Sassari. She also dedicated herself to activities on behalf of the poor. She was exemplary for her joyful spirit, her prudence and her justice. She went to her heavenly spouse on 31 December 1924, in Cagliari.',
    concludingPrayerEn:
      'O God,\nwho gave Blessed Giuseppina, virgin,\nan evangelical spirit\nand an inner joy in the education of children,\ngrant that through her intercession\nand following her virtues,\nwe may proclaim you\nas a true Father of the poor in this world.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 6. February 7 — Blessed Rosalie Rendu (PDF pp. 34–35)
  {
    slug: 'bl-rosalie-rendu',
    month: 2,
    day: 7,
    titleEn: 'Blessed Rosalie Rendu, Virgin',
    bookletRankEn: 'Optional Memorial',
    commonSlug: 'THANH_NU',
    commonNoteEn: 'Common of Holy Women (One Who Worked for the Underprivileged)',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: ['blessed-rosalie-rendu'],
    biographyEn:
      'Sister Rosalie Rendu was born on 9 September 1786 in the village of Confort in the Ain Department of France. From her childhood she was educated in the practice of charity, so the attraction to the service of the poor came naturally to her. At the age of 15 she was allowed to spend some time with the Daughters of Charity in the nearby hospital of Gex; it was the beginning of her vocation. On 25 May 1802, she was received into the novitiate in the Motherhouse of the Daughters of Charity in Paris. When she fell ill, she was assigned to a house in the Mouffetard district, where she remained for 53 years, until her death on 7 February 1856. She dedicated herself to the works of the Community and began new ones. She was particularly devoted to visiting the poor in their homes. The sisters’ house became the refuge of the poorest. Especially memorable is the orientation and help she gave to a group of university students, among them Blessed Frederic Ozanam and Venerable Léon Le Prevost, who began the “Conferences of St. Vincent de Paul.”',
    concludingPrayerEn:
      'O God,\nyou granted the spirit of your love\nto the Blessed Rosalie, virgin,\nso that she might assist the poor and abandoned,\ngrant, we beseech you, that, by her example,\nwe too rejoice to recognize Christ in the poor,\nand to serve him with tireless charity.\n\nWho lives and reigns with you and the Holy Spirit,\none God, for ever and ever.',
  },

  // 7. April 26 — Translation of the Relics of Saint Vincent de Paul (PDF p. 38)
  {
    slug: 'translation-relics-st-vincent',
    month: 4,
    day: 26,
    titleEn: 'Translation of the Relics of Saint Vincent de Paul',
    bookletRankEn: 'Memorial in the House of St. Lazare in Paris; optional in other houses',
    commonSlug: 'THANH_MUC_TU',
    commonNoteEn: 'Proper of September 27 (with Proper Prayer of the Translation)',
    kind: 'INHERIT_FULL_OFFICE',
    inheritsFromSlug: 'st-vincent-de-paul',
    linkedSaintIds: ['saint-vincent-de-paul'],
    biographyEn:
      'Today we commemorate the translation of Saint Vincent’s body. It had remained hidden during the French Revolution, but on April 25, 1830, Archbishop Hyacinth Louis de Quelen of Paris had it encased in a beautiful reliquary and transferred from the cathedral to the new church of the Congregation, where it has been venerated since.',
    concludingPrayerEn:
      'Lord, who endowed your priest, Saint Vincent\nwith wonderful gift of mercy,\ngrant that, as we celebrate the translation of his relics,\nwe may imitate the love kindled in him\nby the Holy Spirit,\nand in your name dedicate ourselves\nto the service of the poor.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 8. May 9 — SAINT LOUISE DE MARILLAC (Full Office — PDF pp. 40–53)
  {
    slug: 'st-louise-de-marillac',
    month: 5,
    day: 9,
    titleEn: 'Saint Louise de Marillac, Religious',
    subtitleEn: 'Co-foundress of the Daughters of Charity',
    bookletRankEn: 'Solemnity',
    commonSlug: 'THANH_NU',
    commonNoteEn: 'Proper Office of the CM & DC',
    kind: 'FULL_OFFICE',
    linkedSaintIds: ['saint-louise-de-marillac'],
    biographyEn:
      'Louise was born August 12, 1591. She married Antoine Le Gras, February 5, 1613. After Antoine’s death on December 21, 1625, she took a vow of widowhood and chose Saint Vincent de Paul as her spiritual director. Under his guidance, she was very active in caring for the poor and in visiting the Confraternities of Charity, and ultimately she took an important part in the founding of the Company of the Daughters of Charity on November 29, 1633. She died on March 15, 1660, was beatified May 9, 1920, and canonized March 11, 1934. On February 10, 1960, Saint John XXIII proclaimed her the patroness of all Christian Social Workers.',
    invitatoryAntiphonEn: 'Let us sing praise to God, as we acclaim Saint Louise.',
    benedictusAntiphonEn:
      'All the world will recognize you as my disciples when they see the love you have for one another (alleluia).',
    magnificatAntiphonEn:
      'I tell you most solemnly, what you did for the least of men you did for me. Come, my Father delights in you; receive the kingdom prepared for you from the foundation of the world.',
    concludingPrayerEn: ST_LOUISE_PRAYER,
    hours: {
      EVENING_PRAYER_1: {
        hymn: ST_LOUISE_EP1_HYMN,
        psalmodySource: 'INLINE',
        inlinePsalms: [
          {
            title: 'Psalm 113',
            citation: 'Psalm 113',
            antiphonLabel: 'Ant. 1',
            antiphon: 'Blessed be the Lord; he has filled his handmaid with his mercy (alleluia).',
            stanzas: PSALM_113_STANZAS,
            includeDoxology: true,
          },
          {
            title: 'Psalm 147:12-20',
            citation: 'Psalm 147:12-20',
            antiphonLabel: 'Ant. 2',
            antiphon:
              'O praise the Lord, Jerusalem, for he fills your poor with good things (alleluia).',
            stanzas: PSALM_147_12_20_STANZAS,
            includeDoxology: true,
          },
          {
            title: 'Canticle – Ephesians 1:3-10',
            citation: 'Ephesians 1:3-10',
            antiphonLabel: 'Ant. 3',
            antiphon: 'The Lord delights in you; you are the joy of his heart (alleluia).',
            stanzas: CANTICLE_EPHESIANS_1_3_10_STANZAS,
            includeDoxology: true,
          },
        ],
        shortReading: {
          citation: 'James 1:26-27',
          text: 'If a man who does not control his tongue imagines that he is devout, he is self-deceived; his worship is pointless. Looking after orphans and widows in their distress and keeping oneself unspotted by the world make for pure worship without stain before God and Father.',
        },
        responsory: {
          v1: 'Joy and gladness fill my heart; the Lord has been merciful.',
          r1: 'Joy and gladness fill my heart; the Lord has been merciful.',
          v2: 'He has looked with favor on his lowly servant.',
          r2: 'The Lord has been merciful.',
          gloryResponse: 'Joy and gladness fill my heart; the Lord has been merciful.',
        },
        gospelCanticle: {
          kind: 'MAGNIFICAT',
          antiphon:
            'How blessed the man whose heart goes out to the poor; those who trust in the Lord delight in showing mercy.',
        },
        intercessions: ST_LOUISE_EP_INTERCESSIONS,
        concludingPrayer: ST_LOUISE_PRAYER,
      },
      MORNING_PRAYER: {
        hymn: ST_LOUISE_MP_HYMN,
        alternativeHymn: ST_LOUISE_EP1_HYMN,
        psalmodySource: 'SUNDAY_WEEK_1',
        psalmodyRubric: 'Psalms and canticle for Sunday, Week I.',
        antiphons: [
          'For you my soul is thirsting, for you my body pines (alleluia).',
          'She has shown mercy to her brothers; therefore she will be blessed by the Lord for ever (alleluia).',
          'The Lord delights in her; he has crowned her lowliness with salvation (alleluia).',
        ],
        shortReading: {
          citation: '1 John 4:10-12',
          text: 'This is love: not that we have loved God, but that he loved us and sent his Son as expiation for our sins. Beloved, if God so loved us, we also must love one another. No one has ever seen God. Yet, if we love one another, God remains in us, and his love is brought to perfection in us.',
        },
        responsory: {
          v1: 'My heart is ever pleading, show me your face (alleluia, alleluia).',
          r1: 'My heart is ever pleading, show me your face (alleluia, alleluia).',
          v2: 'I long to gaze upon you, Lord.',
          r2: 'Show me your face (alleluia, alleluia).',
          gloryResponse: 'My heart is ever pleading, show me your face (alleluia, alleluia).',
        },
        gospelCanticle: {
          kind: 'BENEDICTUS',
          antiphon:
            'All the world will recognize you as my disciples when they see the love you have for one another (alleluia).',
        },
        intercessions: {
          intro:
            'Let us venerate God’s eternal love in Saint Louise, and with jubilant hearts turn to him in prayer, in these words:',
          response: 'Perfect us in your love, Lord.',
          petitions: [
            {
              intention: 'Lover of mankind, teach us how to love you in our brothers and sisters,',
              response: 'and how to serve you in them.',
            },
            {
              intention: 'Make us eagerly cooperate with you in establishing order in the world,',
              response: 'so that through your Church the gospel of peace may more easily spread.',
            },
            {
              intention: 'May the poor find joy today in our benevolence,',
              response: 'and may we experience your mercy toward us.',
            },
            {
              intention: 'Grant that we may make progress today in the imitation of your Son,',
              response: 'so that we may build up true holiness in our families.',
            },
            {
              intention: 'Grant us to strive for charity, not in great matters only;',
              response:
                'grant us also to practice it especially in the ordinary circumstances of life.',
            },
          ],
        },
        concludingPrayer: ST_LOUISE_PRAYER,
      },
      EVENING_PRAYER_2: {
        hymn: ST_LOUISE_MP_HYMN,
        alternativeHymn: ST_LOUISE_EP1_HYMN,
        psalmodySource: 'INLINE',
        inlinePsalms: [
          {
            title: 'Psalm 122',
            citation: 'Psalm 122',
            antiphonLabel: 'Ant. 1',
            antiphon: 'Now your servant rejoices, Lord, for you have saved her (alleluia).',
            stanzas: PSALM_122_STANZAS,
            includeDoxology: true,
          },
          {
            title: 'Psalm 127',
            citation: 'Psalm 127',
            antiphonLabel: 'Ant. 2',
            antiphon: 'She has built her house in the Lord on the foundation of love (alleluia).',
            stanzas: PSALM_127_STANZAS,
            includeDoxology: true,
          },
          {
            title: 'Canticle – Ephesians 1:3-10',
            citation: 'Ephesians 1:3-10',
            antiphonLabel: 'Ant. 3',
            antiphon:
              'The Lord predestined her in Christ to be holy in love before his face (alleluia).',
            stanzas: CANTICLE_EPHESIANS_1_3_10_STANZAS,
            includeDoxology: true,
          },
        ],
        shortReading: {
          citation: '1 John 3:16-18',
          text: 'The way we came to know love was that he laid down his life for us; so we ought to lay down our lives for our brothers. If someone who has worldly means sees a brother in need and refuses him compassion, how can the love of God remain in him? Children, let us love not in word or speech but in deed and truth.',
        },
        responsory: {
          v1: 'I will run the way of your commands, you give freedom to my heart.',
          r1: 'I will run the way of your commands, you give freedom to my heart.',
          v2: 'I bind myself to your will, Lord.',
          r2: 'You give freedom to my heart.',
          gloryResponse: 'I will run the way of your commands, you give freedom to my heart.',
        },
        gospelCanticle: {
          kind: 'MAGNIFICAT',
          antiphon:
            'I tell you most solemnly, what you did for the least of men you did for me. Come, my Father delights in you; receive the kingdom prepared for you from the foundation of the world.',
        },
        intercessions: ST_LOUISE_EP_INTERCESSIONS,
        concludingPrayer: ST_LOUISE_PRAYER,
      },
    },
  },

  // 9. May 23 — Saint Joan Antida Thouret (PDF pp. 58–59)
  {
    slug: 'st-jeanne-antide-thouret',
    month: 5,
    day: 23,
    titleEn: 'Saint Joan Antida Thouret, Virgin and Foundress',
    bookletRankEn: 'Optional Memorial',
    commonSlug: 'THANH_NU',
    commonNoteEn: 'Common of Holy Women (One Who Worked for the Underprivileged)',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: ['saint-jeanne-antide-thouret'],
    biographyEn:
      'Saint Joan Antida was born in Sancey-le-Long in France on November 27, 1765. She entered the Company of the Daughters of Charity in Paris on November 1, 1787. Because of the Revolution, which decreed the disbandment of religious associations, she returned to her hometown at the end of 1793. At the invitation of the two Vicars of the Diocese of Besançon, on April 11, 1799, she inaugurated a school, a pharmacy, and a center for the distribution of food to the needy. Driven by her passion for the poor and her missionary impetus, she reached the Kingdom of Naples in 1810 to open new foundations. Pope Pius VII approved the rule of her institute in 1819; this became the start of a long period of painful trials, which she faced with great peace and an unshakeable loyalty to the Pope. She died in Naples on August 24, 1826. She was beatified on May 23, 1926 and canonized by Pope Pius XI on January 14, 1934.',
    benedictusAntiphonEn: 'I desire nothing more than the will of God (alleluia).',
    magnificatAntiphonEn:
      'The Almighty has done great things for me. To him be all the honor and glory (alleluia).',
    concludingPrayerEn:
      'Plant in us, O Lord, the fire of Charity\nwhich you kindled in the heart of Saint Joan Antida,\nso that our humble work may help in keeping the fire\nwhich your Son has brought into the world.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 10. May 30 — Blessed Marta Mary Wiecka (PDF p. 61)
  {
    slug: 'bl-marta-wiecka',
    month: 5,
    day: 30,
    titleEn: 'Blessed Marta Mary Wiecka, Virgin',
    bookletRankEn: 'Optional Memorial',
    commonSlug: 'THANH_NU',
    commonNoteEn: 'Common of Holy Women (One Who Worked for the Underprivileged)',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: ['blessed-marta-wiecka'],
    biographyEn:
      'Martha Wiecka was born on 12 January 1874, the third of 13 children, at Nowy Wiec in Pomerania within the borders of Poland. From her childhood, she showed an inclination toward prayer and the service of others. At the age of 18, she entered the novitiate of the Daughters of Charity of Saint Vincent de Paul in Kraków. For the 12 years of her consecrated life, she served the poor in several hospitals; she cared for the health not only of their bodies, but also of their souls. By taking upon herself the duty of a young father of a family, she contracted a serious illness and, a few days later, joyfully gave over her spirit to God, on 30 May 1904, in Sniatyn.',
    concludingPrayerEn:
      'O God, who granted Blessed Marta, virgin,\nthe grace to imitate the humanity and concern of Christ towards the sick,\ngrant that, following her example,\nwe may give relief to our brothers and sisters\nand thus direct their hearts to you, the giver of salvation.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 11. June 26 — Blessed Mary Magdalene Fontaine, Marguerite Rutan, and Companions (PDF pp. 64–65)
  {
    slug: 'bl-marie-madeleine-fontaine-companions',
    month: 6,
    day: 26,
    titleEn:
      'Blessed Mary Magdalene Fontaine, Marguerite Rutan, and Companions, Virgins and Martyrs',
    bookletRankEn: 'Optional Memorial',
    commonSlug: 'THANH_TU_DAO',
    commonNoteEn: 'Common of Several Martyrs or Virgins',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: [
      'blessed-marie-madeleine-fontaine',
      'blessed-marie-francoise-lanel',
      'blessed-therese-fantou',
      'blessed-jeanne-gerard',
      'blessed-marguerite-rutan',
    ],
    biographyEn:
      'Today, five Daughters of Charity from the houses of Arras and Dax are venerated. They are martyrs because during the French Revolution they crowned their service to the poor with martyrdom. They are:\n\n' +
      '• Mary Magdalene Fontaine, born near Etrepagny, April 22, 1723, who became a Daughter of Charity, July 9, 1748.\n' +
      '• Mary Frances Lanel, who was born in the city of Eu, August 24, 1745, and was admitted to the Vincentian family, April 10, 1764;\n' +
      '• Theresa Magdalene Fantou, born in the little village of Miniac-Morvan, July 29, 1747, who was accepted into the novitiate of the Daughters of Charity in Paris, November 28, 1771;\n' +
      '• Jeanne Gérard, who was born near Cumières, October 23, 1752, and entered the Community of the Daughters of Charity, September 17, 1776.\n\n' +
      'All of the preceding were from the community of Arras and were martyred in Cambrai on June 26, 1794. They were beatified together, June 13, 1920.\n\n' +
      'Meanwhile, Blessed Marguerite Rutan, from the house of Dax, was born April 23, 1736 in Metz, and began her internal seminary in the Little Company, April 23, 1757. She was martyred by guillotine in Dax, April 9, 1794. She was beatified by Pope Benedict XVI on June 19, 2011.',
    concludingPrayerEn:
      'Lord, who crowned with the glory of martyrdom\nthe love of the poor practiced by the blessed virgins\nMary Magdalene, Marguerite, and their companions;\ngrant that their intercession may obtain for us\nto be firmly rooted in love\nthat no trial may separate us from you.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 12. July 9 — Saints Francis Regis Clet, Augustine Zhao-Rong, and Companions (PDF pp. 66–67)
  {
    slug: 'st-francis-regis-clet-jul',
    month: 7,
    day: 9,
    titleEn: 'Saints Francis Regis Clet, Augustine Zhao-Rong, Priests, and Companions, Martyrs',
    bookletRankEn: 'Memorial',
    commonSlug: 'THANH_TU_DAO',
    commonNoteEn: 'Common of Several Martyrs',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: ['saint-francis-regis-clet'],
    biographyEn:
      'Francis was born at Grenoble, August 19, 1748, and ordained a priest at Lyon, March 27, 1773. He taught theology in the seminary at Annecy, and occupied the position of novice master in the Motherhouse of the Congregation. As the disturbances of the French Revolution increased, however, he sought assignment to the foreign missions, and after landing on the Chinese coast at Macao, he labored vigorously in the missions of China for thirty years. He was put to death by strangulation near Wuchangfou, February 18, 1820, and was beatified, May 27, 1900.\n\n' +
      'His liturgical commemoration is united with that of Saint Augustine Zhao-Rong and the other martyrs of China. Augustine Zhao was a Chinese diocesan priest who was martyred with his 119 companions in 1815. Among their number was an eighteen-year-old boy, Chi Zhuzi, who cried out to those who had just cut off his right arm and were preparing to flay him alive: "Every piece of my flesh, every drop of my blood will tell you that I am a Christian." Francis, Augustine, and the other martyrs were canonized by Saint John Paul II during the Great Jubilee Year, on October 1, 2000.',
    concludingPrayerEn:
      'Lord God, who sent Saints Francis, Augustine and companions\nto bring the good news of Christ to people who had not known you,\nand whose apostolic zeal you have crowned with martyrdom;\ngrant that we, who have been signed in your name,\nmay be strengthened by the Holy Spirit\nboth to profess our faith and to accept even death\nfor the spread of your Kingdom.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 13. July 30 — Saint Justin de Jacobis (PDF p. 69)
  {
    slug: 'st-justin-de-jacobis',
    month: 7,
    day: 30,
    titleEn: 'Saint Justin de Jacobis, Bishop',
    bookletRankEn: 'Memorial',
    commonSlug: 'THANH_MUC_TU',
    commonNoteEn: 'Common of Pastors (For Bishops)',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: ['saint-justin-de-jacobis'],
    biographyEn:
      'Justin was born in the Italian village of San Fele, October 9, 1800. He entered the Congregation of the Mission in the year 1818, and was ordained a priest in Brindisi, June 12, 1824. He applied himself assiduously to his apostolic ministry, especially at Naples when cholera was raging there in 1836. The Sacred Congregation for the Propagation of the Faith commissioned him to establish the Ethiopian mission, and in 1839 he departed for Africa, where he labored strenuously for twenty years. He was appointed Prefect Apostolic and consecrated a bishop at Massawa, January 7, 1849. He bravely endured persecutions, and died near the valley of Aligadé, July 31, 1860. He was beatified, June 25, 1939, and canonized, October 26, 1975.',
    concludingPrayerEn:
      'Lord God, who gave to your saint, Bishop Justin,\nthe grace to become all things to all men\nin order to preach the Good News to the Ethiopians;\nthrough his intercession, help us to take part in the preaching of the Gospel\nand to bring all nations to the unity of one faith\nby our brotherly service.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 14. August 30 — Blessed Ghebre Michael (PDF p. 75)
  {
    slug: 'bl-ghebre-michael',
    month: 8,
    day: 30,
    titleEn: 'Blessed Ghebre Michael, Priest and Martyr',
    bookletRankEn: 'Memorial',
    commonSlug: 'THANH_TU_DAO',
    commonNoteEn: 'Common of Martyrs (One Martyr) or Pastors',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: ['blessed-ghebre-michael'],
    biographyEn:
      'Ghebre Michael was born in a certain Ethiopian village in Godjam. He was gifted with a keen intelligence, and applied himself assiduously to the pursuit of truth, which he fully attained under the guidance of Saint Justin de Jacobis, who received him into the Catholic Church. Harassed by persecutors, he stood firm in his faith; he was ordained a priest by Saint Justin de Jacobis, January 1, 1851. Subjected to renewed persecutions, he died July 13, 1855, almost seventy years old. He was beatified, October 3, 1926.',
    concludingPrayerEn:
      'O God, who in your mercy drew Blessed Ghebre Michael, martyr\nto profess the true faith,\nand who gave him a marvelous strength to testify on its behalf;\ngrant that, by his merits and prayers,\nall nations may acknowledge you as the only true God,\nand him whom you have sent,\nJesus Christ our Lord,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 15. September 2 — Blessed Louis Joseph François, Gruyer, Caron, Colin, Rogue (PDF pp. 76–77)
  {
    slug: 'bl-september-martyrs-cm',
    month: 9,
    day: 2,
    titleEn:
      'Blessed Louis Joseph François, John Gruyer, John Charles Caron, Nicholas Colin, and Peter René Rogue, Priests and Martyrs',
    bookletRankEn: 'Optional Memorial',
    commonSlug: 'THANH_TU_DAO',
    commonNoteEn: 'Common of Martyrs (Several Martyrs) or Pastors',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: [
      'blessed-louis-joseph-francois',
      'blessed-jean-henri-gruyer',
      'blessed-pierre-rene-rogue',
    ],
    biographyEn:
      'The Vincentian martyrs of the French Revolution who are commemorated today are:\n\n' +
      '• Louis Joseph François, born at Busigny, February 3, 1751. He was ordained a priest in 1773, and devoted himself mainly to the parish ministry. He was killed at Saint Firmin’s Seminary (formerly Collège des Bons-Enfants) in Paris, together with John Henry Gruyer, John Charles Caron, and Nicholas Colin, with whom he was beatified, October 17, 1926.\n' +
      '• John Henry Gruyer, born near Dôle, June 13, 1734. He was ordained a priest at St. Cloud and was assigned mainly to the formation of the clergy. He was murdered at St. Firmin’s in Paris, where he was the Superior, September 3, 1792, because he refused to take the Constitutional Oath.\n' +
      '• John Charles Caron, born in Auchel (Pas-de-Calais), December 30, 1730. He was ordained a priest in 1759, and was assigned in Saint-Louis in Versailles. He also served in the parish of Collégien, from where he was expelled because of his refusal to take the Constitutional Oath. He returned to the Community of Saint-Firmin, where he was killed with the other Vincentian martyrs.\n' +
      '• Nicholas Colin, born in Grenant, December 12, 1730. He was ordained a priest in 1754. He served as Parish Priest, first in Saint-Louis in Versailles, and later in Genevrières. He made the Constitutional Oath with reservations, which caused his removal as curate. He later returned to Saint-Firmin, where he met his martyrdom, September 3, 1792.\n' +
      '• Peter René Rogue, born at Vannes, June 11, 1758. He was ordained a priest, September 21, 1782, and gave himself to the education of the clergy and to parish ministry in spite of the perils of the Revolution. He was beheaded in his own native town, March 3, 1796, and beatified, May 10, 1934.',
    concludingPrayerEn:
      'O God, who by their love for you,\nhave united the blessed martyrs Louis-Joseph and companions,\nand strengthened them with an unwavering determination\nto proclaim her liberty;\ngrant that we who joyfully celebrate their martyrdom\nmay now learn to love the Church as our mother,\nand to proclaim the word of truth and justice\nwith a firmness like that of the Gospels.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 16. September 9 — Blessed Frederic Ozanam (PDF p. 78)
  {
    slug: 'bl-frederic-ozanam',
    month: 9,
    day: 9,
    titleEn: 'Blessed Frederic Ozanam, Layperson',
    bookletRankEn: 'Optional Memorial',
    commonSlug: 'THANH_NAM',
    commonNoteEn: 'Common of Holy Men',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: ['blessed-frederic-ozanam'],
    biographyEn:
      'Frederic was born in Milan on April 23, 1813. After experiencing a period of doubting the faith, he entered the Sorbonne University in Paris to study law, 1831. It is in the Sorbonne together with his fellow students that he established the Conference of Charity, 1833, which later became the Society of Saint Vincent de Paul, 1835. He married Amelie Soulacroix, June 23, 1844, with whom he had one daughter. He died in Marseilles, September 8, 1853. He was beatified by Saint John Paul II in Paris, 1997.',
    concludingPrayerEn:
      'O God, who raised up Blessed Frederic,\nsetting him ablaze with the spirit of your love\nto encourage groups of lay people in the service of the poor;\ngrant that, following his example,\nwe may carry out your commandment to love,\nand so become like yeast in the world of our day.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 17. September 11 — Saint John Gabriel Perboyre (PDF p. 79)
  {
    slug: 'st-john-gabriel-perboyre',
    month: 9,
    day: 11,
    titleEn: 'Saint John Gabriel Perboyre, Priest and Martyr',
    bookletRankEn: 'Memorial',
    commonSlug: 'THANH_TU_DAO',
    commonNoteEn: 'Common of Martyrs (One Martyr) or Pastors',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: ['saint-john-gabriel-perboyre'],
    biographyEn:
      'John Gabriel was born near the city of Montgesty, January 5, 1802, and was ordained a priest, September 23, 1826. As Director of the Novitiate of the Congregation, he entertained a burning desire to go to the foreign missions, and on August 29, 1835, he came ashore in China near Macao. In spite of the dangers of a persecution, he exercised his apostolic ministry among the Christians, was betrayed by one of his disciples, and was martyred, after prolonged tortures, near the city of Wuchangfou, September 11, 1840. He was beatified, November 10, 1889, and canonized, June 2, 1996.',
    concludingPrayerEn:
      'O God, who willed that Saint John Gabriel, the martyr,\nshine forth in your Church by his apostolic labors\nand by his share in the Cross of your Son;\nprompt us to share in the sufferings of Christ as we follow his footsteps,\nso that we may joyfully proclaim your salvation to all the people.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 18. September 27 — SAINT VINCENT DE PAUL (Full Office — PDF pp. 83–95)
  {
    slug: 'st-vincent-de-paul',
    month: 9,
    day: 27,
    titleEn: 'Saint Vincent de Paul, Priest',
    subtitleEn: 'Founder of the Congregation of the Mission and of the Daughters of Charity',
    bookletRankEn: 'Solemnity',
    commonSlug: 'THANH_MUC_TU',
    commonNoteEn: 'Proper Office of the CM & DC',
    kind: 'FULL_OFFICE',
    linkedSaintIds: ['saint-vincent-de-paul'],
    biographyEn:
      'Vincent was born at Pouy, in Landes, April 24, 1581, and ordained a priest at Château-l’Evêque, September 23, 1600. At first he worked in Paris in the parish ministry, and later he accepted the position of chaplain in the household of the Gondi family. He devoted himself entirely to the alleviation of the lot of the poor, and to that purpose he established the Congregation of the Mission, which he also entrusted with the formation of a saintly clergy. With the cooperation of Saint Louise de Marillac, he founded the Company of the Daughters of Charity as well. He died in Paris, September 27, 1660. He was beatified, August 13, 1729, and canonized, June 16, 1737. Pope Leo XIII appointed him Patron Saint of all the works of charity in the whole Catholic world that in any way originate from him.',
    invitatoryAntiphonEn:
      'Come, let us worship the Lord who preaches his joyful message to the poor.',
    benedictusAntiphonEn:
      'Vincent consoled the sorrowful, defended the rights of orphans and generously aided widows.',
    magnificatAntiphonEn:
      'The poor of Zion I will fill with bread, her priests I will clothe with salvation, and her faithful shall ring out their joy.',
    concludingPrayerEn: ST_VINCENT_PRAYER,
    hours: {
      EVENING_PRAYER_1: {
        hymn: ST_VINCENT_EP1_HYMN,
        psalmodySource: 'COMMON_PASTORS_EP1',
        psalmodyRubric: 'Psalms and canticle from the common of pastors.',
        antiphons: [
          'The afflicted and the needy seek water in vain; I, the Lord, will answer them; I, the God of Israel, will not forsake them.',
          'I will give you shepherds after my own heart; they will nourish you with knowledge and sound teaching.',
          'I will lavish choice portions upon the priests, and my people shall be filled with my blessings.',
        ],
        shortReading: {
          citation: '1 John 4:19-21',
          text: 'We love because he first loved us. If anyone says, “I love God,” but hates his brother, he is a liar; for whoever does not love a brother whom he has seen cannot love God whom he has not seen. This is the commandment we have from him: whoever loves God must also love his brother.',
        },
        responsory: {
          v1: 'Joy and gladness fill my heart; the Lord has been merciful.',
          r1: 'Joy and gladness fill my heart; the Lord has been merciful.',
          v2: 'He has looked with favor on his lowly servant.',
          r2: 'The Lord has been merciful.',
          gloryResponse: 'Joy and gladness fill my heart; the Lord has been merciful.',
        },
        gospelCanticle: {
          kind: 'MAGNIFICAT',
          antiphon:
            'The Spirit of the Lord rests upon me; he has sent me to preach his joyful message to the poor.',
        },
        intercessions: ST_VINCENT_EP_INTERCESSIONS,
        concludingPrayer: ST_VINCENT_PRAYER,
      },
      MORNING_PRAYER: {
        hymn: ST_VINCENT_MP_HYMN,
        alternativeHymn: ST_VINCENT_EP1_HYMN,
        psalmodySource: 'SUNDAY_WEEK_1',
        psalmodyRubric: 'Psalms and canticle for Sunday, Week I.',
        antiphons: [
          'Your priests, Lord, shall be clothed with holiness: your faithful shall ring out their joy.',
          'Priests of the Lord, bless the Lord; servants of the Lord, sing hymns of praise to God.',
          'He added beauty to the celebration of the Holy Sacrifice, and therefore his memory will be held in benediction.',
        ],
        shortReading: {
          citation: 'Colossians 3:14-15',
          text: 'Put on love, that is, the bond of perfection. And let the peace of Christ control your hearts, the peace into which you were also called in one body. And be thankful.',
        },
        responsory: {
          v1: 'Priests of the Lord, give thanks and praise to the Lord.',
          r1: 'Priests of the Lord, give thanks and praise to the Lord.',
          v2: 'You of holy and humble heart, acclaim your Lord.',
          r2: 'Give thanks and praise to the Lord.',
          gloryResponse: 'Priests of the Lord, give thanks and praise to the Lord.',
        },
        gospelCanticle: {
          kind: 'BENEDICTUS',
          antiphon:
            'Vincent consoled the sorrowful, defended the rights of orphans and generously aided widows.',
        },
        intercessions: {
          intro:
            'Dearly beloved, let us joyfully praise God the Father who sent Christ to preach his joyful message to the poor, and ask him:',
          response: 'Guide our ways in the light of your countenance, Lord.',
          petitions: [
            {
              intention: 'God, you have deigned to show us in Christ your mercy and your love;',
              response: 'effectively continue the mission of Christ through the Church.',
            },
            {
              intention:
                'May we always cooperate with you so that the world may be pervaded with your Spirit,',
              response:
                'and that society may more readily achieve its end in justice, charity, and peace.',
            },
            {
              intention:
                'Help us renew ourselves, and make us perform an abundance of pious works today,',
              response: 'so that others may experience our benevolence.',
            },
            {
              intention:
                'Grant that faithful to our vocation we may truly be neighbors to those in misery and affliction,',
              response: 'in imitation of Christ, the good Samaritan.',
            },
            {
              intention:
                'Forgive us for failing to see Christ in the poor, the distressed and the troublesome,',
              response: 'and for our failure to reverence your Son in their persons.',
            },
          ],
        },
        concludingPrayer: ST_VINCENT_PRAYER,
      },
      EVENING_PRAYER_2: {
        hymn: ST_VINCENT_EP2_HYMN,
        psalmodySource: 'INLINE',
        inlinePsalms: [
          {
            title: 'Psalm 15',
            citation: 'Psalm 15',
            antiphonLabel: 'Ant. 1',
            antiphon: 'Blessed is he whom you choose, Lord, and call to dwell in your courts.',
            stanzas: PSALM_15_STANZAS,
            includeDoxology: true,
          },
          {
            title: 'Psalm 112',
            citation: 'Psalm 112',
            antiphonLabel: 'Ant. 2',
            antiphon: 'Open-handed, he gives to the poor; his justice stands firm for ever.',
            stanzas: PSALM_112_STANZAS,
            includeDoxology: true,
          },
          {
            title: 'Canticle – Revelation 19:1-7',
            citation: 'Revelation 19:1-7',
            antiphonLabel: 'Ant. 3',
            antiphon:
              'The Lord has given him unending glory; his name shall be in everlasting remembrance.',
            stanzas: CANTICLE_REVELATION_19_1_7_STANZAS,
            includeDoxology: true,
          },
        ],
        shortReading: {
          citation: 'Revelation 21:2-3',
          text: 'I also saw the holy city, a new Jerusalem, coming down out of heaven from God, prepared as a bride adorned for her husband. I heard a loud voice from the throne saying, “Behold, God’s dwelling is with the human race. He will dwell with them and they will be his people and God himself will always be with them.”',
        },
        responsory: {
          v1: 'By this I know you have chosen me.',
          r1: 'By this I know you have chosen me.',
          v2: 'You have not let my enemy triumph over me.',
          r2: 'You have chosen me.',
          gloryResponse: 'By this I know you have chosen me.',
        },
        gospelCanticle: {
          kind: 'MAGNIFICAT',
          antiphon:
            'The poor of Zion I will fill with bread, her priests I will clothe with salvation, and her faithful shall ring out their joy.',
        },
        intercessions: ST_VINCENT_EP_INTERCESSIONS,
        concludingPrayer: ST_VINCENT_PRAYER,
      },
    },
  },

  // 19. November 6 — Blessed Fortunato Velasco Tobar, Melchiora Adoration Cortés Bueno, Josepha Martínez Pérez & Companions (PDF pp. 100–101, 121–133)
  {
    slug: 'bl-spanish-vincentian-martyrs',
    month: 11,
    day: 6,
    titleEn:
      'Blessed Fortunato Velasco Tobar, Priest, Melchiora Adoration Cortés Bueno, Josepha Martínez Pérez, Virgins, and Companions, Martyrs',
    bookletRankEn: 'Optional Memorial',
    commonSlug: 'THANH_TU_DAO',
    commonNoteEn: 'Common of Martyrs (Several Martyrs)',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: [
      'blessed-jose-maria-fernandez',
      'blessed-fortunato-velasco',
      'blessed-melchora-cortes',
      'blessed-vicente-queralt-lloret',
    ],
    biographyEn:
      'Father Fortunato Velasco Tobar and thirteen companions were martyred in Teruel, Oviedo, Gijón, Guadalajara and Urgel (Spain) between October 13, 1934 and December 6, 1936. Sister Melchiora Adoration Cortés Bueno and fourteen companions were martyred in Madrid between August 12, 1936 and February 11, 1937, and Sister Josepha Martínez Pérez and twelve companions martyred in Valencia were persecuted for being faithful to their faith and vocation as Daughters of Charity between August 18, 1936 and December 9, 1936.',
    appendixEn: SPANISH_CIVIL_WAR_MARTYRS_APPENDIX_EN,
    concludingPrayerEn:
      'God, our Father,\nyou have conformed the blessed martyrs Fortunato and his companions,\nthrough the help of the Mother of God,\nto the image of Christ, even to the shedding of their blood;\ngrant, we beseech you,\nthat through their example and intercession\nwe may be strengthened to profess our faith by words and deeds.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 20. November 27 — THE BLESSED VIRGIN MARY OF THE MIRACULOUS MEDAL (Full Office — PDF pp. 104–111)
  {
    slug: 'our-lady-miraculous-medal',
    month: 11,
    day: 27,
    titleEn: 'The Blessed Virgin Mary of the Miraculous Medal',
    bookletRankEn: 'Feast',
    commonSlug: 'DUC_MARIA',
    commonNoteEn: 'Proper Office of the CM & DC',
    kind: 'FULL_OFFICE',
    linkedSaintIds: ['saint-catherine-laboure'],
    biographyEn:
      'Today we commemorate the apparition of the Immaculate Virgin Mary granted to Saint Catherine Labouré, November 27, 1830, in the chapel of the Motherhouse of the Daughters of Charity in Paris. The Miraculous Medal of the Immaculate Virgin, from which this feast, approved July 23, 1894, by Pope Leo XIII, got its name, derives its origin from that apparition.',
    invitatoryAntiphonEn:
      'Come, let us celebrate the Immaculate Conception of the Virgin Mary; let us worship her Son, Christ the Lord.',
    benedictusAntiphonEn:
      'Through her he showed his marvels and his wonders throughout the earth.',
    magnificatAntiphonEn:
      'Hail Mary, full of grace; the Lord is with you; blessed are you among women, and blessed is the fruit of your womb, alleluia.',
    concludingPrayerEn: MIRACULOUS_MEDAL_PRAYER,
    hours: {
      MORNING_PRAYER: {
        hymn: MIRACULOUS_MEDAL_HYMN,
        psalmodySource: 'SUNDAY_WEEK_1',
        psalmodyRubric: 'Psalms and canticle for Sunday, Week I.',
        antiphons: [
          'O Mother, how pure you are; you are untouched by sin; yours was the privilege to carry God within you.',
          'The Lord God Most High has blessed you, Virgin Mary, above all the women of the earth.',
          'Sinless Virgin, let us follow joyfully in your footsteps; draw us after you in the fragrance of your holiness.',
        ],
        shortReading: {
          citation: 'see Isaiah 61:10',
          text: 'I will rejoice heartily in the LORD, my being exults in my God; For he has clothed me with garments of salvation, and wrapped me in a robe of justice, Like a bride adorns herself with her jewels.',
        },
        responsory: {
          v1: 'The God of power has given me his strength.',
          r1: 'The God of power has given me his strength.',
          v2: 'He has kept me in the way of holiness.',
          r2: 'And has given me his strength.',
          gloryResponse: 'The God of power has given me his strength.',
        },
        gospelCanticle: {
          kind: 'BENEDICTUS',
          antiphon: 'Through her he showed his marvels and his wonders throughout the earth.',
        },
        intercessions: {
          intro:
            'Let us glorify our Savior, who chose the Virgin Mary for his mother. Let us ask him:',
          response: 'May your mother intercede for us, Lord.',
          petitions: [
            {
              intention:
                'Sun of Justice, the Immaculate Virgin was the white dawn announcing your rising,',
              response: 'grant that we may always live in the light of your coming.',
            },
            {
              intention:
                'Savior of the world, by your redeeming might you preserved your mother beforehand from all stain of sin,',
              response: 'keep watch over us lest we sin.',
            },
            {
              intention:
                'You are our redeemer, who made the Immaculate Virgin Mary your purest home and a sanctuary of the Holy Spirit,',
              response: 'make us temples of your Spirit forever.',
            },
            {
              intention: 'Eternal Word, you taught your mother to choose the better part,',
              response: 'grant that in imitating her we may seek the food that brings life everlasting.',
            },
            {
              intention: 'King of kings, you lifted up your mother, body and soul, into heaven,',
              response: 'help us to fix our thoughts on things above.',
            },
          ],
        },
        concludingPrayer: MIRACULOUS_MEDAL_PRAYER,
      },
      EVENING_PRAYER_2: {
        hymn: MIRACULOUS_MEDAL_HYMN,
        psalmodySource: 'INLINE',
        inlinePsalms: [
          {
            title: 'Psalm 122',
            citation: 'Psalm 122',
            antiphonLabel: 'Ant. 1',
            antiphon: 'You are all beautiful, O Mary; in you there is no trace of original sin.',
            stanzas: PSALM_122_STANZAS,
            includeDoxology: true,
          },
          {
            title: 'Psalm 127',
            citation: 'Psalm 127',
            antiphonLabel: 'Ant. 2',
            antiphon:
              'You are the glory of Jerusalem, the joy of Israel; you are the fairest honor of our race.',
            stanzas: PSALM_127_STANZAS,
            includeDoxology: true,
          },
          {
            title: 'Canticle – Revelation 15:3b-4',
            citation: 'Revelation 15:3b-4',
            antiphonLabel: 'Ant. 3',
            antiphon:
              'The robe you wear is white as spotless snow; your face is radiant like the sun.',
            stanzas: CANTICLE_REVELATION_15_3B_4_STANZAS,
            includeDoxology: true,
          },
        ],
        shortReading: {
          citation: '1 Corinthians 13:4-7',
          text: 'Love is patient, love is kind. It is not jealous, love is not pompous, it is not inflated, it is not rude, it does not seek its own interests, it is not quick-tempered, it does not brood over injury, it does not rejoice over wrongdoing but rejoices with the truth. It bears all things, believes all things, hopes all things, endures all things.',
        },
        responsory: {
          v1: 'Happy the man who considers the poor and the weak. The Lord will save him in the day of evil.',
          r1: 'Happy the man who considers the poor and the weak. The Lord will save him in the day of evil.',
          v2: 'The Lord will make him happy in the land.',
          r2: 'The Lord will save him in the day of evil.',
          gloryResponse:
            'Happy the man who considers the poor and the weak. The Lord will save him in the day of evil.',
        },
        gospelCanticle: {
          kind: 'MAGNIFICAT',
          antiphon:
            'Hail Mary, full of grace; the Lord is with you; blessed are you among women, and blessed is the fruit of your womb, alleluia.',
        },
        intercessions: {
          intro:
            "Let us praise God our almighty Father, who wished that Mary, his Son's mother, be celebrated by each generation. Now in need, we ask:",
          response: 'Mary, full of grace, intercede for us.',
          petitions: [
            {
              intention:
                'O God, worker of miracles, you made the Immaculate Virgin Mary share, body and soul, in your Son’s glory in heaven,',
              response: 'direct the hearts of your children to that same glory.',
            },
            {
              intention:
                'You made Mary our mother. Through her intercession, grant strength to the weak, comfort to the sorrowing, pardon to sinners,',
              response: 'salvation and peace to all.',
            },
            {
              intention: 'You made Mary the mother of mercy,',
              response: 'may all who are faced with trials feel her motherly love.',
            },
            {
              intention: 'You made Mary open to your word and faithful as your servant.',
              response: 'through her intercession make us servants and true followers of your Son.',
            },
            {
              intention: 'You crowned Mary queen of heaven,',
              response: 'may all the dead rejoice in your kingdom with the saints for ever.',
            },
          ],
        },
        concludingPrayer: MIRACULOUS_MEDAL_PRAYER,
      },
    },
  },

  // 21. November 28 — Saint Catherine Labouré (PDF p. 112)
  {
    slug: 'st-catherine-laboure',
    month: 11,
    day: 28,
    titleEn: 'Saint Catherine Labouré, Virgin',
    bookletRankEn: 'Memorial',
    commonSlug: 'THANH_TRINH_NU',
    commonNoteEn: 'Common of Virgins (Religious)',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: ['saint-catherine-laboure'],
    biographyEn:
      'Zoé Labouré was born in the town of Fains-les-Moutiers, May 2, 1806, and was admitted to the Daughters of Charity of Saint Vincent de Paul, under the name of Sister Catherine, April 21, 1830. Although favored with an apparition of the Immaculate Virgin and with other graces, she devoted her life to the service of the poor in humility and silence. She died, December 31, 1876, was beatified May 28, 1933, and canonized, July 26, 1947.',
    concludingPrayerEn:
      'O God, who refreshed Saint Catherine, virgin,\nby intimate conversation with the Mother of your Son,\nand who taught her how to hand over with joyful humility\nher life hidden with Christ to the service of the poor;\ngrant that we who honor her memory\nmay recognize at all times your image in the needy,\nso that, as we serve them in simplicity of heart,\nwe may be, in the world, true witnesses of your love.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },

  // 22. December 10 — Blessed Marco Antonio Durando (PDF p. 113)
  {
    slug: 'bl-marco-antonio-durando',
    month: 12,
    day: 10,
    titleEn: 'Blessed Marco Antonio Durando, Priest',
    bookletRankEn: 'Optional Memorial',
    commonSlug: 'THANH_MUC_TU',
    commonNoteEn: 'Common of Pastors',
    kind: 'MEMORIAL_PROPER',
    linkedSaintIds: ['blessed-marco-antonio-durando'],
    biographyEn:
      'Born in Mondovì in 1801, he entered the Congregation of the Mission and was ordained a priest. He was distinguished for his balanced and tireless zeal, especially in the preaching of missions to the people, and for his prudence and experience in serving as a spiritual guide to the clergy and the laity. He encouraged the growth of the Daughters of Charity in Italy and in 1865 founded the “Daughters of the Passion of Jesus the Nazorean,” later called simply “Nazarene Sisters.” As their own proper charism he gave them devotion to the Passion of Jesus Christ, and entrusted to them the assistance of the sick in their homes by day and night, as well as abandoned youth. He died in Turin on 10 December 1880.',
    concludingPrayerEn:
      'O God, who sanctified the priest, Blessed Marco Antonio\nthrough the contemplation of the Lord’s Passion\nand made him radiant with the gift of counsel\nand with love of the poor and the sick,\ngrant that, by his intercession and example,\nwe may be faithful to the teachings of the Gospel,\nso as to love you as your sons and daughters.\n\nThrough our Lord Jesus Christ, your Son,\nwho lives and reigns with you\nin the unity of the Holy Spirit,\none God, for ever and ever.',
  },
];

export const VINCENTIAN_PROPERS_EN_BY_SLUG: Readonly<Record<string, VincentianProperEnRecord>> =
  Object.fromEntries(VINCENTIAN_PROPERS_EN_LIST.map((entry) => [entry.slug, entry]));

export function getVincentianProperEnBySlug(
  slug: string | null | undefined
): VincentianProperEnRecord | null {
  if (!slug) return null;
  return VINCENTIAN_PROPERS_EN_BY_SLUG[slug.trim()] ?? null;
}

/**
 * Returns the primary English Vincentian Proper record for a given `SaintProfile.id`
 * (used to enrich English saint biographies and Missal/Office collects without altering `vi`).
 * Excludes anniversary/event records (`conversion-of-st-paul`, `translation-relics-st-vincent`,
 * `our-lady-miraculous-medal`) so each SaintProfile maps cleanly to their own feast proper.
 */
export function getVincentianProperEnBySaintId(
  saintId: string | null | undefined
): VincentianProperEnRecord | null {
  if (!saintId) return null;
  const skipSlugs = new Set([
    'conversion-of-st-paul',
    'translation-relics-st-vincent',
    'our-lady-miraculous-medal',
  ]);
  for (const record of VINCENTIAN_PROPERS_EN_LIST) {
    if (skipSlugs.has(record.slug)) continue;
    if (record.linkedSaintIds.includes(saintId)) {
      return record;
    }
  }
  return null;
}
