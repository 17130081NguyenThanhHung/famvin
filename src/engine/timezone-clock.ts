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
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function resolveLiturgicalHourFromTime(
  hourDecimal: number,
  isFirstVespersApplicable = false
): LiturgicalHourType {
  if (hourDecimal >= 4.0 && hourDecimal < 5.5) return 'OFFICE_OF_READINGS';
  if (hourDecimal >= 5.5 && hourDecimal < 9.0) return 'MORNING_PRAYER';
  if (hourDecimal >= 9.0 && hourDecimal < 12.0) return 'MIDDAY_TERCE';
  if (hourDecimal >= 12.0 && hourDecimal < 15.0) return 'MIDDAY_SEXT';
  const vespersStart = isFirstVespersApplicable ? 16.0 : 16.5;
  if (hourDecimal >= 15.0 && hourDecimal < vespersStart) return 'MIDDAY_NONE';
  if (hourDecimal >= vespersStart && hourDecimal < 20.0) {
    return isFirstVespersApplicable ? 'EVENING_PRAYER_1' : 'EVENING_PRAYER_2';
  }
  return 'NIGHT_PRAYER';
}

export function getLocalClockSnapshot(
  instant: Date = new Date(),
  ianaTimezone: string = detectDeviceTimezone(),
  isFirstVespersApplicable = false
): LocalClockSnapshot {
  const safeTz = isValidIanaTimezone(ianaTimezone) ? ianaTimezone : 'Asia/Ho_Chi_Minh';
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

  const parts = formatter.formatToParts(instant);
  const getPart = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';

  const year = Number(getPart('year'));
  const month = Number(getPart('month'));
  const day = Number(getPart('day'));
  let hour = Number(getPart('hour'));
  if (hour === 24) hour = 0;
  const minute = Number(getPart('minute'));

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
}

/**
 * Convert a simulated local date (YYYY-MM-DD) and local time (HH:mm) in a target IANA timezone
 * into an accurate UTC Date instant for the Time & Timezone Simulator.
 */
export function buildInstantForLocalDateTime(
  localDateISO: string,
  localTimeHHMM: string,
  ianaTimezone: string
): Date {
  const [y, m, d] = localDateISO.split('-').map(Number);
  const [hh, mm] = localTimeHHMM.split(':').map(Number);
  const safeTz = isValidIanaTimezone(ianaTimezone) ? ianaTimezone : 'Asia/Ho_Chi_Minh';
  const targetUtcGuess = Date.UTC(y, m - 1, d, hh, mm, 0);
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
  return new Date(targetUtcGuess + diffMs);
}
