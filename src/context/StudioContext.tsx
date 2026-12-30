import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  LiturgicalColor,
  LiturgicalHourType,
  LiturgicalSeasonCode,
  StudioPreferences,
} from '../types/liturgy';
import { useAppData } from './AppDataContext';
import type { DailyNotificationSchedule } from '../services/daily-notification-scheduler';
import { dailyPushNotificationService } from '../services/push-notification-service';
import {
  DEFAULT_ROUTE_LANG,
  extractLangFromPathname,
  isRouteLangSegment,
} from '../services/app-router';
import {
  DEFAULT_LIGHT_RUBRIC_COLOR,
  DEFAULT_LIGHT_TEXT_PRIMARY,
  DEFAULT_PRAYER_FONT_FAMILY,
  DEFAULT_PRAYER_FONT_SIZE_PX,
  DEFAULT_PRAYER_FONT_SLUG,
  DEFAULT_PRAYER_LINE_HEIGHT,
  clampPrayerFontSizePx,
  clampPrayerLineHeight,
  getDefaultTypographyPatch,
  resolveMigratedFontSlug,
} from '../services/typography-preferences';
import {
  DATA_SCHEMA_VERSION,
  DEFAULT_VINCENTIAN_BRANCH_CODE,
  VISIBLE_VINCENTIAN_BRANCH_CODES,
  resolveEffectiveBranchCode,
} from '../services/data-schema-version';
import { detectDeviceTimezone } from '../engine/timezone-clock';
import {
  loadTimezonePreference,
  resetTimezonePreference,
  resolveEffectiveTimezone,
  saveTimezonePreference,
  type TimezonePreference,
} from '../services/timezone-preference';

interface PersistedStudioPrefs extends StudioPreferences {
  branchSchemaVersion?: string;
}

function resolveInitialLanguageFromLocation(): string {
  if (typeof window === 'undefined') return DEFAULT_ROUTE_LANG;
  const extracted = extractLangFromPathname(window.location.pathname);
  if (extracted.lang) {
    return extracted.lang;
  }
  try {
    const queryLang = new URLSearchParams(window.location.search).get('lang')?.trim().toLowerCase();
    if (queryLang && isRouteLangSegment(queryLang)) {
      return queryLang;
    }
  } catch {
    // ignore
  }
  return DEFAULT_ROUTE_LANG;
}

const DEFAULT_PREFERENCES: StudioPreferences = {
  branchCode: 'CM',
  primaryLanguage: 'vi',
  bilingualEnabled: false,
  secondaryLanguage: 'en',
  bilingualLayout: 'SPLIT',
  themePresetSlug: 'warm-sepia',
  syncLiturgicalAccent: true,
  manualAccentColor: 'GREEN',
  readingLayout: 'CHOIR',
  fontSlug: DEFAULT_PRAYER_FONT_SLUG,
  fontSizePx: DEFAULT_PRAYER_FONT_SIZE_PX,
  lineHeight: DEFAULT_PRAYER_LINE_HEIGHT,
  showRubrics: true,
};

interface ThemePalette {
  bgPrimary: string;
  bgSecondary: string;
  bgElevated: string;
  textPrimary: string;
  textMuted: string;
  rubric: string;
  border: string;
  isDark: boolean;
}

export const THEME_PALETTES: Record<StudioPreferences['themePresetSlug'], ThemePalette> = {
  'pure-light': {
    bgPrimary: '#FFFFFF',
    bgSecondary: '#F6F6F4',
    bgElevated: '#FFFFFF',
    textPrimary: DEFAULT_LIGHT_TEXT_PRIMARY,
    textMuted: '#57534E',
    rubric: DEFAULT_LIGHT_RUBRIC_COLOR,
    border: '#E7E5E4',
    isDark: false,
  },
  'warm-sepia': {
    bgPrimary: '#FBF9F5',
    bgSecondary: '#F2ECE1',
    bgElevated: '#FFFDF9',
    textPrimary: DEFAULT_LIGHT_TEXT_PRIMARY,
    textMuted: '#57534E',
    rubric: DEFAULT_LIGHT_RUBRIC_COLOR,
    border: '#E5DDD0',
    isDark: false,
  },
  'soft-dark': {
    bgPrimary: '#171615',
    bgSecondary: '#211F1D',
    bgElevated: '#262421',
    textPrimary: '#F3EFEA',
    textMuted: '#B2AAA0',
    rubric: '#F27D7D',
    border: '#34312D',
    isDark: true,
  },
  'oled-black': {
    bgPrimary: '#000000',
    bgSecondary: '#0E0D0C',
    bgElevated: '#141312',
    textPrimary: '#F5F2EE',
    textMuted: '#A8A29E',
    rubric: '#F87171',
    border: '#262422',
    isDark: true,
  },
};

const LITURGICAL_ACCENTS_LIGHT: Record<LiturgicalColor, { primary: string; softBg: string; labelVi: string; labelEn: string }> = {
  GREEN: { primary: '#166534', softBg: 'rgba(22, 101, 52, 0.10)', labelVi: 'Xanh lá', labelEn: 'Green' },
  WHITE: { primary: '#92600A', softBg: 'rgba(146, 96, 10, 0.12)', labelVi: 'Trắng / Vàng kim', labelEn: 'White / Gold' },
  RED: { primary: '#991B1B', softBg: 'rgba(153, 27, 27, 0.11)', labelVi: 'Đỏ', labelEn: 'Red' },
  VIOLET: { primary: '#5B21B6', softBg: 'rgba(91, 33, 182, 0.10)', labelVi: 'Tím', labelEn: 'Violet' },
  ROSE: { primary: '#9D174D', softBg: 'rgba(157, 23, 77, 0.10)', labelVi: 'Hồng', labelEn: 'Rose' },
  BLACK: { primary: '#374151', softBg: 'rgba(55, 65, 81, 0.12)', labelVi: 'Đen', labelEn: 'Black' },
};

const LITURGICAL_ACCENTS_DARK: Record<LiturgicalColor, { primary: string; softBg: string; labelVi: string; labelEn: string }> = {
  GREEN: { primary: '#4ADE80', softBg: 'rgba(74, 222, 128, 0.14)', labelVi: 'Xanh lá', labelEn: 'Green' },
  WHITE: { primary: '#EAB308', softBg: 'rgba(234, 179, 8, 0.16)', labelVi: 'Trắng / Vàng kim', labelEn: 'White / Gold' },
  RED: { primary: '#F87171', softBg: 'rgba(248, 113, 113, 0.16)', labelVi: 'Đỏ', labelEn: 'Red' },
  VIOLET: { primary: '#C084FC', softBg: 'rgba(192, 132, 252, 0.16)', labelVi: 'Tím', labelEn: 'Violet' },
  ROSE: { primary: '#F472B6', softBg: 'rgba(244, 114, 182, 0.16)', labelVi: 'Hồng', labelEn: 'Rose' },
  BLACK: { primary: '#9CA3AF', softBg: 'rgba(156, 163, 175, 0.16)', labelVi: 'Đen', labelEn: 'Black' },
};

export interface KpvBookInitialContext {
  psalterWeek: 1 | 2 | 3 | 4;
  dayOfWeek: number;
  hour: LiturgicalHourType;
  month: number;
  season?: LiturgicalSeasonCode;
}

interface StudioContextValue {
  prefs: StudioPreferences;
  updatePrefs: (patch: Partial<StudioPreferences>) => void;
  resetTypographyDefaults: () => void;
  dayLiturgicalColor: LiturgicalColor;
  setDayLiturgicalColor: (color: LiturgicalColor) => void;
  activeAccent: { primary: string; softBg: string; labelVi: string; labelEn: string };
  isDarkTheme: boolean;
  isStudioDrawerOpen: boolean;
  setStudioDrawerOpen: (open: boolean) => void;
  isBranchModalOpen: boolean;
  setBranchModalOpen: (open: boolean) => void;
  isNotificationModalOpen: boolean;
  setNotificationModalOpen: (open: boolean) => void;
  isTimezoneModalOpen: boolean;
  setTimezoneModalOpen: (open: boolean) => void;
  isKpvBookModalOpen: boolean;
  setKpvBookModalOpen: (open: boolean) => void;
  kpvBookContext: KpvBookInitialContext;
  setKpvBookContext: (ctx: KpvBookInitialContext) => void;
  notificationSchedule: DailyNotificationSchedule;
  timezonePref: TimezonePreference;
  deviceTimezone: string;
  effectiveTimezone: string;
  isAutoTimezone: boolean;
  setTimezonePref: (pref: TimezonePreference) => void;
  selectManualTimezone: (tz: string) => void;
  resetTimezoneToAuto: () => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const { cms } = useAppData();
  const [prefs, setPrefs] = useState<StudioPreferences>(() => {
    const urlLang = resolveInitialLanguageFromLocation();
    const validBranchCodes = VISIBLE_VINCENTIAN_BRANCH_CODES;
    try {
      const saved = localStorage.getItem('vincentian_studio_prefs_v2');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<PersistedStudioPrefs>;
        const resolvedBranch = resolveEffectiveBranchCode({
          savedBranchCode: parsed.branchCode,
          savedBranchSchemaVersion: parsed.branchSchemaVersion,
          validBranchCodes,
        });
        const resolvedFont = resolveMigratedFontSlug({
          savedFontSlug: parsed.fontSlug,
          savedSchemaVersion: parsed.branchSchemaVersion,
        });
        const nextPrefs: StudioPreferences = {
          ...DEFAULT_PREFERENCES,
          ...parsed,
          branchCode: resolvedBranch.branchCode,
          primaryLanguage: urlLang,
          fontSlug: resolvedFont.fontSlug,
          fontSizePx: clampPrayerFontSizePx(parsed.fontSizePx ?? DEFAULT_PREFERENCES.fontSizePx),
          lineHeight: clampPrayerLineHeight(parsed.lineHeight ?? DEFAULT_PREFERENCES.lineHeight),
        };
        if (
          resolvedBranch.migratedToDefault ||
          resolvedFont.migratedToLora ||
          parsed.branchSchemaVersion !== DATA_SCHEMA_VERSION
        ) {
          try {
            localStorage.setItem(
              'vincentian_studio_prefs_v2',
              JSON.stringify({ ...nextPrefs, branchSchemaVersion: DATA_SCHEMA_VERSION })
            );
          } catch {
            // ignore
          }
        }
        return nextPrefs;
      }
    } catch {
      // ignore
    }
    return {
      ...DEFAULT_PREFERENCES,
      branchCode: DEFAULT_VINCENTIAN_BRANCH_CODE,
      primaryLanguage: urlLang,
    };
  });
  const [dayLiturgicalColor, setDayLiturgicalColor] = useState<LiturgicalColor>('GREEN');
  const [isStudioDrawerOpen, setStudioDrawerOpen] = useState(false);
  const [isBranchModalOpen, setBranchModalOpen] = useState(false);
  const [isNotificationModalOpen, setNotificationModalOpen] = useState(false);
  const [isTimezoneModalOpen, setTimezoneModalOpen] = useState(false);
  const [isKpvBookModalOpen, setKpvBookModalOpen] = useState(false);
  const [kpvBookContext, setKpvBookContext] = useState<KpvBookInitialContext>(() => {
    const now = new Date();
    return {
      psalterWeek: 1,
      dayOfWeek: now.getDay(),
      hour: 'MORNING_PRAYER',
      month: now.getMonth() + 1,
    };
  });
  const [timezonePref, setTimezonePrefState] = useState<TimezonePreference>(() =>
    loadTimezonePreference()
  );
  const [deviceTimezone, setDeviceTimezone] = useState<string>(() => detectDeviceTimezone());
  const [notificationSchedule, setNotificationSchedule] = useState<DailyNotificationSchedule>(() =>
    dailyPushNotificationService.getSchedule()
  );

  useEffect(() => {
    return dailyPushNotificationService.subscribeSchedule((next) => {
      setNotificationSchedule(next);
    });
  }, []);

  // Refresh detected device timezone on focus, tab visibility return, and every 20s
  useEffect(() => {
    const refreshDeviceTimezone = () => {
      const detected = detectDeviceTimezone();
      setDeviceTimezone((prev) => (prev === detected ? prev : detected));
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshDeviceTimezone();
      }
    };

    refreshDeviceTimezone();
    const interval = window.setInterval(refreshDeviceTimezone, 20000);
    window.addEventListener('focus', refreshDeviceTimezone);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshDeviceTimezone);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const setTimezonePref = useCallback((pref: TimezonePreference) => {
    const saved = saveTimezonePreference(pref);
    setTimezonePrefState(saved);
  }, []);

  const selectManualTimezone = useCallback((tz: string) => {
    const saved = saveTimezonePreference({ mode: 'manual', timeZone: tz });
    setTimezonePrefState(saved);
  }, []);

  const resetTimezoneToAuto = useCallback(() => {
    const reset = resetTimezonePreference();
    setTimezonePrefState(reset);
    setDeviceTimezone(detectDeviceTimezone());
  }, []);

  const resolvedTimezone = useMemo(
    () => resolveEffectiveTimezone(timezonePref, deviceTimezone),
    [timezonePref, deviceTimezone]
  );

  const updatePrefs = (patch: Partial<StudioPreferences>) => {
    setPrefs((prev) => {
      const merged = { ...prev, ...patch };
      const next: StudioPreferences = {
        ...merged,
        fontSizePx: clampPrayerFontSizePx(merged.fontSizePx),
        lineHeight: clampPrayerLineHeight(merged.lineHeight),
      };
      try {
        const persisted: PersistedStudioPrefs = {
          ...next,
          branchSchemaVersion: DATA_SCHEMA_VERSION,
        };
        localStorage.setItem('vincentian_studio_prefs_v2', JSON.stringify(persisted));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const resetTypographyDefaults = () => {
    updatePrefs({
      ...getDefaultTypographyPatch(),
      bilingualEnabled: false,
    });
  };

  const palette = THEME_PALETTES[prefs.themePresetSlug] ?? THEME_PALETTES['warm-sepia'];
  const effectiveColor = prefs.syncLiturgicalAccent ? dayLiturgicalColor : prefs.manualAccentColor;
  const accentTable = palette.isDark ? LITURGICAL_ACCENTS_DARK : LITURGICAL_ACCENTS_LIGHT;
  const activeAccent = accentTable[effectiveColor] ?? accentTable.GREEN;

  const fontRecord = cms.customFonts.find((f) => f.slug === prefs.fontSlug) ?? cms.customFonts[0];
  const fontFamily = fontRecord?.fontFamily ?? DEFAULT_PRAYER_FONT_FAMILY;
  const effectiveFontSize = clampPrayerFontSizePx(prefs.fontSizePx);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = prefs.primaryLanguage;
    root.setAttribute('data-theme', prefs.themePresetSlug);
    if (palette.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.setProperty('--v-bg-primary', palette.bgPrimary);
    root.style.setProperty('--v-bg-secondary', palette.bgSecondary);
    root.style.setProperty('--v-bg-elevated', palette.bgElevated);
    root.style.setProperty('--v-text-primary', palette.textPrimary);
    root.style.setProperty('--v-text-muted', palette.textMuted);
    root.style.setProperty('--v-rubric', palette.rubric);
    root.style.setProperty('--v-rubric-soft', 'color-mix(in srgb, var(--v-rubric) 80%, transparent)');
    root.style.setProperty('--v-rubric-border', 'color-mix(in srgb, var(--v-rubric) 28%, transparent)');
    root.style.setProperty('--v-border', palette.border);
    root.style.setProperty('--v-accent', activeAccent.primary);
    root.style.setProperty('--v-accent-soft', activeAccent.softBg);
    root.style.setProperty('--v-accent-contrast', palette.isDark ? '#141312' : '#FFFFFF');
    root.style.setProperty('--v-reader-font', fontFamily);
    root.style.setProperty('--prayer-font-size', `${effectiveFontSize}px`);
    root.style.removeProperty('--v-reader-size');
    root.style.setProperty('--v-reader-lh', String(prefs.lineHeight));

    // Update theme-color meta tag for PWA chrome
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', palette.bgPrimary);
  }, [palette, prefs.themePresetSlug, activeAccent, fontFamily, effectiveFontSize, prefs.lineHeight, prefs.primaryLanguage]);

  // Inject custom uploaded @font-face rules if Admin CMS added external font URLs
  useEffect(() => {
    const styleId = 'vincentian-custom-fonts-style';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    const customWithUrls = cms.customFonts.filter((f) => f.fontUrl);
    if (customWithUrls.length === 0) {
      if (styleEl) styleEl.remove();
      return;
    }
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = customWithUrls
      .map(
        (f) =>
          `@font-face { font-family: "${f.displayName.replace(/"/g, '')}"; src: url("${f.fontUrl}"); font-display: swap; }`
      )
      .join('\n');
  }, [cms.customFonts]);

  const value = useMemo(
    () => ({
      prefs,
      updatePrefs,
      resetTypographyDefaults,
      dayLiturgicalColor,
      setDayLiturgicalColor,
      activeAccent,
      isDarkTheme: palette.isDark,
      isStudioDrawerOpen,
      setStudioDrawerOpen,
      isBranchModalOpen,
      setBranchModalOpen,
      isNotificationModalOpen,
      setNotificationModalOpen,
      isTimezoneModalOpen,
      setTimezoneModalOpen,
      isKpvBookModalOpen,
      setKpvBookModalOpen,
      kpvBookContext,
      setKpvBookContext,
      notificationSchedule,
      timezonePref,
      deviceTimezone: resolvedTimezone.deviceTimeZone,
      effectiveTimezone: resolvedTimezone.timeZone,
      isAutoTimezone: resolvedTimezone.isAuto,
      setTimezonePref,
      selectManualTimezone,
      resetTimezoneToAuto,
    }),
    [
      prefs,
      dayLiturgicalColor,
      activeAccent,
      palette.isDark,
      isStudioDrawerOpen,
      isBranchModalOpen,
      isNotificationModalOpen,
      isTimezoneModalOpen,
      isKpvBookModalOpen,
      kpvBookContext,
      notificationSchedule,
      timezonePref,
      resolvedTimezone.deviceTimeZone,
      resolvedTimezone.timeZone,
      resolvedTimezone.isAuto,
      setTimezonePref,
      selectManualTimezone,
      resetTimezoneToAuto,
    ]
  );

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export const DEFAULT_STUDIO_PREFERENCES: StudioPreferences = DEFAULT_PREFERENCES;

export function useOptionalStudio() {
  return useContext(StudioContext);
}

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
