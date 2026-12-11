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

export const DEFAULT_LITURGICAL_TIMEZONE = 'Asia/Ho_Chi_Minh';

export interface LiturgicalHourSlotMeta {
  id: LiturgicalHourType;
  startMinutes: number;
  endMinutes: number;
  suggestedTime: string;
}

/**
 * Canonical 7 liturgical hour windows (local time, default Asia/Ho_Chi_Minh):
 * - Kinh Sách:  00:00 -> 04:59 (0..299)
 * - Kinh Sáng:  05:00 -> 08:29 (300..509)
 * - Giờ Ba:     08:30 -> 10:59 (510..659)
 * - Giờ Sáu:    11:00 -> 13:59 (660..839)
 * - Giờ Chín:   14:00 -> 16:29 (840..989)
 * - Kinh Chiều: 16:30 -> 18:59 (990..1139)
 * - Kinh Tối:   19:00 -> 23:59 (1140..1439)
 */
export const LITURGICAL_HOUR_TIME_HINTS: Record<LiturgicalHourType, string> = {
  OFFICE_OF_READINGS: '04:00',
  MORNING_PRAYER: '05:30',
  MIDDAY_TERCE: '09:00',
  MIDDAY_SEXT: '12:00',
  MIDDAY_NONE: '15:00',
  EVENING_PRAYER_1: '17:00',
  EVENING_PRAYER_2: '17:00',
  NIGHT_PRAYER: '19:30',
};

export function detectDeviceTimezone(fallback = DEFAULT_LITURGICAL_TIMEZONE): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (
      tz &&
      tz !== 'UTC' &&
      tz !== 'Etc/UTC' &&
      tz !== 'GMT' &&
      tz !== 'Etc/GMT' &&
      isValidIanaTimezone(tz)
    ) {
      return tz;
    }
    return fallback;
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
  // Normalize into 0..1439 minutes to avoid floating-point edge glitches around :30 or :00
  const rawMinutes = Math.floor(safeHour * 60 + 1e-6);
  const totalMinutes = ((rawMinutes % 1440) + 1440) % 1440;

  // 00:00 -> 04:59: Kinh Sách
  if (totalMinutes < 5 * 60) return 'OFFICE_OF_READINGS';
  // 05:00 -> 08:29: Kinh Sáng
  if (totalMinutes < 8 * 60 + 30) return 'MORNING_PRAYER';
  // 08:30 -> 10:59: Giờ Ba
  if (totalMinutes < 11 * 60) return 'MIDDAY_TERCE';
  // 11:00 -> 13:59: Giờ Sáu
  if (totalMinutes < 14 * 60) return 'MIDDAY_SEXT';
  // 14:00 -> 16:29: Giờ Chín
  if (totalMinutes < 16 * 60 + 30) return 'MIDDAY_NONE';
  // 16:30 -> 18:59: Kinh Chiều (I hoặc II)
  if (totalMinutes < 19 * 60) {
    return isFirstVespersApplicable ? 'EVENING_PRAYER_1' : 'EVENING_PRAYER_2';
  }
  // 19:00 -> 23:59: Kinh Tối
  return 'NIGHT_PRAYER';
}

/**
 * Computes the active Liturgical Hour for a given instant in the user's IANA timezone
 * (defaulting to Asia/Ho_Chi_Minh / UTC+7, never raw UTC).
 */
export function getCurrentLiturgicalHour(options?: {
  instant?: Date;
  ianaTimezone?: string;
  isFirstVespersApplicable?: boolean;
}): LiturgicalHourType {
  const snap = getLocalClockSnapshot(
    options?.instant ?? new Date(),
    options?.ianaTimezone ?? detectDeviceTimezone(DEFAULT_LITURGICAL_TIMEZONE),
    options?.isFirstVespersApplicable ?? false
  );
  return snap.detectedHour;
}

function buildVietnamFallbackClockSnapshot(
  instant: Date,
  ianaTimezone: string,
  isFirstVespersApplicable: boolean
): LocalClockSnapshot {
  // Never fall back to raw UTC — shift to UTC+7 (Asia/Ho_Chi_Minh) when Intl is unavailable
  const vnShifted = new Date(instant.getTime() + 7 * 60 * 60 * 1000);
  const year = vnShifted.getUTCFullYear();
  const month = vnShifted.getUTCMonth() + 1;
  const day = vnShifted.getUTCDate();
  const hour = vnShifted.getUTCHours();
  const minute = vnShifted.getUTCMinutes();
  const dayOfWeek = vnShifted.getUTCDay();
  const pad = (n: number) => String(n).padStart(2, '0');
  const hourDecimal = hour + minute / 60;
  return {
    ianaTimezone: ianaTimezone || DEFAULT_LITURGICAL_TIMEZONE,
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
      return buildVietnamFallbackClockSnapshot(safeInstant, safeTz, isFirstVespersApplicable);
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
    return buildVietnamFallbackClockSnapshot(safeInstant, safeTz, isFirstVespersApplicable);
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
