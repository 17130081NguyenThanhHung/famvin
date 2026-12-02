import type { LiturgicalHourType } from '../types/liturgy';
import type { InvitatoryPsalmId } from '../data/invitatory-psalms';
import type { ComplineHymnId } from '../data/hour-supplements';

export type ShareDeepLinkTarget =
  | {
      kind: 'HOUR';
      dateISO: string;
      hour: LiturgicalHourType;
      branchCode?: string;
      lang?: string;
      invitatoryPsalm?: InvitatoryPsalmId;
      complineHymn?: ComplineHymnId;
      sectionId?: string;
    }
  | {
      kind: 'MASS';
      dateISO: string;
      mode?: 'PROPER' | 'SEASONAL';
      branchCode?: string;
      lang?: string;
      readingId?: string;
    }
  | {
      kind: 'PRAYER';
      prayerSlug: string;
      lang?: string;
    };

export interface SharePayload {
  title: string;
  text: string;
  url: string;
}

export interface ShareExecutionResult {
  outcome: 'shared' | 'copied' | 'cancelled' | 'failed';
  url: string;
}

const VALID_HOURS = new Set<LiturgicalHourType>([
  'OFFICE_OF_READINGS',
  'MORNING_PRAYER',
  'MIDDAY_TERCE',
  'MIDDAY_SEXT',
  'MIDDAY_NONE',
  'EVENING_PRAYER_1',
  'EVENING_PRAYER_2',
  'NIGHT_PRAYER',
]);

const VALID_PSALMS = new Set<InvitatoryPsalmId>(['94', '99', '66', '23']);
const VALID_COMPLINE_HYMNS = new Set<ComplineHymnId>(['1', '2', 'easter']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Builds an absolute or relative shareable deep-link URL for specific liturgical content. */
export function buildShareDeepLink(
  target: ShareDeepLinkTarget,
  origin?: string
): string {
  const params = new URLSearchParams();

  if (target.kind === 'HOUR') {
    params.set('view', 'liturgy');
    params.set('tab', 'hours');
    if (ISO_DATE_RE.test(target.dateISO)) {
      params.set('date', target.dateISO);
    }
    params.set('hour', target.hour);
    if (target.branchCode) params.set('branch', target.branchCode);
    if (target.lang) params.set('lang', target.lang);
    if (target.invitatoryPsalm && VALID_PSALMS.has(target.invitatoryPsalm)) {
      params.set('psalm', target.invitatoryPsalm);
    }
    if (target.complineHymn && VALID_COMPLINE_HYMNS.has(target.complineHymn)) {
      params.set('hymn', target.complineHymn);
    }
    if (target.sectionId) params.set('section', target.sectionId);
  } else if (target.kind === 'MASS') {
    params.set('view', 'liturgy');
    params.set('tab', 'mass');
    if (ISO_DATE_RE.test(target.dateISO)) {
      params.set('date', target.dateISO);
    }
    if (target.mode) params.set('mode', target.mode);
    if (target.branchCode) params.set('branch', target.branchCode);
    if (target.lang) params.set('lang', target.lang);
    if (target.readingId) params.set('reading', target.readingId);
  } else {
    params.set('view', 'prayers');
    params.set('prayer', target.prayerSlug);
    if (target.lang) params.set('lang', target.lang);
  }

  const base =
    origin !== undefined
      ? origin.replace(/\/+$/, '')
      : typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname.replace(/\/+$/, '')}`
        : '';

  return `${base}/?${params.toString()}`;
}

/** Parses URL query string into a validated ShareDeepLinkTarget (also handles legacy ?open= links). */
export function parseShareDeepLink(search: string): ShareDeepLinkTarget | null {
  const params = new URLSearchParams(search);

  // Legacy notification shortcut params (?open=morning-prayer / ?open=mass-readings)
  const openShortcut = params.get('open');
  if (openShortcut === 'morning-prayer') {
    return {
      kind: 'HOUR',
      dateISO: '',
      hour: 'MORNING_PRAYER',
    };
  }
  if (openShortcut === 'mass-readings') {
    return {
      kind: 'MASS',
      dateISO: '',
    };
  }

  const view = params.get('view');
  const lang = params.get('lang')?.trim() || undefined;
  const branchCode = params.get('branch')?.trim() || undefined;

  if (view === 'prayers') {
    const prayerSlug = params.get('prayer')?.trim();
    if (!prayerSlug) return null;
    return {
      kind: 'PRAYER',
      prayerSlug,
      lang,
    };
  }

  if (view === 'liturgy') {
    const tab = params.get('tab');
    const rawDate = params.get('date')?.trim() ?? '';
    const dateISO = ISO_DATE_RE.test(rawDate) ? rawDate : '';

    if (tab === 'mass') {
      const rawMode = params.get('mode');
      const mode =
        rawMode === 'PROPER' || rawMode === 'SEASONAL' ? rawMode : undefined;
      const readingId = params.get('reading')?.trim() || undefined;
      return {
        kind: 'MASS',
        dateISO,
        mode,
        branchCode,
        lang,
        readingId,
      };
    }

    if (tab === 'hours') {
      const rawHour = params.get('hour') as LiturgicalHourType | null;
      if (!rawHour || !VALID_HOURS.has(rawHour)) return null;
      const rawPsalm = params.get('psalm') as InvitatoryPsalmId | null;
      const rawHymn = params.get('hymn') as ComplineHymnId | null;
      const sectionId = params.get('section')?.trim() || undefined;
      return {
        kind: 'HOUR',
        dateISO,
        hour: rawHour,
        branchCode,
        lang,
        invitatoryPsalm:
          rawPsalm && VALID_PSALMS.has(rawPsalm) ? rawPsalm : undefined,
        complineHymn:
          rawHymn && VALID_COMPLINE_HYMNS.has(rawHymn) ? rawHymn : undefined,
        sectionId,
      };
    }
  }

  return null;
}

/** Builds clean Share API payload (title, text, url) for the current liturgical content. */
export function buildSharePayload(params: {
  target: ShareDeepLinkTarget;
  title: string;
  subtitle?: string;
  excerpt?: string;
  origin?: string;
}): SharePayload {
  const url = buildShareDeepLink(params.target, params.origin);
  const cleanTitle = params.title.trim();
  const cleanExcerpt = params.excerpt?.replace(/\s+/g, ' ').trim();
  const shortExcerpt =
    cleanExcerpt && cleanExcerpt.length > 160
      ? `${cleanExcerpt.slice(0, 157)}…`
      : cleanExcerpt;

  const textParts = [params.subtitle?.trim(), shortExcerpt].filter(Boolean);
  return {
    title: cleanTitle,
    text: textParts.length > 0 ? textParts.join(' — ') : cleanTitle,
    url,
  };
}

/** Copies a string to clipboard using Clipboard API with a hidden textarea fallback. */
async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Shares liturgical content via the native Web Share API (`navigator.share`),
 * gracefully falling back to copying the deep link to the clipboard when native
 * sharing is unavailable or blocked (e.g., desktop browsers or embedded iframes).
 */
export async function shareLiturgicalContent(
  payload: SharePayload,
  nav: Pick<Navigator, 'share' | 'clipboard'> | undefined =
    typeof navigator !== 'undefined' ? navigator : undefined
): Promise<ShareExecutionResult> {
  if (nav && typeof nav.share === 'function') {
    try {
      await nav.share({
        title: payload.title,
        text: payload.text,
        url: payload.url,
      });
      return { outcome: 'shared', url: payload.url };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { outcome: 'cancelled', url: payload.url };
      }
      // Non-abort error (e.g. iframe policy or desktop unsupported target) -> fall back to copy
    }
  }

  const copied = await copyTextToClipboard(payload.url);
  return {
    outcome: copied ? 'copied' : 'failed',
    url: payload.url,
  };
}
