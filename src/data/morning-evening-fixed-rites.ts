/**
 * Fixed Liturgical Rites for Morning Prayer (Kinh Sáng) and Evening Prayer (Kinh Chiều)
 * per the official Vietnamese 'Các Giờ Kinh Phụng Vụ' (Ủy ban Phụng tự — HĐGM Việt Nam):
 *
 * 1. KINH LẠY CHA (Our Father) — placed strictly between Lời cầu (Intercessions) and
 *    Lời nguyện (Concluding Collect), collapsed by default with an on-demand full-text toggle.
 * 2. KẾT THÚC (Concluding Rite / Dismissal) — placed at the very end after Lời nguyện
 *    (and after any Commemoration Collect), with a 1-tap interactive selector between:
 *    - Option 1 (default): Chủ sự là linh mục hoặc phó tế (Ordained minister)
 *    - Option 2: Chủ sự không phải là linh mục hoặc phó tế (Lay presider / individual)
 */

import type { HourSectionItem, LiturgicalHourType } from '../types/liturgy';

export type PresiderRoleOption = 'ordained' | 'lay';

export const PRESIDER_ROLE_STORAGE_KEY = 'vincentian_liturgy_presider_role_v1';
export const DEFAULT_PRESIDER_ROLE: PresiderRoleOption = 'ordained';

export const OUR_FATHER_SECTION_ID = 'fixed-rite-our-father';
export const CLOSING_RITE_SECTION_ID = 'fixed-rite-closing';

export interface ClosingDialogueLine {
  speaker: 'presider' | 'congregation';
  speakerLabel: string;
  text: string;
}

export interface OurFatherLocaleContent {
  heading: string;
  rubric: string;
  expandLabel: string;
  collapseLabel: string;
  stanzas: string[][];
}

export interface ClosingRiteLocaleContent {
  heading: string;
  orSeparator: string;
  tabLabels: Record<PresiderRoleOption, string>;
  tabDescriptions: Record<PresiderRoleOption, string>;
  linesByRole: Record<PresiderRoleOption, ClosingDialogueLine[]>;
}

/**
 * Returns true for Morning Prayer (Kinh Sáng) and Evening Prayer I & II (Kinh Chiều I & II),
 * the canonical Liturgy of the Hours offices that include Kinh Lạy Cha and the 2-mode Kết thúc.
 */
export function isMorningOrEveningHour(
  hour: LiturgicalHourType | string | undefined | null
): boolean {
  return (
    hour === 'MORNING_PRAYER' ||
    hour === 'EVENING_PRAYER_1' ||
    hour === 'EVENING_PRAYER_2'
  );
}

export function loadPresiderRole(
  storage?: Pick<Storage, 'getItem'> | null
): PresiderRoleOption {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return DEFAULT_PRESIDER_ROLE;
  try {
    const raw = target.getItem(PRESIDER_ROLE_STORAGE_KEY)?.trim();
    if (raw === 'ordained' || raw === 'lay') return raw;
    return DEFAULT_PRESIDER_ROLE;
  } catch {
    return DEFAULT_PRESIDER_ROLE;
  }
}

export function savePresiderRole(
  role: PresiderRoleOption,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return;
  try {
    target.setItem(PRESIDER_ROLE_STORAGE_KEY, role);
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export const OUR_FATHER_CONTENT_BY_LANG: Record<string, OurFatherLocaleContent> = {
  vi: {
    heading: 'KINH LẠY CHA',
    rubric: 'mọi người cùng đọc.',
    expandLabel: 'Xem toàn văn',
    collapseLabel: 'Thu gọn',
    stanzas: [
      [
        'Lạy Cha chúng con ở trên trời,',
        'chúng con nguyện danh Cha cả sáng,',
        'nước Cha trị đến,',
        'ý Cha thể hiện dưới đất cũng như trên trời.',
      ],
      [
        'Xin Cha cho chúng con hôm nay lương thực hằng ngày,',
        'và tha nợ chúng con,',
        'như chúng con cũng tha kẻ có nợ chúng con.',
        'Xin chớ để chúng con sa chước cám dỗ,',
        'nhưng cứu chúng con cho khỏi sự dữ. A-men.',
      ],
    ],
  },
  en: {
    heading: 'OUR FATHER',
    rubric: 'all pray together.',
    expandLabel: 'View full text',
    collapseLabel: 'Hide text',
    stanzas: [
      [
        'Our Father, who art in heaven,',
        'hallowed be thy name;',
        'thy kingdom come;',
        'thy will be done on earth as it is in heaven.',
      ],
      [
        'Give us this day our daily bread;',
        'and forgive us our trespasses',
        'as we forgive those who trespass against us;',
        'and lead us not into temptation,',
        'but deliver us from evil. Amen.',
      ],
    ],
  },
  fr: {
    heading: 'NOTRE PÈRE',
    rubric: 'tous ensemble.',
    expandLabel: 'Voir le texte complet',
    collapseLabel: 'Réduire',
    stanzas: [
      [
        'Notre Père, qui es aux cieux,',
        'que ton nom soit sanctifié,',
        'que ton règne vienne,',
        'que ta volonté soit faite sur la terre comme au ciel.',
      ],
      [
        'Donne-nous aujourd’hui notre pain de ce jour.',
        'Pardonne-nous nos offenses,',
        'comme nous pardonnons aussi à ceux qui nous ont offensés.',
        'Et ne nous laisse pas entrer en tentation,',
        'mais délivre-nous du Mal. Amen.',
      ],
    ],
  },
  es: {
    heading: 'PADRE NUESTRO',
    rubric: 'todos juntos.',
    expandLabel: 'Ver texto completo',
    collapseLabel: 'Ocultar',
    stanzas: [
      [
        'Padre nuestro, que estás en el cielo,',
        'santificado sea tu Nombre;',
        'venga a nosotros tu reino;',
        'hágase tu voluntad en la tierra como en el cielo.',
      ],
      [
        'Danos hoy nuestro pan de cada día;',
        'perdona nuestras ofensas,',
        'como también nosotros perdonamos a los que nos ofenden;',
        'no nos dejes caer en la tentación,',
        'y líbranos del mal. Amén.',
      ],
    ],
  },
  it: {
    heading: 'PADRE NOSTRO',
    rubric: 'tutti insieme.',
    expandLabel: 'Mostra testo completo',
    collapseLabel: 'Nascondi',
    stanzas: [
      [
        'Padre nostro, che sei nei cieli,',
        'sia santificato il tuo nome,',
        'venga il tuo regno,',
        'sia fatta la tua volontà, come in cielo così in terra.',
      ],
      [
        'Dacci oggi il nostro pane quotidiano,',
        'e rimetti a noi i nostri debiti',
        'come anche noi li rimettiamo ai nostri debitori,',
        'e non abbandonarci alla tentazione,',
        'ma liberaci dal male. Amen.',
      ],
    ],
  },
};

export const CLOSING_RITE_CONTENT_BY_LANG: Record<string, ClosingRiteLocaleContent> = {
  vi: {
    heading: 'KẾT THÚC',
    orSeparator: 'HOẶC',
    tabLabels: {
      ordained: 'Mẫu 1',
      lay: 'Mẫu 2',
    },
    tabDescriptions: {
      ordained: 'Chủ sự là linh mục hoặc phó tế',
      lay: 'Chủ sự không phải là linh mục hoặc phó tế',
    },
    linesByRole: {
      ordained: [
        {
          speaker: 'presider',
          speakerLabel: 'Chủ sự',
          text: 'Chúa ở cùng anh (chị) em.',
        },
        {
          speaker: 'congregation',
          speakerLabel: 'Cộng đoàn',
          text: 'Và ở cùng cha.',
        },
        {
          speaker: 'presider',
          speakerLabel: 'Chủ sự',
          text: 'Xin Thiên Chúa toàn năng / là Chúa Cha và Chúa Con, / và Chúa Thánh Thần / ban phúc lành cho anh (chị) em.',
        },
        {
          speaker: 'congregation',
          speakerLabel: 'Cộng đoàn',
          text: 'A-men.',
        },
        {
          speaker: 'presider',
          speakerLabel: 'Chủ sự',
          text: 'Chúc anh (chị) em ra về bình an.',
        },
        {
          speaker: 'congregation',
          speakerLabel: 'Cộng đoàn',
          text: 'Tạ ơn Chúa.',
        },
      ],
      lay: [
        {
          speaker: 'presider',
          speakerLabel: 'Chủ sự',
          text: 'Xin Thiên Chúa toàn năng / ban phúc lành cho tất cả chúng ta, / xin Người che chở chúng ta khỏi mọi sự dữ, / và dẫn đưa chúng ta đến cuộc sống muôn đời.',
        },
        {
          speaker: 'congregation',
          speakerLabel: 'Cộng đoàn',
          text: 'A-men.',
        },
        {
          speaker: 'presider',
          speakerLabel: 'Chủ sự',
          text: 'Chúc anh (chị) em ra về bình an.',
        },
        {
          speaker: 'congregation',
          speakerLabel: 'Cộng đoàn',
          text: 'Tạ ơn Chúa.',
        },
      ],
    },
  },
  en: {
    heading: 'CONCLUSION',
    orSeparator: 'OR',
    tabLabels: {
      ordained: 'Form 1',
      lay: 'Form 2',
    },
    tabDescriptions: {
      ordained: 'Priest or Deacon presiding',
      lay: 'Without a Priest or Deacon',
    },
    linesByRole: {
      ordained: [
        { speaker: 'presider', speakerLabel: 'Presider', text: 'The Lord be with you.' },
        { speaker: 'congregation', speakerLabel: 'People', text: 'And with your spirit.' },
        {
          speaker: 'presider',
          speakerLabel: 'Presider',
          text: 'May almighty God bless you, / the Father, and the Son, / and the Holy Spirit.',
        },
        { speaker: 'congregation', speakerLabel: 'People', text: 'Amen.' },
        { speaker: 'presider', speakerLabel: 'Presider', text: 'Go in peace.' },
        { speaker: 'congregation', speakerLabel: 'People', text: 'Thanks be to God.' },
      ],
      lay: [
        {
          speaker: 'presider',
          speakerLabel: 'Presider',
          text: 'May the Lord bless us, / protect us from all evil, / and bring us to everlasting life.',
        },
        { speaker: 'congregation', speakerLabel: 'People', text: 'Amen.' },
        { speaker: 'presider', speakerLabel: 'Presider', text: 'Go in peace.' },
        { speaker: 'congregation', speakerLabel: 'People', text: 'Thanks be to God.' },
      ],
    },
  },
  fr: {
    heading: 'CONCLUSION',
    orSeparator: 'OU',
    tabLabels: {
      ordained: 'Formule 1',
      lay: 'Formule 2',
    },
    tabDescriptions: {
      ordained: 'Présidé par un prêtre ou un diacre',
      lay: 'En l’absence de prêtre ou de diacre',
    },
    linesByRole: {
      ordained: [
        { speaker: 'presider', speakerLabel: 'Président', text: 'Le Seigneur soit avec vous.' },
        { speaker: 'congregation', speakerLabel: 'Assemblée', text: 'Et avec votre esprit.' },
        {
          speaker: 'presider',
          speakerLabel: 'Président',
          text: 'Que Dieu tout-puissant vous bénisse, / le Père, et le Fils, / et le Saint-Esprit.',
        },
        { speaker: 'congregation', speakerLabel: 'Assemblée', text: 'Amen.' },
        { speaker: 'presider', speakerLabel: 'Président', text: 'Allez dans la paix du Christ.' },
        { speaker: 'congregation', speakerLabel: 'Assemblée', text: 'Nous rendons grâce à Dieu.' },
      ],
      lay: [
        {
          speaker: 'presider',
          speakerLabel: 'Président',
          text: 'Que le Seigneur nous bénisse, / qu’il nous garde de tout mal, / et nous conduise à la vie éternelle.',
        },
        { speaker: 'congregation', speakerLabel: 'Assemblée', text: 'Amen.' },
        { speaker: 'presider', speakerLabel: 'Président', text: 'Allez dans la paix du Christ.' },
        { speaker: 'congregation', speakerLabel: 'Assemblée', text: 'Nous rendons grâce à Dieu.' },
      ],
    },
  },
  es: {
    heading: 'CONCLUSIÓN',
    orSeparator: 'O',
    tabLabels: {
      ordained: 'Fórmula 1',
      lay: 'Fórmula 2',
    },
    tabDescriptions: {
      ordained: 'Si preside un sacerdote o diácono',
      lay: 'En ausencia de sacerdote o diácono',
    },
    linesByRole: {
      ordained: [
        { speaker: 'presider', speakerLabel: 'Presidente', text: 'El Señor esté con vosotros.' },
        { speaker: 'congregation', speakerLabel: 'Asamblea', text: 'Y con tu espíritu.' },
        {
          speaker: 'presider',
          speakerLabel: 'Presidente',
          text: 'La bendición de Dios todopoderoso, / Padre, Hijo y Espíritu Santo, / descienda sobre vosotros.',
        },
        { speaker: 'congregation', speakerLabel: 'Asamblea', text: 'Amén.' },
        { speaker: 'presider', speakerLabel: 'Presidente', text: 'Podéis ir en paz.' },
        { speaker: 'congregation', speakerLabel: 'Asamblea', text: 'Demos gracias a Dios.' },
      ],
      lay: [
        {
          speaker: 'presider',
          speakerLabel: 'Presidente',
          text: 'El Señor nos bendiga, / nos guarde de todo mal / y nos lleve a la vida eterna.',
        },
        { speaker: 'congregation', speakerLabel: 'Asamblea', text: 'Amén.' },
        { speaker: 'presider', speakerLabel: 'Presidente', text: 'Podéis ir en paz.' },
        { speaker: 'congregation', speakerLabel: 'Asamblea', text: 'Demos gracias a Dios.' },
      ],
    },
  },
  it: {
    heading: 'CONCLUSIONE',
    orSeparator: 'OPPURE',
    tabLabels: {
      ordained: 'Formula 1',
      lay: 'Formula 2',
    },
    tabDescriptions: {
      ordained: 'Presiede un sacerdote o un diacono',
      lay: 'In assenza di sacerdote o diacono',
    },
    linesByRole: {
      ordained: [
        { speaker: 'presider', speakerLabel: 'Presidente', text: 'Il Signore sia con voi.' },
        { speaker: 'congregation', speakerLabel: 'Assemblea', text: 'E con il tuo spirito.' },
        {
          speaker: 'presider',
          speakerLabel: 'Presidente',
          text: 'Vi benedica Dio onnipotente, / Padre e Figlio / e Spirito Santo.',
        },
        { speaker: 'congregation', speakerLabel: 'Assemblea', text: 'Amen.' },
        { speaker: 'presider', speakerLabel: 'Presidente', text: 'Andate in pace.' },
        { speaker: 'congregation', speakerLabel: 'Assemblea', text: 'Rendiamo grazie a Dio.' },
      ],
      lay: [
        {
          speaker: 'presider',
          speakerLabel: 'Presidente',
          text: 'Il Signore ci benedica, / ci preservi da ogni male / e ci conduca alla vita eterna.',
        },
        { speaker: 'congregation', speakerLabel: 'Assemblea', text: 'Amen.' },
        { speaker: 'presider', speakerLabel: 'Presidente', text: 'Andate in pace.' },
        { speaker: 'congregation', speakerLabel: 'Assemblea', text: 'Rendiamo grazie a Dio.' },
      ],
    },
  },
};

export function getOurFatherContent(lang: string): OurFatherLocaleContent {
  return OUR_FATHER_CONTENT_BY_LANG[lang] ?? OUR_FATHER_CONTENT_BY_LANG.vi;
}

export function getClosingRiteContent(lang: string): ClosingRiteLocaleContent {
  return CLOSING_RITE_CONTENT_BY_LANG[lang] ?? CLOSING_RITE_CONTENT_BY_LANG.vi;
}

const CLOSING_SECTION_TITLE_RE =
  /^\*?(?:Kết\s+thúc|Conclusion|Conclusión|Conclusione|Dismissal)\b/i;
const OUR_FATHER_TITLE_RE =
  /^(?:Kinh\s+Lạy\s+Cha|Our\s+Father|(?:The\s+)?Lord['’]s\s+Prayer|Notre\s+Père|Padre\s+Nuestro|Padre\s+Nostro)\b/i;
const INTERCESSIONS_TITLE_RE =
  /^(?:Lời\s+cầu|Intercessions|Prière\s+d['’]intercession|Preces|Intercessioni)\b/i;
const PRIMARY_COLLECT_TITLE_RE =
  /^(?:Lời\s+nguyện(?!\s+Kỷ\s+niệm)|Prayer|Concluding\s+Prayer|Collect|Oraison|Oración|Orazione)\b/i;
const COLLECT_BODY_IN_MISLABELED_OUR_FATHER_RE =
  /(?:Lời\s+nguyện|Lạy\s+(?:Chúa|Thiên\s+Chúa)|Chúng\s+con\s+cầu\s+xin)/i;

function sectionPlainTitle(sec: HourSectionItem): string {
  return (sec.titleByLang?.vi ?? sec.titleByLang?.en ?? Object.values(sec.titleByLang ?? {})[0] ?? '').trim();
}

function sectionPlainText(sec: HourSectionItem): string {
  const blocks = sec.blocksByLang?.vi ?? sec.blocksByLang?.en ?? [];
  return blocks
    .map((b) => [b.text, b.leader, b.people, ...(b.lines ?? [])].filter(Boolean).join(' '))
    .join(' ');
}

function createOurFatherSectionItem(): HourSectionItem {
  return {
    id: OUR_FATHER_SECTION_ID,
    titleByLang: {
      vi: OUR_FATHER_CONTENT_BY_LANG.vi.heading,
      en: OUR_FATHER_CONTENT_BY_LANG.en.heading,
      fr: OUR_FATHER_CONTENT_BY_LANG.fr.heading,
      es: OUR_FATHER_CONTENT_BY_LANG.es.heading,
      it: OUR_FATHER_CONTENT_BY_LANG.it.heading,
    },
    blocksByLang: {
      vi: [
        {
          type: 'rubric',
          label: 'OUR_FATHER',
          text: OUR_FATHER_CONTENT_BY_LANG.vi.rubric,
        },
      ],
      en: [
        {
          type: 'rubric',
          label: 'OUR_FATHER',
          text: OUR_FATHER_CONTENT_BY_LANG.en.rubric,
        },
      ],
    },
  };
}

function createClosingRiteSectionItem(): HourSectionItem {
  return {
    id: CLOSING_RITE_SECTION_ID,
    titleByLang: {
      vi: CLOSING_RITE_CONTENT_BY_LANG.vi.heading,
      en: CLOSING_RITE_CONTENT_BY_LANG.en.heading,
      fr: CLOSING_RITE_CONTENT_BY_LANG.fr.heading,
      es: CLOSING_RITE_CONTENT_BY_LANG.es.heading,
      it: CLOSING_RITE_CONTENT_BY_LANG.it.heading,
    },
    blocksByLang: {
      vi: CLOSING_RITE_CONTENT_BY_LANG.vi.linesByRole.ordained.map((line) => ({
        type: 'paragraph' as const,
        text: `${line.speakerLabel}: ${line.text}`,
      })),
      en: CLOSING_RITE_CONTENT_BY_LANG.en.linesByRole.ordained.map((line) => ({
        type: 'paragraph' as const,
        text: `${line.speakerLabel}: ${line.text}`,
      })),
    },
  };
}

/**
 * Ensures every Morning Prayer (Kinh Sáng) and Evening Prayer (Kinh Chiều I & II) hour
 * includes the two canonical fixed liturgical blocks:
 * - `KINH LẠY CHA` strictly between `Lời cầu` (Intercessions) and `Lời nguyện` (Collect)
 * - `KẾT THÚC` (with 2 interactive presider-role modes) at the end after `Lời nguyện`
 *
 * Also cleans up stray raw PDF `Kết thúc` footers (e.g. `"Tuần II"`) and preserves
 * Collect prayers accidentally mis-titled `"Kinh Lạy Cha"` in legacy commons/sanctorale extracts.
 */
export function applyMorningEveningFixedRitesToHourItems(
  sections: HourSectionItem[],
  activeHour: LiturgicalHourType
): {
  sections: HourSectionItem[];
  ourFatherSectionId: string | null;
  closingRiteSectionId: string | null;
} {
  if (!isMorningOrEveningHour(activeHour) || !Array.isArray(sections) || sections.length === 0) {
    return {
      sections: Array.isArray(sections) ? sections : [],
      ourFatherSectionId: null,
      closingRiteSectionId: null,
    };
  }

  const cleaned: HourSectionItem[] = [];
  for (const sec of sections) {
    if (!sec) continue;
    const title = sectionPlainTitle(sec);

    // Strip any raw/legacy Kết thúc section so our upgraded 2-mode Kết thúc replaces it cleanly
    if (CLOSING_SECTION_TITLE_RE.test(title) || sec.id === CLOSING_RITE_SECTION_ID) {
      continue;
    }

    // Handle existing Kinh Lạy Cha sections:
    // - If a legacy KPV extract accidentally stored the Collect inside a "Kinh Lạy Cha" heading,
    //   re-label it as "Lời nguyện" so zero prayer text is lost.
    // - Otherwise drop the raw stub so our dedicated interactive KINH LẠY CHA block takes its place.
    if (OUR_FATHER_TITLE_RE.test(title) || sec.id === OUR_FATHER_SECTION_ID) {
      const plain = sectionPlainText(sec);
      if (plain.length > 40 && COLLECT_BODY_IN_MISLABELED_OUR_FATHER_RE.test(plain)) {
        cleaned.push({
          ...sec,
          titleByLang: {
            ...sec.titleByLang,
            vi: 'Lời nguyện',
            en: sec.titleByLang?.en && !OUR_FATHER_TITLE_RE.test(sec.titleByLang.en)
              ? sec.titleByLang.en
              : 'Concluding Prayer',
          },
        });
      }
      continue;
    }

    cleaned.push(sec);
  }

  if (cleaned.length === 0) {
    return {
      sections: [],
      ourFatherSectionId: null,
      closingRiteSectionId: null,
    };
  }

  // Insert KINH LẠY CHA between Lời cầu and Lời nguyện
  const ourFatherItem = createOurFatherSectionItem();
  const collectIdx = cleaned.findIndex((sec) => PRIMARY_COLLECT_TITLE_RE.test(sectionPlainTitle(sec)));
  const intercessionsIdx = cleaned.findIndex((sec) =>
    INTERCESSIONS_TITLE_RE.test(sectionPlainTitle(sec))
  );

  if (collectIdx >= 0) {
    cleaned.splice(collectIdx, 0, ourFatherItem);
  } else if (intercessionsIdx >= 0) {
    cleaned.splice(intercessionsIdx + 1, 0, ourFatherItem);
  } else {
    cleaned.push(ourFatherItem);
  }

  // Append interactive KẾT THÚC at the very end (after Lời nguyện and any Commemoration Collect)
  const closingItem = createClosingRiteSectionItem();
  cleaned.push(closingItem);

  return {
    sections: cleaned,
    ourFatherSectionId: OUR_FATHER_SECTION_ID,
    closingRiteSectionId: CLOSING_RITE_SECTION_ID,
  };
}
