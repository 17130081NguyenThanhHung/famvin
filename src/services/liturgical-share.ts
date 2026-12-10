import type { LiturgicalHourType } from '../types/liturgy';
import type { PrayerCategory } from '../types/heritage';
import type { InvitatoryPsalmId } from '../data/invitatory-psalms';
import type { ComplineHymnId } from '../data/hour-supplements';
import {
  buildAbsoluteAppUrl,
  buildHeritagePath,
  buildLiturgyPath,
  buildPrayersPath,
  parseAppPathname,
} from './app-router';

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
      category?: PrayerCategory;
      lang?: string;
    }
  | {
      kind: 'SAINT';
      saintSlug: string;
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

/**
 * Builds a clean, readable nested deep-link URL for liturgical hours, Mass readings,
 * Vincentian prayers, or Saint profiles. Optional extra parameters (psalm, hymn,
 * readingId, sectionId, mode) are appended as concise query params only when needed.
 */
export function buildShareDeepLink(
  target: ShareDeepLinkTarget,
  origin?: string
): string {
  let pathname = '/phung-vu';
  const params = new URLSearchParams();

  if (target.kind === 'HOUR') {
    pathname = buildLiturgyPath({
      dateISO: ISO_DATE_RE.test(target.dateISO) ? target.dateISO : null,
      subModule: 'HOURS',
      hour: target.hour,
    });
    if (target.invitatoryPsalm && VALID_PSALMS.has(target.invitatoryPsalm)) {
      params.set('psalm', target.invitatoryPsalm);
    }
    if (target.complineHymn && VALID_COMPLINE_HYMNS.has(target.complineHymn)) {
      params.set('hymn', target.complineHymn);
    }
    if (target.sectionId) params.set('section', target.sectionId);
    if (target.branchCode && target.branchCode !== 'CM') {
      params.set('branch', target.branchCode);
    }
    if (target.lang && target.lang !== 'vi') {
      params.set('lang', target.lang);
    }
  } else if (target.kind === 'MASS') {
    pathname = buildLiturgyPath({
      dateISO: ISO_DATE_RE.test(target.dateISO) ? target.dateISO : null,
      subModule: 'MASS',
    });
    if (target.mode && target.mode !== 'PROPER') params.set('mode', target.mode);
    if (target.readingId) params.set('reading', target.readingId);
    if (target.branchCode && target.branchCode !== 'CM') {
      params.set('branch', target.branchCode);
    }
    if (target.lang && target.lang !== 'vi') {
      params.set('lang', target.lang);
    }
  } else if (target.kind === 'PRAYER') {
    pathname = buildPrayersPath({
      category: target.category ?? null,
      prayerSlug: target.prayerSlug,
    });
    if (target.lang && target.lang !== 'vi') {
      params.set('lang', target.lang);
    }
  } else {
    pathname = buildHeritagePath({
      subTab: 'SAINTS',
      saintSlug: target.saintSlug,
    });
    if (target.lang && target.lang !== 'vi') {
      params.set('lang', target.lang);
    }
  }

  const query = params.toString();
  return buildAbsoluteAppUrl(query ? `${pathname}?${query}` : pathname, origin);
}

/**
 * Parses either a legacy query-string deep link (`?view=liturgy&...`, `?open=...`)
 * OR a modern nested path + optional search string into a validated ShareDeepLinkTarget.
 */
export function parseShareDeepLink(
  search: string,
  pathname: string = '/'
): ShareDeepLinkTarget | null {
  const params = new URLSearchParams(search);
  const lang = params.get('lang')?.trim() || undefined;
  const branchCode = params.get('branch')?.trim() || undefined;

  // 1. Legacy notification shortcut params (?open=morning-prayer / ?open=mass-readings)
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

  // 2. Legacy query-based deep links (?view=liturgy / ?view=prayers)
  const view = params.get('view');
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

  // 3. Modern clean nested path deep links (/phung-vu/..., /di-san/..., /kinh-nguyen/...)
  if (pathname && pathname !== '/') {
    const parsed = parseAppPathname(pathname);
    if (parsed.main === 'LITURGY') {
      if (parsed.subModule === 'MASS') {
        const rawMode = params.get('mode');
        const mode =
          rawMode === 'PROPER' || rawMode === 'SEASONAL' ? rawMode : undefined;
        const readingId = params.get('reading')?.trim() || undefined;
        return {
          kind: 'MASS',
          dateISO: parsed.dateISO ?? '',
          mode,
          branchCode,
          lang,
          readingId,
        };
      }
      if (parsed.hour) {
        const rawPsalm = params.get('psalm') as InvitatoryPsalmId | null;
        const rawHymn = params.get('hymn') as ComplineHymnId | null;
        const sectionId = params.get('section')?.trim() || undefined;
        return {
          kind: 'HOUR',
          dateISO: parsed.dateISO ?? '',
          hour: parsed.hour,
          branchCode,
          lang,
          invitatoryPsalm:
            rawPsalm && VALID_PSALMS.has(rawPsalm) ? rawPsalm : undefined,
          complineHymn:
            rawHymn && VALID_COMPLINE_HYMNS.has(rawHymn) ? rawHymn : undefined,
          sectionId,
        };
      }
    } else if (parsed.main === 'PRAYERS' && parsed.prayerSlug) {
      return {
        kind: 'PRAYER',
        prayerSlug: parsed.prayerSlug,
        category: parsed.category ?? undefined,
        lang,
      };
    } else if (parsed.main === 'HERITAGE' && parsed.saintSlug) {
      return {
        kind: 'SAINT',
        saintSlug: parsed.saintSlug,
        lang,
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
export async function copyTextToClipboard(text: string): Promise<boolean> {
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
