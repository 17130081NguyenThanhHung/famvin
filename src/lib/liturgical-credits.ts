import { loadKpvEnIndex } from './kpv-book-loader';

/**
 * Verbatim official ICEL copyright attribution matching `public/data/kpv-book-en/index.json` -> `copyrightNotice`.
 * Used as an immediate synchronous default before or if the remote JSON index resolves.
 */
export const OFFICIAL_ICEL_COPYRIGHT_NOTICE =
  'The English translation of Psalm Responses, Alleluia Verses, and Gospel Verses from Lectionary for Mass © 1969, 1981, 1997, International Commission on English in the Liturgy Corporation (ICEL); the English translation of Antiphons, Invitatories, Responsories, Intercessions, Psalm 95, the Canticle of the Lamb, Psalm Prayers, and Non-Biblical Readings from The Liturgy of the Hours © 1973, 1974, 1975, ICEL; excerpts from the English translation of The Roman Missal © 2010, ICEL. All rights reserved.';

/**
 * Loads the official ICEL copyright attribution from `public/data/kpv-book-en/index.json`
 * (`copyrightNotice`), gracefully falling back to the verbatim bundled notice if unavailable.
 */
export async function loadIcelCopyrightNotice(): Promise<string> {
  try {
    const index = await loadKpvEnIndex();
    if (typeof index.copyrightNotice === 'string' && index.copyrightNotice.trim().length > 0) {
      return index.copyrightNotice.trim();
    }
  } catch {
    // Graceful fallback to verbatim bundled notice when offline or index unavailable
  }
  return OFFICIAL_ICEL_COPYRIGHT_NOTICE;
}

export type CreditsSectionOrder = 'icel-first' | 'sources-first';

/**
 * In English (and non-Vietnamese) UI modes, ICEL copyright attribution is prioritized first;
 * in Vietnamese UI mode, Vietnamese & Vincentian Family sources come first with ICEL presented
 * neatly as its own dedicated English-edition section.
 */
export function getCreditsSectionOrder(lang: string): CreditsSectionOrder {
  return lang === 'vi' ? 'sources-first' : 'icel-first';
}
