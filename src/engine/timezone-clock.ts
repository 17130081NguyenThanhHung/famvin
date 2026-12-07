import type { LiturgicalHourType } from '../types/liturgy';

export interface LocalClockSnapshot {
  ianaTimezone: string;
  localDateISO: string; // YYYY-MM-DD
  localTimeDisplay: string; // HH:mm
  year: number;
  month: number;
  day: number;
  dayOfWeek: number; // 0 (Sunday) .. 6 (Saturday)
  hourDecimal: number;
  detectedHour: LiturgicalHourType;
}

export function detectDeviceTimezone(fallback = 'Asia/Ho_Chi_Minh'): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz || fallback;
  } catch {
    return fallback;
  }
}

export function isValidIanaTimezone(tz: string): boolean {
  if (typeof tz !== 'string' || !tz.trim()) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function isValidLocalDateISO(localDateISO: string): boolean {
  if (typeof localDateISO !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDateISO.trim());
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < 1583 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    !Number.isNaN(check.getTime()) &&
    check.getUTCFullYear() === y &&
    check.getUTCMonth() + 1 === m &&
    check.getUTCDate() === d
  );
}

export function resolveLiturgicalHourFromTime(
  hourDecimal: number,
  isFirstVespersApplicable = false
): LiturgicalHourType {
  const safeHour = Number.isFinite(hourDecimal) ? hourDecimal : 8.0;
  if (safeHour >= 4.0 && safeHour < 5.5) return 'OFFICE_OF_READINGS';
  if (safeHour >= 5.5 && safeHour < 9.0) return 'MORNING_PRAYER';
  if (safeHour >= 9.0 && safeHour < 12.0) return 'MIDDAY_TERCE';
  if (safeHour >= 12.0 && safeHour < 15.0) return 'MIDDAY_SEXT';
  const vespersStart = isFirstVespersApplicable ? 16.0 : 16.5;
  if (safeHour >= 15.0 && safeHour < vespersStart) return 'MIDDAY_NONE';
  if (safeHour >= vespersStart && safeHour < 20.0) {
    return isFirstVespersApplicable ? 'EVENING_PRAYER_1' : 'EVENING_PRAYER_2';
  }
  return 'NIGHT_PRAYER';
}

function buildUtcFallbackClockSnapshot(
  instant: Date,
  ianaTimezone: string,
  isFirstVespersApplicable: boolean
): LocalClockSnapshot {
  const year = instant.getUTCFullYear();
  const month = instant.getUTCMonth() + 1;
  const day = instant.getUTCDate();
  const hour = instant.getUTCHours();
  const minute = instant.getUTCMinutes();
  const dayOfWeek = instant.getUTCDay();
  const pad = (n: number) => String(n).padStart(2, '0');
  const hourDecimal = hour + minute / 60;
  return {
    ianaTimezone,
    localDateISO: `${year}-${pad(month)}-${pad(day)}`,
    localTimeDisplay: `${pad(hour)}:${pad(minute)}`,
    year,
    month,
    day,
    dayOfWeek,
    hourDecimal,
    detectedHour: resolveLiturgicalHourFromTime(hourDecimal, isFirstVespersApplicable),
  };
}

export function getLocalClockSnapshot(
  instant: Date = new Date(),
  ianaTimezone: string = detectDeviceTimezone(),
  isFirstVespersApplicable = false
): LocalClockSnapshot {
  const safeInstant =
    instant instanceof Date && !Number.isNaN(instant.getTime()) ? instant : new Date();
  const safeTz = isValidIanaTimezone(ianaTimezone) ? ianaTimezone : 'Asia/Ho_Chi_Minh';

  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: safeTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      weekday: 'short',
    });

    const parts = formatter.formatToParts(safeInstant);
    const getPart = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((p) => p.type === type)?.value ?? '';

    const year = Number(getPart('year'));
    const month = Number(getPart('month'));
    const day = Number(getPart('day'));
    let hour = Number(getPart('hour'));
    if (hour === 24) hour = 0;
    const minute = Number(getPart('minute'));

    if (
      !Number.isFinite(year) ||
      !Number.isFinite(month) ||
      !Number.isFinite(day) ||
      !Number.isFinite(hour) ||
      !Number.isFinite(minute)
    ) {
      return buildUtcFallbackClockSnapshot(safeInstant, safeTz, isFirstVespersApplicable);
    }

    const weekdayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const dayOfWeek = weekdayMap[getPart('weekday')] ?? 0;

    const pad = (n: number) => String(n).padStart(2, '0');
    const localDateISO = `${year}-${pad(month)}-${pad(day)}`;
    const localTimeDisplay = `${pad(hour)}:${pad(minute)}`;
    const hourDecimal = hour + minute / 60;

    return {
      ianaTimezone: safeTz,
      localDateISO,
      localTimeDisplay,
      year,
      month,
      day,
      dayOfWeek,
      hourDecimal,
      detectedHour: resolveLiturgicalHourFromTime(hourDecimal, isFirstVespersApplicable),
    };
  } catch {
    return buildUtcFallbackClockSnapshot(safeInstant, safeTz, isFirstVespersApplicable);
  }
}

/**
 * Convert a simulated local date (YYYY-MM-DD) and local time (HH:mm) in a target IANA timezone
 * into an accurate UTC Date instant for the Time & Timezone Simulator.
 * Falls back cleanly to the current instant when date inputs are malformed.
 */
export function buildInstantForLocalDateTime(
  localDateISO: string,
  localTimeHHMM: string,
  ianaTimezone: string
): Date {
  if (!isValidLocalDateISO(localDateISO)) {
    return new Date();
  }
  const [y, m, d] = localDateISO.trim().split('-').map(Number);

  let hh = 8;
  let mm = 0;
  if (typeof localTimeHHMM === 'string') {
    const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(localTimeHHMM.trim());
    if (timeMatch) {
      const parsedH = Number(timeMatch[1]);
      const parsedM = Number(timeMatch[2]);
      if (parsedH >= 0 && parsedH <= 23 && parsedM >= 0 && parsedM <= 59) {
        hh = parsedH;
        mm = parsedM;
      }
    }
  }

  const safeTz = isValidIanaTimezone(ianaTimezone) ? ianaTimezone : 'Asia/Ho_Chi_Minh';
  const targetUtcGuess = Date.UTC(y, m - 1, d, hh, mm, 0);
  if (!Number.isFinite(targetUtcGuess)) {
    return new Date();
  }
  const guessDate = new Date(targetUtcGuess);
  const snap = getLocalClockSnapshot(guessDate, safeTz);
  const observedUtc = Date.UTC(
    snap.year,
    snap.month - 1,
    snap.day,
    Math.floor(snap.hourDecimal),
    Math.round((snap.hourDecimal % 1) * 60),
    0
  );
  const diffMs = targetUtcGuess - observedUtc;
  const resolved = new Date(targetUtcGuess + diffMs);
  return Number.isNaN(resolved.getTime()) ? new Date() : resolved;
}
