import type { MassReadingItem } from '../types/liturgy';

const STALE_VINCENTIAN_ENTRANCE_SUFFIX_RE =
  /\s*\((?:Lễ Riêng Gia Đình Vinh Sơn|Vincentian(?: Family)? Proper|Propre(?:\s+de\s+la\s+Famille\s+Vincentienne)?|Propio(?:\s+de\s+la\s+Familia\s+Vicenciana)?)\)\s*$/i;

const STALE_VINCENTIAN_READING_SUFFIX_RE =
  /\s*\((?:Lễ Các Thánh Vinh Sơn|Vincentian Saints)\)\s*$/i;

const PLAIN_ENTRANCE_TITLE_RE =
  /^(?:Ca Nhập Lễ|Entrance Antiphon|Antienne d[’']ouverture|Antífona de entrada|Antifona d[’']ingresso)$/i;

/**
 * Formats the section heading of a Mass Reading item cleanly according to liturgical scope:
 * - For ENTRANCE_ANTIPHON:
 *   - Shows `(Lễ Riêng Gia Đình Vinh Sơn)` ONLY when `isVincentian === true`
 *     (the selected option is genuinely a Saint/Blessed of the Vincentian Family).
 *   - For all General Roman Calendar celebrations (Sundays, Weekdays, Solemnities, Feasts, Memorials
 *     such as St. John of the Cross) and Vietnamese local feasts, renders cleanly as `Ca Nhập Lễ`
 *     without any Vincentian suffix (even if legacy cached fallback data still carries it).
 * - For FIRST_READING: strips stale `(Lễ Các Thánh Vinh Sơn)` fallback labels on non-Vincentian days.
 */
export function formatMassReadingSectionLabel(params: {
  rawLabel: string;
  partType: MassReadingItem['partType'];
  isVincentian: boolean;
  lang: string;
}): string {
  const { rawLabel, partType, isVincentian, lang } = params;
  const trimmed = (rawLabel ?? '').trim();

  if (partType === 'ENTRANCE_ANTIPHON') {
    const cleaned = trimmed.replace(STALE_VINCENTIAN_ENTRANCE_SUFFIX_RE, '').trim();
    const baseLabel =
      cleaned ||
      (lang === 'vi'
        ? 'Ca Nhập Lễ'
        : lang === 'fr'
          ? 'Antienne d’ouverture'
          : lang === 'es'
            ? 'Antífona de entrada'
            : 'Entrance Antiphon');

    if (!isVincentian) {
      return lang === 'vi' && /^Ca Nhập Lễ\b/i.test(baseLabel) ? 'Ca Nhập Lễ' : baseLabel;
    }

    // isVincentian === true: append the Vincentian Proper badge only to plain Entrance Antiphon headings
    // (preserving dedicated feast titles such as "Ca Nhập Lễ (Đại Lễ Đức Mẹ Ban Ơn)").
    if (PLAIN_ENTRANCE_TITLE_RE.test(baseLabel)) {
      if (lang === 'vi') return `${baseLabel} (Lễ Riêng Gia Đình Vinh Sơn)`;
      if (lang === 'fr') return `${baseLabel} (Propre de la Famille Vincentienne)`;
      if (lang === 'es') return `${baseLabel} (Propio de la Familia Vicenciana)`;
      return `${baseLabel} (Vincentian Family Proper)`;
    }
    return baseLabel;
  }

  if (partType === 'FIRST_READING' && !isVincentian) {
    return trimmed.replace(STALE_VINCENTIAN_READING_SUFFIX_RE, '').trim() || trimmed;
  }

  return trimmed;
}
