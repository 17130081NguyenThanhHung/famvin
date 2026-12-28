import { addDaysUTC, parseISODateUTC, toISODateUTC } from '../engine/easter-calendar';
import {
  buildInstantForLocalDateTime,
  getLocalClockSnapshot,
} from '../engine/timezone-clock';
import { DEFAULT_LOGO_URL } from './branding';
import {
  loadTimezonePreference,
  resolveEffectiveTimezone,
} from './timezone-preference';

export type NotificationTargetKind = 'MORNING_PRAYER' | 'MASS_READINGS';
export type NotificationMode = 'MORNING_PRAYER' | 'MASS_READINGS' | 'BOTH';

export interface DailyNotificationSchedule {
  enabled: boolean;
  mode: NotificationMode;
  morningPrayerTime: string; // HH:MM (24h)
  massReadingsTime: string; // HH:MM (24h)
  timezone: string; // IANA timezone
  /** Map of `${localDateISO}:${target}` -> ISO timestamp when sent */
  lastSentKeys: Record<string, string>;
}

export interface ScheduledOccurrence {
  target: NotificationTargetKind;
  timeHHMM: string;
  fireAt: Date;
  delayMs: number;
  localDateISO: string;
  dedupeKey: string;
}

export interface LiturgicalNotificationPayload {
  title: string;
  body: string;
  icon: string;
  badge: string;
  tag: string;
  data: {
    url: string;
    target: NotificationTargetKind;
  };
}

export const NOTIFICATION_STORAGE_KEY = 'vincentian_daily_notifications_v1';
export const CM_LOGO_ICON_PATH = DEFAULT_LOGO_URL;
const DUE_WINDOW_MINUTES = 15;

function getDefaultNotificationTimezone(): string {
  return resolveEffectiveTimezone(loadTimezonePreference()).timeZone;
}

export function createDefaultNotificationSchedule(
  timezone = getDefaultNotificationTimezone()
): DailyNotificationSchedule {
  return {
    enabled: false,
    mode: 'MORNING_PRAYER',
    morningPrayerTime: '06:00',
    massReadingsTime: '07:00',
    timezone,
    lastSentKeys: {},
  };
}

/** Validates and parses a 24-hour HH:MM time string. */
export function parseTimeHHMM(value: string): { hour: number; minute: number } | null {
  if (typeof value !== 'string') return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  return {
    hour: Number(match[1]),
    minute: Number(match[2]),
  };
}

/** Returns active notification targets & times based on schedule mode. */
export function getActiveScheduleEntries(
  schedule: DailyNotificationSchedule
): Array<{ target: NotificationTargetKind; timeHHMM: string }> {
  if (!schedule.enabled) return [];
  const entries: Array<{ target: NotificationTargetKind; timeHHMM: string }> = [];
  if (
    (schedule.mode === 'MORNING_PRAYER' || schedule.mode === 'BOTH') &&
    parseTimeHHMM(schedule.morningPrayerTime)
  ) {
    entries.push({ target: 'MORNING_PRAYER', timeHHMM: schedule.morningPrayerTime });
  }
  if (
    (schedule.mode === 'MASS_READINGS' || schedule.mode === 'BOTH') &&
    parseTimeHHMM(schedule.massReadingsTime)
  ) {
    entries.push({ target: 'MASS_READINGS', timeHHMM: schedule.massReadingsTime });
  }
  return entries;
}

/**
 * Computes the next trigger Date for a daily HH:MM reminder in the given IANA timezone.
 * If today's scheduled time is still in the future (or now), returns today;
 * otherwise advances to tomorrow's local date.
 */
export function computeNextOccurrence(
  now: Date,
  target: NotificationTargetKind,
  timeHHMM: string,
  ianaTimezone: string,
  lastSentKeys: Record<string, string> = {}
): ScheduledOccurrence | null {
  if (!parseTimeHHMM(timeHHMM)) return null;
  const snap = getLocalClockSnapshot(now, ianaTimezone);
  const todayISO = snap.localDateISO;
  const todayKey = `${todayISO}:${target}`;
  const todayInstant = buildInstantForLocalDateTime(todayISO, timeHHMM, ianaTimezone);

  if (todayInstant.getTime() > now.getTime() && !lastSentKeys[todayKey]) {
    return {
      target,
      timeHHMM,
      fireAt: todayInstant,
      delayMs: Math.max(0, todayInstant.getTime() - now.getTime()),
      localDateISO: todayISO,
      dedupeKey: todayKey,
    };
  }

  const tomorrowISO = toISODateUTC(addDaysUTC(parseISODateUTC(todayISO), 1));
  const tomorrowInstant = buildInstantForLocalDateTime(tomorrowISO, timeHHMM, ianaTimezone);
  return {
    target,
    timeHHMM,
    fireAt: tomorrowInstant,
    delayMs: Math.max(0, tomorrowInstant.getTime() - now.getTime()),
    localDateISO: tomorrowISO,
    dedupeKey: `${tomorrowISO}:${target}`,
  };
}

/** Returns the chronologically earliest next scheduled notification occurrence. */
export function getNextScheduledOccurrence(
  schedule: DailyNotificationSchedule,
  now: Date
): ScheduledOccurrence | null {
  const entries = getActiveScheduleEntries(schedule);
  if (entries.length === 0) return null;

  const occurrences = entries
    .map((entry) =>
      computeNextOccurrence(
        now,
        entry.target,
        entry.timeHHMM,
        schedule.timezone || getDefaultNotificationTimezone(),
        schedule.lastSentKeys
      )
    )
    .filter((o): o is ScheduledOccurrence => o !== null);

  if (occurrences.length === 0) return null;
  occurrences.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
  return occurrences[0];
}

/**
 * Checks whether any enabled daily reminder is currently due (at or within DUE_WINDOW_MINUTES
 * past today's scheduled time) and has not yet been dispatched today.
 */
export function getDueReminders(
  schedule: DailyNotificationSchedule,
  now: Date,
  dueWindowMinutes = DUE_WINDOW_MINUTES
): ScheduledOccurrence[] {
  const entries = getActiveScheduleEntries(schedule);
  if (entries.length === 0) return [];

  const tz = schedule.timezone || getDefaultNotificationTimezone();
  const snap = getLocalClockSnapshot(now, tz);
  const todayISO = snap.localDateISO;
  const due: ScheduledOccurrence[] = [];

  for (const entry of entries) {
    const dedupeKey = `${todayISO}:${entry.target}`;
    if (schedule.lastSentKeys[dedupeKey]) continue;

    const targetInstant = buildInstantForLocalDateTime(todayISO, entry.timeHHMM, tz);
    const elapsedMs = now.getTime() - targetInstant.getTime();
    if (elapsedMs >= 0 && elapsedMs <= dueWindowMinutes * 60 * 1000) {
      due.push({
        target: entry.target,
        timeHHMM: entry.timeHHMM,
        fireAt: targetInstant,
        delayMs: 0,
        localDateISO: todayISO,
        dedupeKey,
      });
    }
  }

  return due;
}

/** Records a sent reminder key and prunes keys older than 14 days to keep storage tiny. */
export function markReminderSent(
  schedule: DailyNotificationSchedule,
  dedupeKey: string,
  sentAt = new Date()
): DailyNotificationSchedule {
  const entries = Object.entries(schedule.lastSentKeys);
  const cutoffMs = sentAt.getTime() - 14 * 24 * 60 * 60 * 1000;
  const pruned: Record<string, string> = {};
  for (const [k, iso] of entries) {
    const ts = Date.parse(iso);
    if (!Number.isNaN(ts) && ts >= cutoffMs) {
      pruned[k] = iso;
    }
  }
  pruned[dedupeKey] = sentAt.toISOString();
  return {
    ...schedule,
    lastSentKeys: pruned,
  };
}

/** Builds a localized notification payload with today's celebration title and deep-link target. */
export function buildNotificationPayload(params: {
  target: NotificationTargetKind;
  lang: string;
  celebrationTitle: string;
  liturgicalRankLabel?: string;
}): LiturgicalNotificationPayload {
  const { target, lang, celebrationTitle, liturgicalRankLabel } = params;
  const isMorning = target === 'MORNING_PRAYER';
  const url = isMorning ? '/?open=morning-prayer' : '/?open=mass-readings';
  const suffix = liturgicalRankLabel ? ` (${liturgicalRankLabel})` : '';

  const copyByLang: Record<string, { morningTitle: string; massTitle: string; morningBody: string; massBody: string }> = {
    vi: {
      morningTitle: 'Kinh Sáng — Phụng Vụ Vinh Sơn',
      massTitle: 'Bài Đọc Thánh Lễ — Phụng Vụ Vinh Sơn',
      morningBody: `Hôm nay: ${celebrationTitle}${suffix}. Mời bạn bước vào Giờ Kinh Sáng.`,
      massBody: `Hôm nay: ${celebrationTitle}${suffix}. Mời bạn suy niệm Các Bài Đọc Thánh Lễ.`,
    },
    en: {
      morningTitle: 'Morning Prayer — Vincentian Liturgy',
      massTitle: 'Daily Mass Readings — Vincentian Liturgy',
      morningBody: `Today: ${celebrationTitle}${suffix}. Tap to open Morning Prayer.`,
      massBody: `Today: ${celebrationTitle}${suffix}. Tap to read today’s Mass Readings.`,
    },
    fr: {
      morningTitle: 'Laudes — Liturgie Vincentienne',
      massTitle: 'Lectures de la Messe — Liturgie Vincentienne',
      morningBody: `Aujourd’hui : ${celebrationTitle}${suffix}. Ouvrir les Laudes.`,
      massBody: `Aujourd’hui : ${celebrationTitle}${suffix}. Ouvrir les Lectures de la Messe.`,
    },
    es: {
      morningTitle: 'Laudes — Liturgia Vicenciana',
      massTitle: 'Lecturas de la Misa — Liturgia Vicenciana',
      morningBody: `Hoy: ${celebrationTitle}${suffix}. Pulsa para abrir Laudes.`,
      massBody: `Hoy: ${celebrationTitle}${suffix}. Pulsa para leer las Lecturas de la Misa.`,
    },
    it: {
      morningTitle: 'Lodi Mattutine — Liturgia Vincenziana',
      massTitle: 'Letture della Messa — Liturgia Vincenziana',
      morningBody: `Oggi: ${celebrationTitle}${suffix}. Tocca per aprire le Lodi.`,
      massBody: `Oggi: ${celebrationTitle}${suffix}. Tocca per leggere le Letture della Messa.`,
    },
  };

  const copy = copyByLang[lang] ?? copyByLang.en;

  return {
    title: isMorning ? copy.morningTitle : copy.massTitle,
    body: isMorning ? copy.morningBody : copy.massBody,
    icon: CM_LOGO_ICON_PATH,
    badge: CM_LOGO_ICON_PATH,
    tag: isMorning ? 'vincentian-morning-prayer' : 'vincentian-mass-readings',
    data: {
      url,
      target,
    },
  };
}

/** Parses `?open=morning-prayer` or `?open=mass-readings` query param from URL search string. */
export function parseDeepLinkNotificationTarget(
  search: string
): NotificationTargetKind | null {
  const params = new URLSearchParams(search);
  const open = params.get('open');
  if (open === 'morning-prayer') return 'MORNING_PRAYER';
  if (open === 'mass-readings') return 'MASS_READINGS';
  return null;
}

/** Formats remaining delay into a concise localized countdown string. */
export function formatReminderCountdown(delayMs: number, lang: string): string {
  const totalMinutes = Math.max(1, Math.round(delayMs / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (lang === 'vi') {
    if (hours === 0) return `sau ${minutes} phút`;
    if (minutes === 0) return `sau ${hours} giờ`;
    return `sau ${hours} giờ ${minutes} phút`;
  }
  if (lang === 'fr') {
    if (hours === 0) return `dans ${minutes} min`;
    if (minutes === 0) return `dans ${hours} h`;
    return `dans ${hours} h ${minutes} min`;
  }
  if (lang === 'es') {
    if (hours === 0) return `en ${minutes} min`;
    if (minutes === 0) return `en ${hours} h`;
    return `en ${hours} h ${minutes} min`;
  }
  if (lang === 'it') {
    if (hours === 0) return `tra ${minutes} min`;
    if (minutes === 0) return `tra ${hours} h`;
    return `tra ${hours} h ${minutes} min`;
  }
  if (hours === 0) return `in ${minutes}m`;
  if (minutes === 0) return `in ${hours}h`;
  return `in ${hours}h ${minutes}m`;
}

/** Loads persisted schedule from localStorage safely. */
export function loadNotificationSchedule(): DailyNotificationSchedule {
  const fallback = createDefaultNotificationSchedule();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(NOTIFICATION_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DailyNotificationSchedule>;
    const mode: NotificationMode =
      parsed.mode === 'MORNING_PRAYER' ||
      parsed.mode === 'MASS_READINGS' ||
      parsed.mode === 'BOTH'
        ? parsed.mode
        : fallback.mode;
    return {
      enabled: Boolean(parsed.enabled),
      mode,
      morningPrayerTime: parseTimeHHMM(parsed.morningPrayerTime ?? '')
        ? (parsed.morningPrayerTime as string)
        : fallback.morningPrayerTime,
      massReadingsTime: parseTimeHHMM(parsed.massReadingsTime ?? '')
        ? (parsed.massReadingsTime as string)
        : fallback.massReadingsTime,
      timezone:
        typeof parsed.timezone === 'string' && parsed.timezone.length > 0
          ? parsed.timezone
          : fallback.timezone,
      lastSentKeys:
        parsed.lastSentKeys && typeof parsed.lastSentKeys === 'object'
          ? parsed.lastSentKeys
          : {},
    };
  } catch {
    return fallback;
  }
}

/** Persists schedule to localStorage safely. */
export function saveNotificationSchedule(schedule: DailyNotificationSchedule): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(NOTIFICATION_STORAGE_KEY, JSON.stringify(schedule));
  } catch {
    // ignore quota errors
  }
}
