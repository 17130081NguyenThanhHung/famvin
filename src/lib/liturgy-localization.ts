import type { StructuredLiturgyBlock } from '../types/liturgy';

/**
 * Translates Vietnamese KPV liturgical hour section headings into the selected UI language
 * when the underlying hour JSON only provides Vietnamese (`vi`) headings.
 */
export function localizeLiturgySectionTitle(rawTitle: string, lang: string): string {
  const trimmed = (rawTitle ?? '').trim();
  if (!trimmed || lang === 'vi') return trimmed;

  const isEn = lang === 'en';
  const isFr = lang === 'fr';
  const isEs = lang === 'es';
  const isIt = lang === 'it';

  const pick = (en: string, fr: string, es: string, it: string): string => {
    if (isFr) return fr;
    if (isEs) return es;
    if (isIt) return it;
    return isEn ? en : en;
  };

  // Exact or prefix-based KPV liturgical headings
  if (/^giáo\s*đầu\b/i.test(trimmed)) {
    return pick('Introduction', 'Introduction', 'Invocación inicial', 'Introduzione');
  }
  if (/^thánh\s*thi(?:\s*·\s*(.+))?$/i.test(trimmed)) {
    const sub = trimmed.replace(/^thánh\s*thi(?:\s*·\s*)?/i, '').trim();
    const base = pick('Hymn', 'Hymne', 'Himno', 'Inno');
    if (!sub) return base;
    const translatedSub = sub
      .replace(/^Giờ\s+Ba$/i, pick('Midmorning (Terce)', 'Tierce', 'Tercia', 'Ora Terza'))
      .replace(/^Giờ\s+Sáu$/i, pick('Midday (Sext)', 'Sexte', 'Sexta', 'Ora Sesta'))
      .replace(/^Giờ\s+Chín$/i, pick('Midafternoon (None)', 'None', 'Nona', 'Ora Nona'));
    return `${base} · ${translatedSub}`;
  }
  if (/^ca\s*vịnh\s*·\s*(.+)$/i.test(trimmed)) {
    const rest = trimmed.replace(/^ca\s*vịnh\s*·\s*/i, '').trim();
    return `${pick('Psalmody', 'Psalmodie', 'Salmodia', 'Salmodia')} · ${localizeScripturePrefix(rest, lang)}`;
  }
  if (/^ca\s*vịnh$/i.test(trimmed)) {
    return pick('Psalmody', 'Psalmodie', 'Salmodia', 'Salmodia');
  }
  if (/^thánh\s*vịnh\s+(?:tv\s*)?(.+)$/i.test(trimmed)) {
    const rest = trimmed.replace(/^thánh\s*vịnh\s+(?:tv\s*)?/i, '').trim();
    return `${pick('Psalm', 'Psaume', 'Salmo', 'Salmo')} ${rest}`;
  }
  if (/^tv\s+(\d+.*)$/i.test(trimmed)) {
    const rest = trimmed.replace(/^tv\s+/i, '').trim();
    return `${pick('Psalm', 'Psaume', 'Salmo', 'Salmo')} ${rest}`;
  }
  if (/^tc\s+tin\s+mừng\b/i.test(trimmed)) {
    return pick(
      'Gospel Canticle Antiphon',
      'Antienne du Cantique évangélique',
      'Antífona del Cántico evangélico',
      'Antifona al Cantico evangelico'
    );
  }
  if (/^thánh\s*ca\s*tin\s*mừng.*chúc\s*tụng/i.test(trimmed) || /benedictus/i.test(trimmed)) {
    return pick(
      'Canticle of Zechariah (Benedictus)',
      'Cantique de Zacharie (Benedictus)',
      'Cántico de Zacarías (Benedictus)',
      'Cantico di Zaccaria (Benedictus)'
    );
  }
  if (/^thánh\s*ca\s*tin\s*mừng.*linh\s*hồn\s*tôi/i.test(trimmed) || /magnificat/i.test(trimmed)) {
    return pick(
      'Canticle of Mary (Magnificat)',
      'Cantique de Marie (Magnificat)',
      'Cántico de María (Magnificat)',
      'Cantico di Maria (Magnificat)'
    );
  }
  if (/^thánh\s*ca\s*tin\s*mừng.*bây\s*giờ/i.test(trimmed) || /nunc\s*dimittis/i.test(trimmed)) {
    return pick(
      'Canticle of Simeon (Nunc Dimittis)',
      'Cantique de Syméon (Nunc Dimittis)',
      'Cántico de Simeón (Nunc Dimittis)',
      'Cantico di Simeone (Nunc Dimittis)'
    );
  }
  if (/^tc\s+(.+)$/i.test(trimmed)) {
    const rest = trimmed.replace(/^tc\s+/i, '').trim();
    return `${pick('Canticle', 'Cantique', 'Cántico', 'Cantico')} (${rest})`;
  }
  if (/^lời\s*chúa(?:\s*\(([^)]+)\))?$/i.test(trimmed)) {
    const match = /^lời\s*chúa(?:\s*\(([^)]+)\))?$/i.exec(trimmed);
    const base = pick('Short Reading', 'Parole de Dieu', 'Lectura breve', 'Lettura breve');
    return match?.[1] ? `${base} (${match[1]})` : base;
  }
  if (/^bài\s*đọc\s*(?:1|i)\b(.*)$/i.test(trimmed)) {
    const rest = trimmed.replace(/^bài\s*đọc\s*(?:1|i)\b/i, '').trim();
    const base = pick('First Reading', 'Première lecture', 'Primera lectura', 'Prima lettura');
    return rest ? `${base} ${rest}` : base;
  }
  if (/^bài\s*đọc\s*(?:2|ii)\b(.*)$/i.test(trimmed)) {
    const rest = trimmed.replace(/^bài\s*đọc\s*(?:2|ii)\b/i, '').trim();
    const base = pick('Second Reading', 'Seconde lecture', 'Segunda lectura', 'Seconda lettura');
    return rest ? `${base} ${rest}` : base;
  }
  if (/^xướng\s*đáp\b(.*)$/i.test(trimmed)) {
    const rest = trimmed.replace(/^xướng\s*đáp\b/i, '').trim();
    const base = pick('Responsory', 'Répons', 'Responsorio', 'Responsorio');
    return rest ? `${base} ${rest}` : base;
  }
  if (/^lời\s*cầu\b/i.test(trimmed)) {
    return pick('Intercessions', 'Intercessions', 'Preces', 'Intercessioni');
  }
  if (/^kinh\s*lạy\s*cha\b/i.test(trimmed)) {
    return pick("The Lord's Prayer", 'Notre Père', 'Padre Nuestro', 'Padre Nostro');
  }
  if (/^lời\s*nguyện\s*kỷ\s*niệm\s*·\s*(.+)$/i.test(trimmed)) {
    const saintName = trimmed.replace(/^lời\s*nguyện\s*kỷ\s*niệm\s*·\s*/i, '').trim();
    return `${pick('Commemoration Prayer', 'Oraison de commémoration', 'Oración de conmemoración', 'Orazione della commemorazione')} · ${saintName}`;
  }
  if (/^lời\s*nguyện\b/i.test(trimmed)) {
    return pick('Concluding Prayer', 'Oraison', 'Oración conclusiva', 'Orazione conclusiva');
  }
  if (/^kết\s*thúc\b/i.test(trimmed)) {
    return pick('Dismissal', 'Bénédiction et envoi', 'Conclusión', 'Conclusione');
  }
  if (/^xét\s*mình\b/i.test(trimmed)) {
    return pick(
      'Examination of Conscience',
      'Examen de conscience',
      'Examen de conciencia',
      'Esame di coscienza'
    );
  }
  if (/^kinh\s*kính\s*đức\s*mẹ\b/i.test(trimmed)) {
    return pick(
      'Marian Antiphon',
      'Antienne mariale',
      'Antífona mariana',
      'Antifona mariana'
    );
  }
  if (/^lưu\s*ý\s*về\s*bài\s*đọc\s*kinh\s*sách/i.test(trimmed)) {
    return pick(
      'Note on Office of Readings',
      'Note sur les lectures',
      'Nota sobre las lecturas',
      'Nota sulle letture'
    );
  }

  return trimmed;
}

function localizeScripturePrefix(text: string, lang: string): string {
  const psalmWord =
    lang === 'fr' ? 'Psaume' : lang === 'es' || lang === 'it' ? 'Salmo' : 'Psalm';
  const cantWord =
    lang === 'fr' ? 'Cantique' : lang === 'es' ? 'Cántico' : lang === 'it' ? 'Cantico' : 'Canticle';
  return text
    .replace(/^Tv\s+/i, `${psalmWord} `)
    .replace(/^Tc\s+/i, `${cantWord} `);
}

/**
 * Provides genuine standard English/multilingual liturgical blocks for universal invariant parts
 * (e.g. Introductory Versicle "Giáo đầu", Lord's Prayer, Glory Be) when bilingual mode is enabled
 * and no per-day translation exists in JSON. Returns null for proper texts so the UI never
 * duplicates Vietnamese into the secondary language column.
 */
export function getStandardBilingualBlocks(
  sectionTitleVi: string,
  targetLang: string,
  primaryBlocks: StructuredLiturgyBlock[]
): StructuredLiturgyBlock[] | null {
  if (targetLang !== 'en') return null;
  const title = (sectionTitleVi ?? '').trim();

  if (/^giáo\s*đầu\b/i.test(title)) {
    const primaryText = primaryBlocks
      .map((b) => `${b.leader ?? ''} ${b.people ?? ''} ${b.text ?? ''}`)
      .join(' ');
    const isInvitatoryOpen = /mở\s+miệng\s+con/i.test(primaryText);
    const hasAlleluia = /halêluia|alleluia/i.test(primaryText);
    if (isInvitatoryOpen) {
      return [
        {
          type: 'response',
          leader: 'Lord, open my lips.',
          people: 'And my mouth will proclaim your praise.',
        },
        {
          type: 'paragraph',
          text: 'Glory to the Father, and to the Son, and to the Holy Spirit: as it was in the beginning, is now, and will be for ever. Amen.',
        },
      ];
    }
    return [
      {
        type: 'response',
        leader: 'God, come to my assistance.',
        people: 'Lord, make haste to help me.',
      },
      {
        type: 'paragraph',
        text: hasAlleluia
          ? 'Glory to the Father, and to the Son, and to the Holy Spirit: as it was in the beginning, is now, and will be for ever. Amen. Alleluia.'
          : 'Glory to the Father, and to the Son, and to the Holy Spirit: as it was in the beginning, is now, and will be for ever. Amen.',
      },
    ];
  }

  if (/^kinh\s*lạy\s*cha\b/i.test(title)) {
    return [
      {
        type: 'paragraph',
        text: 'Our Father, who art in heaven, hallowed be thy name; thy kingdom come; thy will be done on earth as it is in heaven. Give us this day our daily bread; and forgive us our trespasses as we forgive those who trespass against us; and lead us not into temptation, but deliver us from evil. Amen.',
      },
    ];
  }

  if (/^kết\s*thúc\b/i.test(title)) {
    return [
      {
        type: 'response',
        leader: 'May the Lord bless us, protect us from all evil, and bring us to everlasting life.',
        people: 'Amen.',
      },
    ];
  }

  return null;
}

/**
 * Detects if secondary bilingual blocks are accidentally identical to primary blocks
 * (e.g. legacy fallback that copied Vietnamese into the English column).
 */
export function areBilingualBlocksIdentical(
  primary: StructuredLiturgyBlock[],
  secondary: StructuredLiturgyBlock[]
): boolean {
  if (!primary.length || !secondary.length) return false;
  const extract = (arr: StructuredLiturgyBlock[]) =>
    arr
      .map((b) =>
        [b.text ?? '', b.leader ?? '', b.people ?? '', ...(b.lines ?? [])].join(' ').trim()
      )
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  const p = extract(primary);
  const s = extract(secondary);
  return p.length > 12 && p === s;
}

/**
 * Concise notice displayed in the secondary column of Bilingual Mode when a proper
 * liturgical text does not yet have a genuine translation in the chosen comparison language
 * (preventing Vietnamese text from being duplicated into the English column).
 */
export function getBilingualUnavailableNotice(
  secondaryLang: string,
  primaryLang: string
): string {
  if (secondaryLang === 'en') {
    return primaryLang === 'vi'
      ? 'English liturgical text for this proper section is not yet available (Vietnamese KPV edition shown on the left).'
      : 'English translation for this section is not yet available.';
  }
  if (secondaryLang === 'fr') {
    return 'La traduction française de cette section n’est pas encore disponible.';
  }
  if (secondaryLang === 'es') {
    return 'La traducción al español de esta sección aún no está disponible.';
  }
  if (secondaryLang === 'it') {
    return 'La traduzione italiana di questa sezione non è ancora disponibile.';
  }
  return primaryLang === 'vi'
    ? 'Chưa có bản dịch đối chiếu cho phần này.'
    : 'Comparison translation for this section is not yet available.';
}

