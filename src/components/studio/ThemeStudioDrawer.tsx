import React, { useMemo, useState } from 'react';
import {
  BellRing,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Columns2,
  Globe2,
  Info,
  Languages,
  Moon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Type,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { useAppData } from '../../context/AppDataContext';
import { getLiturgicalColorLabel, pickLocalized, uiLabel } from '../../lib/i18n';
import { INITIAL_BRANCHES } from '../../data/liturgy-seed';
import { VISIBLE_VINCENTIAN_BRANCH_CODES } from '../../services/data-schema-version';
import {
  CURATED_TIMEZONE_PRESETS,
  formatTimezoneOffsetLabel,
  getTimezoneDisplayLabel,
} from '../../services/timezone-preference';
import {
  MAX_PRAYER_FONT_SIZE_PX,
  MIN_PRAYER_FONT_SIZE_PX,
  PRAYER_FONT_SIZE_STEP_PX,
  clampPrayerFontSizePx,
  formatPrayerFontSizePx,
} from '../../services/typography-preferences';
import {
  formatLastSyncedTime,
  formatUserSyncMessage,
} from '../../services/user-data-sync';
import { PWAInstallDrawerSection } from '../common/PWAInstallControl';
import type { LiturgicalColor, StudioPreferences } from '../../types/liturgy';

export interface ThemeStudioDrawerProps {
  onOpenAdmin?: () => void;
  onOpenCredits?: () => void;
  onOpenSimulator?: () => void;
}

const THEME_MODES: {
  slug: StudioPreferences['themePresetSlug'];
  labelKey: string;
  icon: React.ReactNode;
}[] = [
  { slug: 'pure-light', labelKey: 'themePureLight', icon: <Sun className="w-4 h-4" /> },
  { slug: 'warm-sepia', labelKey: 'themeWarmSepia', icon: <BookOpen className="w-4 h-4" /> },
  { slug: 'soft-dark', labelKey: 'themeSoftDark', icon: <Moon className="w-4 h-4" /> },
  { slug: 'oled-black', labelKey: 'themeOledBlack', icon: <Smartphone className="w-4 h-4" /> },
];

const ACCENT_CHOICES: { color: LiturgicalColor; swatch: string }[] = [
  { color: 'GREEN', swatch: '#166534' },
  { color: 'WHITE', swatch: '#92600A' },
  { color: 'RED', swatch: '#991B1B' },
  { color: 'VIOLET', swatch: '#5B21B6' },
  { color: 'ROSE', swatch: '#9D174D' },
];

const FIVE_LANG_CODES = ['vi', 'en', 'fr', 'es', 'it'] as const;

export function ThemeStudioDrawer({
  onOpenAdmin,
  onOpenCredits,
  onOpenSimulator,
}: ThemeStudioDrawerProps = {}) {
  const {
    prefs,
    updatePrefs,
    resetTypographyDefaults,
    isStudioDrawerOpen,
    setStudioDrawerOpen,
    setNotificationModalOpen,
    setTimezoneModalOpen,
    setKpvBookModalOpen,
    notificationSchedule,
    dayLiturgicalColor,
    effectiveTimezone,
    deviceTimezone,
    isAutoTimezone,
    selectManualTimezone,
    resetTimezoneToAuto,
  } = useStudio();
  const {
    cms,
    t,
    adminAccess,
    cachedDaysCount,
    userSyncStatus,
    lastUserSyncResult,
    lastSyncedAtIso,
    pwaUpdateReady,
    syncLatestData,
    applyPwaUpdate,
  } = useAppData();

  const [typographyResetFeedback, setTypographyResetFeedback] = useState(false);
  const [aboutLiturgyOpen, setAboutLiturgyOpen] = useState(false);

  const lang = prefs.primaryLanguage;

  const activeBranches = useMemo(
    () =>
      VISIBLE_VINCENTIAN_BRANCH_CODES.map(
        (code) =>
          cms.branches.find((b) => b.code === code) ??
          INITIAL_BRANCHES.find((b) => b.code === code)
      ).filter((b): b is NonNullable<typeof b> => Boolean(b)),
    [cms.branches]
  );

  const quickTimezoneOptions = useMemo(() => {
    const curated = CURATED_TIMEZONE_PRESETS.map((preset) => ({
      timeZone: preset.timeZone,
      label: getTimezoneDisplayLabel(preset.timeZone, lang),
      offset: formatTimezoneOffsetLabel(preset.timeZone),
    }));
    const hasCurrent = curated.some((item) => item.timeZone === effectiveTimezone);
    if (!isAutoTimezone && effectiveTimezone && !hasCurrent) {
      return [
        {
          timeZone: effectiveTimezone,
          label: getTimezoneDisplayLabel(effectiveTimezone, lang),
          offset: formatTimezoneOffsetLabel(effectiveTimezone),
        },
        ...curated,
      ];
    }
    return curated;
  }, [effectiveTimezone, isAutoTimezone, lang]);

  if (!isStudioDrawerOpen) return null;

  const activeLanguages = cms.languages.filter((l) => l.isActive);
  const quickLanguages = FIVE_LANG_CODES.map(
    (code) =>
      activeLanguages.find((l) => l.code === code) ?? {
        code,
        name: code.toUpperCase(),
        nativeName: code.toUpperCase(),
        isActive: true,
      }
  );
  const currentDayColorLabel = getLiturgicalColorLabel(dayLiturgicalColor, lang);

  const handleResetTypography = () => {
    resetTypographyDefaults();
    setTypographyResetFeedback(true);
    window.setTimeout(() => setTypographyResetFeedback(false), 2400);
  };

  const handleQuickTimezoneChange = (value: string) => {
    if (value === 'AUTO') {
      resetTimezoneToAuto();
      return;
    }
    selectManualTimezone(value);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end lg:flex-row lg:justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={t('studioTitle', lang)}
      data-testid="studio-drawer-overlay"
    >
      <div
        className="flex-1"
        onClick={() => setStudioDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside
        data-testid="studio-drawer-panel"
        className="w-full max-w-2xl mx-auto lg:mx-0 lg:max-w-md max-h-[88vh] lg:max-h-none lg:h-full overflow-y-auto px-5 sm:px-6 pt-3 pb-8 lg:py-6 rounded-t-3xl lg:rounded-none border-t lg:border-t-0 lg:border-l shadow-2xl pb-safe"
        style={{ backgroundColor: 'var(--v-bg-primary)', borderColor: 'var(--v-border)' }}
      >
        {/* Bottom Sheet Grab Handle (Mobile & iPad < 1024px) */}
        <div className="lg:hidden flex justify-center pb-3" aria-hidden="true">
          <span
            className="w-11 h-1.5 rounded-full opacity-40"
            style={{ backgroundColor: 'var(--v-text-muted)' }}
          />
        </div>

        {/* Drawer Header */}
        <div
          className="flex items-center justify-between pb-4 border-b"
          style={{ borderColor: 'var(--v-border)' }}
        >
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Type className="w-5 h-5" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
            <span>{t('studioTitle', lang)}</span>
          </h2>
          <button
            type="button"
            onClick={() => setStudioDrawerOpen(false)}
            aria-label={uiLabel(lang, 'close')}
            className="p-2 rounded-lg hover:opacity-75 min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-8 py-6 text-sm">
          {/* ============================================================== */}
          {/* GROUP 1: PHỤNG VỤ & CỘNG ĐOÀN (Liturgy & Community)            */}
          {/* ============================================================== */}
          <section data-testid="drawer-group-liturgy" className="space-y-5">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
              <h3
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--v-accent)' }}
              >
                {uiLabel(lang, 'drawerGroupLiturgy')}
              </h3>
            </div>

            {/* 1A. Quick CM / DC Community Selector */}
            <div className="space-y-2.5">
              <div className="font-semibold text-sm">{uiLabel(lang, 'drawerBranchTitle')}</div>
              <div
                data-testid="drawer-branch-selector"
                className="grid grid-cols-2 gap-2.5"
              >
                {activeBranches.map((branch) => {
                  const selected = prefs.branchCode === branch.code;
                  const loc = pickLocalized(branch.translations, lang);
                  return (
                    <button
                      key={branch.code}
                      type="button"
                      data-testid={`drawer-branch-${branch.code.toLowerCase()}`}
                      aria-pressed={selected}
                      onClick={() => updatePrefs({ branchCode: branch.code })}
                      className="p-3 rounded-xl border text-left transition-colors min-h-[56px] flex flex-col justify-between gap-1 cursor-pointer"
                      style={{
                        borderColor: selected ? 'var(--v-accent)' : 'var(--v-border)',
                        backgroundColor: selected
                          ? 'var(--v-accent-soft)'
                          : 'var(--v-bg-secondary)',
                        color: 'var(--v-text-primary)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className="text-sm font-bold"
                          style={{ color: selected ? 'var(--v-accent)' : 'var(--v-text-primary)' }}
                        >
                          {branch.code}
                        </span>
                        {selected && (
                          <Check
                            className="w-4 h-4 shrink-0"
                            style={{ color: 'var(--v-accent)' }}
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <span
                        className="text-[11px] leading-snug line-clamp-2"
                        style={{ color: 'var(--v-text-muted)' }}
                      >
                        {loc?.shortName ?? loc?.name ?? branch.code}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                {uiLabel(lang, 'drawerBranchFounderNote')}
              </p>
            </div>

            {/* 1B. Liturgical Timezone (Auto / Quick Select / Full Modal / Reset) */}
            <div className="space-y-2.5 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold flex items-center gap-2">
                  <Globe2
                    className="w-4 h-4"
                    style={{ color: 'var(--v-accent)' }}
                    aria-hidden="true"
                  />
                  <span>{uiLabel(lang, 'tzStudioSection')}</span>
                </div>
                <span
                  className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                  style={{
                    backgroundColor: isAutoTimezone
                      ? 'var(--v-bg-secondary)'
                      : 'var(--v-accent-soft)',
                    color: isAutoTimezone ? 'var(--v-text-muted)' : 'var(--v-accent)',
                  }}
                >
                  {isAutoTimezone
                    ? uiLabel(lang, 'tzBadgeAuto')
                    : uiLabel(lang, 'tzBadgeManual')}
                </span>
              </div>

              <div
                className="rounded-xl border p-3.5 space-y-3"
                style={{
                  borderColor: !isAutoTimezone ? 'var(--v-accent)' : 'var(--v-border)',
                  backgroundColor: !isAutoTimezone
                    ? 'var(--v-accent-soft)'
                    : 'var(--v-bg-secondary)',
                }}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-semibold truncate">
                    {getTimezoneDisplayLabel(effectiveTimezone, lang)}
                  </div>
                  <div
                    className="text-[11px] font-mono tabular-nums truncate"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    {effectiveTimezone} · {formatTimezoneOffsetLabel(effectiveTimezone)}
                  </div>
                </div>

                <select
                  aria-label={uiLabel(lang, 'drawerTimezoneQuickLabel')}
                  data-testid="drawer-timezone-select"
                  value={isAutoTimezone ? 'AUTO' : effectiveTimezone}
                  onChange={(e) => handleQuickTimezoneChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border text-xs min-h-[40px] cursor-pointer"
                  style={{
                    borderColor: 'var(--v-border)',
                    backgroundColor: 'var(--v-bg-elevated)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  <option value="AUTO">
                    {uiLabel(lang, 'tzBadgeAuto')} ({getTimezoneDisplayLabel(deviceTimezone, lang)})
                  </option>
                  {quickTimezoneOptions.map((opt) => (
                    <option key={opt.timeZone} value={opt.timeZone}>
                      {opt.label} ({opt.offset})
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="drawer-open-timezone-btn"
                    onClick={() => {
                      setStudioDrawerOpen(false);
                      setTimezoneModalOpen(true);
                    }}
                    className="px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap min-h-[38px] cursor-pointer"
                    style={{
                      borderColor: 'var(--v-accent)',
                      backgroundColor: 'var(--v-bg-elevated)',
                      color: 'var(--v-accent)',
                    }}
                  >
                    {uiLabel(lang, 'tzStudioChangeBtn')}
                  </button>
                  {!isAutoTimezone && (
                    <button
                      type="button"
                      data-testid="drawer-reset-timezone-btn"
                      onClick={resetTimezoneToAuto}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap min-h-[38px] cursor-pointer"
                      style={{
                        borderColor: 'var(--v-border)',
                        backgroundColor: 'var(--v-bg-elevated)',
                        color: 'var(--v-text-primary)',
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{uiLabel(lang, 'tzResetAutoBtn')}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 1C. Daily Push Notifications */}
            <div className="space-y-2.5 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
              <div className="font-semibold flex items-center gap-2">
                <BellRing
                  className="w-4 h-4"
                  style={{ color: 'var(--v-accent)' }}
                  aria-hidden="true"
                />
                <span>{uiLabel(lang, 'notifStudioSection')}</span>
              </div>
              <div
                className="rounded-xl border p-3.5 flex items-center justify-between gap-3"
                style={{
                  borderColor: notificationSchedule.enabled
                    ? 'var(--v-accent)'
                    : 'var(--v-border)',
                  backgroundColor: notificationSchedule.enabled
                    ? 'var(--v-accent-soft)'
                    : 'var(--v-bg-secondary)',
                }}
              >
                <div className="text-xs leading-relaxed min-w-0">
                  {notificationSchedule.enabled ? (
                    <div className="space-y-0.5 tabular-nums">
                      {(notificationSchedule.mode === 'MORNING_PRAYER' ||
                        notificationSchedule.mode === 'BOTH') && (
                        <div className="font-semibold">
                          {uiLabel(lang, 'notifTargetMorning')} ·{' '}
                          {notificationSchedule.morningPrayerTime}
                        </div>
                      )}
                      {(notificationSchedule.mode === 'MASS_READINGS' ||
                        notificationSchedule.mode === 'BOTH') && (
                        <div className="font-semibold">
                          {uiLabel(lang, 'notifTargetMass')} ·{' '}
                          {notificationSchedule.massReadingsTime}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span style={{ color: 'var(--v-text-muted)' }}>
                      {uiLabel(lang, 'notifStudioOff')}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStudioDrawerOpen(false);
                    setNotificationModalOpen(true);
                  }}
                  className="px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer"
                  style={{
                    borderColor: 'var(--v-accent)',
                    backgroundColor: 'var(--v-bg-elevated)',
                    color: 'var(--v-accent)',
                  }}
                >
                  {uiLabel(lang, 'notifStudioConfigure')}
                </button>
              </div>
            </div>

            {/* 1D. Sách Kinh Phụng Vụ (Full Breviary Book Browser) */}
            <div className="pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
              <button
                type="button"
                data-testid="drawer-open-kpv-book-btn"
                onClick={() => {
                  setStudioDrawerOpen(false);
                  setKpvBookModalOpen(true);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors hover:opacity-90 min-h-[48px] cursor-pointer"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                  color: 'var(--v-text-primary)',
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <BookMarked
                    className="w-4 h-4 shrink-0"
                    style={{ color: 'var(--v-accent)' }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {uiLabel(lang, 'openKpvBook')}
                    </div>
                    <div
                      className="text-[11px] truncate"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {uiLabel(lang, 'kpvBookSubtitle')}
                    </div>
                  </div>
                </div>
                <ChevronRight
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--v-text-muted)' }}
                  aria-hidden="true"
                />
              </button>
            </div>
          </section>

          {/* ============================================================== */}
          {/* GROUP 2: HIỂN THỊ & NGÔN NGỮ (Display & Language)              */}
          {/* ============================================================== */}
          <section
            data-testid="drawer-group-display"
            className="space-y-5 pt-6 border-t"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <div className="flex items-center gap-2">
              <Languages
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--v-accent)' }}
                aria-hidden="true"
              />
              <h3
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--v-accent)' }}
              >
                {uiLabel(lang, 'drawerGroupDisplay')}
              </h3>
            </div>

            {/* 2A. 5-Language Quick Selector (VI · EN · FR · ES · IT) + Bilingual Mode */}
            <div className="space-y-3">
              <div className="font-semibold text-sm">{uiLabel(lang, 'drawerLangQuickTitle')}</div>
              <div
                data-testid="drawer-lang-switcher"
                role="group"
                aria-label={uiLabel(lang, 'drawerLangQuickTitle')}
                className="grid grid-cols-5 gap-1.5"
              >
                {quickLanguages.map((item) => {
                  const active = prefs.primaryLanguage === item.code;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      data-testid={`drawer-lang-${item.code}`}
                      aria-pressed={active}
                      title={item.nativeName}
                      onClick={() => updatePrefs({ primaryLanguage: item.code })}
                      className="py-2 rounded-xl border text-xs font-bold uppercase tracking-wide text-center transition-colors min-h-[42px] cursor-pointer"
                      style={{
                        borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                        backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                        color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
                      }}
                    >
                      {item.code.toUpperCase()}
                    </button>
                  );
                })}
              </div>

              <label className="flex items-center justify-between gap-3 cursor-pointer pt-1">
                <span className="text-xs font-medium">
                  {uiLabel(lang, 'studioEnableBilingual')}
                </span>
                <input
                  type="checkbox"
                  checked={prefs.bilingualEnabled}
                  onChange={(e) => updatePrefs({ bilingualEnabled: e.target.checked })}
                />
              </label>

              {prefs.bilingualEnabled && (
                <div className="space-y-2.5 pt-1">
                  <div>
                    <label
                      htmlFor="studio-secondary-lang"
                      className="block text-xs mb-1"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {uiLabel(lang, 'studioSecondaryLang')}
                    </label>
                    <select
                      id="studio-secondary-lang"
                      value={prefs.secondaryLanguage}
                      onChange={(e) => updatePrefs({ secondaryLanguage: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border text-sm min-h-[42px]"
                      style={{
                        borderColor: 'var(--v-border)',
                        backgroundColor: 'var(--v-bg-secondary)',
                        color: 'var(--v-text-primary)',
                      }}
                    >
                      {activeLanguages.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.nativeName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'SPLIT', label: uiLabel(lang, 'studioBilingualSplit') },
                      { id: 'INTERLEAVED', label: uiLabel(lang, 'studioBilingualInterleaved') },
                    ].map((opt) => {
                      const active = prefs.bilingualLayout === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updatePrefs({
                              bilingualLayout: opt.id as 'SPLIT' | 'INTERLEAVED',
                            })
                          }
                          className="py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer"
                          style={{
                            borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                            backgroundColor: active
                              ? 'var(--v-accent-soft)'
                              : 'var(--v-bg-secondary)',
                            color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 2B. Surface Theme Modes (Pure Light / Warm Sepia / Soft Dark / OLED) */}
            <div className="space-y-2.5 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
              <div className="font-semibold text-sm">{uiLabel(lang, 'studioBgMode')}</div>
              <div className="grid grid-cols-2 gap-2">
                {THEME_MODES.map((m) => {
                  const active = prefs.themePresetSlug === m.slug;
                  return (
                    <button
                      key={m.slug}
                      type="button"
                      onClick={() => updatePrefs({ themePresetSlug: m.slug })}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-colors min-h-[44px] cursor-pointer"
                      style={{
                        borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                        backgroundColor: active
                          ? 'var(--v-accent-soft)'
                          : 'var(--v-bg-secondary)',
                        color: 'var(--v-text-primary)',
                      }}
                    >
                      <span
                        style={{
                          color: active ? 'var(--v-accent)' : 'var(--v-text-muted)',
                        }}
                      >
                        {m.icon}
                      </span>
                      <span className="text-xs font-semibold whitespace-nowrap truncate">
                        {uiLabel(lang, m.labelKey)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2C. Liturgical Accent Sync Toggle + Manual Palette */}
            <div className="space-y-3 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-sm">{uiLabel(lang, 'studioAccentTitle')}</div>
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="drawer-sync-accent-toggle"
                    checked={prefs.syncLiturgicalAccent}
                    onChange={(e) =>
                      updatePrefs({ syncLiturgicalAccent: e.target.checked })
                    }
                  />
                  <span>
                    {uiLabel(lang, 'drawerAccentFollowVestment')} ({currentDayColorLabel})
                  </span>
                </label>
              </div>
              {!prefs.syncLiturgicalAccent && (
                <div className="grid grid-cols-2 gap-2">
                  {ACCENT_CHOICES.map((c) => {
                    const active = prefs.manualAccentColor === c.color;
                    return (
                      <button
                        key={c.color}
                        type="button"
                        onClick={() => updatePrefs({ manualAccentColor: c.color })}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium text-left cursor-pointer min-h-[38px]"
                        style={{
                          borderColor: active ? c.swatch : 'var(--v-border)',
                          backgroundColor: active ? 'var(--v-accent-soft)' : 'transparent',
                        }}
                      >
                        <span
                          className="w-3 h-3 rounded-sm shrink-0"
                          style={{ backgroundColor: c.swatch }}
                          aria-hidden="true"
                        />
                        <span className="whitespace-nowrap">
                          {getLiturgicalColorLabel(c.color, lang)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2D. Typography (Font Size A-/A+/Slider, Typeface, Line Height, Layout, Rubrics) */}
            <div className="space-y-4 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
              <div className="font-semibold text-sm">{uiLabel(lang, 'studioFontSection')}</div>

              <div>
                <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                  <label htmlFor="studio-font-size">
                    {uiLabel(lang, 'studioFontSize')}: {formatPrayerFontSizePx(prefs.fontSizePx)}
                  </label>
                  <span style={{ color: 'var(--v-text-muted)' }}>
                    {MIN_PRAYER_FONT_SIZE_PX}px – {MAX_PRAYER_FONT_SIZE_PX}px
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    data-testid="font-size-decrease-btn"
                    disabled={prefs.fontSizePx <= MIN_PRAYER_FONT_SIZE_PX}
                    onClick={() =>
                      updatePrefs({
                        fontSizePx: clampPrayerFontSizePx(prefs.fontSizePx - 1),
                      })
                    }
                    aria-label={uiLabel(lang, 'fabDecreaseFont')}
                    className="shrink-0 min-h-[38px] min-w-[42px] px-2.5 rounded-lg border text-xs font-semibold tabular-nums transition-colors hover:opacity-85 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    style={{
                      borderColor: 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-secondary)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    A−
                  </button>
                  <input
                    id="studio-font-size"
                    type="range"
                    min={MIN_PRAYER_FONT_SIZE_PX}
                    max={MAX_PRAYER_FONT_SIZE_PX}
                    step={PRAYER_FONT_SIZE_STEP_PX}
                    value={prefs.fontSizePx}
                    onChange={(e) => updatePrefs({ fontSizePx: Number(e.target.value) })}
                    className="flex-1 min-w-0"
                  />
                  <button
                    type="button"
                    data-testid="font-size-increase-btn"
                    disabled={prefs.fontSizePx >= MAX_PRAYER_FONT_SIZE_PX}
                    onClick={() =>
                      updatePrefs({
                        fontSizePx: clampPrayerFontSizePx(prefs.fontSizePx + 1),
                      })
                    }
                    aria-label={uiLabel(lang, 'fabIncreaseFont')}
                    className="shrink-0 min-h-[38px] min-w-[42px] px-2.5 rounded-lg border text-sm font-semibold tabular-nums transition-colors hover:opacity-85 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    style={{
                      borderColor: 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-secondary)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    A+
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="studio-font-select"
                  className="block text-xs mb-1.5"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {uiLabel(lang, 'studioFontSelect')}
                </label>
                <select
                  id="studio-font-select"
                  value={prefs.fontSlug}
                  onChange={(e) => updatePrefs({ fontSlug: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-lg border text-sm min-h-[44px]"
                  style={{
                    borderColor: 'var(--v-border)',
                    backgroundColor: 'var(--v-bg-secondary)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  {cms.customFonts.map((f) => (
                    <option key={f.slug} value={f.slug}>
                      {f.displayName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1 tabular-nums">
                  <label htmlFor="studio-line-height">
                    {uiLabel(lang, 'studioLineHeight')}: {prefs.lineHeight.toFixed(2)}
                  </label>
                  <span style={{ color: 'var(--v-text-muted)' }}>1.40 – 2.20</span>
                </div>
                <input
                  id="studio-line-height"
                  type="range"
                  min={1.4}
                  max={2.2}
                  step={0.05}
                  value={prefs.lineHeight}
                  onChange={(e) => updatePrefs({ lineHeight: Number(e.target.value) })}
                  className="w-full"
                />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium flex items-center gap-1.5" style={{ color: 'var(--v-text-muted)' }}>
                  <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{uiLabel(lang, 'studioLayoutTitle')}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'FOCUS', label: uiLabel(lang, 'layoutFocus') },
                    { id: 'CHOIR', label: uiLabel(lang, 'layoutChoir') },
                    { id: 'STUDY', label: uiLabel(lang, 'layoutStudy') },
                  ].map((l) => {
                    const active = prefs.readingLayout === l.id;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() =>
                          updatePrefs({
                            readingLayout: l.id as StudioPreferences['readingLayout'],
                          })
                        }
                        className="py-2 px-2 rounded-lg border text-xs font-medium text-center transition-colors min-h-[40px] cursor-pointer"
                        style={{
                          borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                          backgroundColor: active
                            ? 'var(--v-accent-soft)'
                            : 'var(--v-bg-secondary)',
                          color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                        }}
                      >
                        {l.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 cursor-pointer py-1">
                <span className="text-xs font-medium">{uiLabel(lang, 'studioShowRubrics')}</span>
                <input
                  type="checkbox"
                  checked={prefs.showRubrics}
                  onChange={(e) => updatePrefs({ showRubrics: e.target.checked })}
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  data-testid="studio-reset-typography-btn"
                  onClick={handleResetTypography}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors hover:opacity-85 min-h-[40px] cursor-pointer"
                  style={{
                    borderColor: 'var(--v-border)',
                    backgroundColor: 'var(--v-bg-secondary)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  <RotateCcw
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: 'var(--v-accent)' }}
                    aria-hidden="true"
                  />
                  <span>{uiLabel(lang, 'studioResetDefaults')}</span>
                </button>
                {typographyResetFeedback && (
                  <span
                    role="status"
                    className="text-xs font-medium inline-flex items-center gap-1"
                    style={{ color: 'var(--v-accent)' }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{uiLabel(lang, 'studioTypographyResetDone')}</span>
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* ============================================================== */}
          {/* GROUP 3: THÔNG TIN & QUY TẮC (Information & Rules)             */}
          {/* ============================================================== */}
          <section
            data-testid="drawer-group-info"
            className="space-y-4 pt-6 border-t"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <div className="flex items-center gap-2">
              <Info
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--v-accent)' }}
                aria-hidden="true"
              />
              <h3
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--v-accent)' }}
              >
                {uiLabel(lang, 'drawerGroupInfo')}
              </h3>
            </div>

            {/* 3A. About the Liturgical Calendar Accordion */}
            <div
              data-testid="about-liturgy-accordion"
              className="rounded-xl border overflow-hidden"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
              }}
            >
              <button
                type="button"
                aria-expanded={aboutLiturgyOpen}
                onClick={() => setAboutLiturgyOpen((prev) => !prev)}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left font-semibold text-sm min-h-[46px] cursor-pointer"
                style={{ color: 'var(--v-text-primary)' }}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <BookOpen
                    className="w-4 h-4 shrink-0"
                    style={{ color: 'var(--v-accent)' }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{uiLabel(lang, 'drawerAboutLiturgyTitle')}</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                    aboutLiturgyOpen ? 'rotate-180' : ''
                  }`}
                  style={{ color: 'var(--v-text-muted)' }}
                  aria-hidden="true"
                />
              </button>

              {aboutLiturgyOpen && (
                <div
                  className="px-4 pb-4 pt-3 border-t space-y-3 text-xs leading-relaxed"
                  style={{
                    borderColor: 'var(--v-border)',
                    backgroundColor: 'var(--v-bg-elevated)',
                  }}
                >
                  <div className="space-y-0.5">
                    <div className="font-semibold" style={{ color: 'var(--v-text-primary)' }}>
                      {uiLabel(lang, 'drawerAboutCyclesTitle')}
                    </div>
                    <p style={{ color: 'var(--v-text-muted)' }}>
                      {uiLabel(lang, 'drawerAboutCyclesBody')}
                    </p>
                  </div>

                  <div className="space-y-0.5">
                    <div className="font-semibold" style={{ color: 'var(--v-text-primary)' }}>
                      {uiLabel(lang, 'drawerAboutPsalterTitle')}
                    </div>
                    <p style={{ color: 'var(--v-text-muted)' }}>
                      {uiLabel(lang, 'drawerAboutPsalterBody')}
                    </p>
                  </div>

                  <div className="space-y-0.5">
                    <div className="font-semibold" style={{ color: 'var(--v-text-primary)' }}>
                      {uiLabel(lang, 'drawerAboutPrecedenceTitle')}
                    </div>
                    <p style={{ color: 'var(--v-text-muted)' }}>
                      {uiLabel(lang, 'drawerAboutPrecedenceBody')}
                    </p>
                  </div>

                  <div className="space-y-0.5">
                    <div className="font-semibold" style={{ color: 'var(--v-text-primary)' }}>
                      {uiLabel(lang, 'drawerAboutSourcesTitle')}
                    </div>
                    <p style={{ color: 'var(--v-text-muted)' }}>
                      {uiLabel(lang, 'drawerAboutSourcesBody')}
                    </p>
                  </div>

                  {onOpenCredits && (
                    <div className="pt-2 border-t" style={{ borderColor: 'var(--v-border)' }}>
                      <button
                        type="button"
                        data-testid="drawer-open-credits-btn"
                        onClick={() => {
                          setStudioDrawerOpen(false);
                          onOpenCredits();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-opacity hover:opacity-85 min-h-[38px] cursor-pointer"
                        style={{
                          borderColor: 'var(--v-accent)',
                          backgroundColor: 'var(--v-accent-soft)',
                          color: 'var(--v-accent)',
                        }}
                      >
                        <span>{uiLabel(lang, 'footerCreditsLink')}</span>
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 3B. Cloud Data Sync & Offline Pack + PWA Install */}
            <div
              className="rounded-xl border p-3.5 space-y-3"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-xs flex items-center gap-1.5">
                  <RefreshCw
                    className="w-3.5 h-3.5"
                    style={{ color: 'var(--v-accent)' }}
                    aria-hidden="true"
                  />
                  <span>{uiLabel(lang, 'syncDataTitle')}</span>
                </span>
                <span
                  className="text-[11px] font-medium tabular-nums"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  v{cms.version}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                <span style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'syncDataLastAt')}
                </span>
                <span className="font-medium">
                  {formatLastSyncedTime(lastSyncedAtIso, lang)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                <span style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'offlineDays', { n: cachedDaysCount })}
                </span>
              </div>

              <button
                type="button"
                data-testid="drawer-sync-data-btn"
                disabled={userSyncStatus === 'syncing'}
                onClick={() =>
                  void syncLatestData({
                    branchCode: prefs.branchCode,
                    languageCode: prefs.primaryLanguage,
                    silent: false,
                    forceRefresh: true,
                  })
                }
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-60 min-h-[42px] cursor-pointer"
                style={{
                  backgroundColor: 'var(--v-accent)',
                  color: 'var(--v-accent-contrast)',
                }}
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${userSyncStatus === 'syncing' ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {userSyncStatus === 'syncing'
                    ? uiLabel(lang, 'syncDataSyncing')
                    : uiLabel(lang, 'syncDataActionBtn')}
                </span>
              </button>

              {lastUserSyncResult && (
                <div
                  role="status"
                  className="rounded-lg border px-3 py-2 flex items-start gap-2 text-xs leading-relaxed"
                  style={{
                    borderColor:
                      lastUserSyncResult.status === 'offline' ||
                      lastUserSyncResult.status === 'error'
                        ? 'var(--v-rubric)'
                        : 'var(--v-accent)',
                    backgroundColor: 'var(--v-bg-elevated)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  {lastUserSyncResult.status === 'offline' ||
                  lastUserSyncResult.status === 'error' ? (
                    <WifiOff
                      className="w-3.5 h-3.5 mt-0.5 shrink-0"
                      style={{ color: 'var(--v-rubric)' }}
                      aria-hidden="true"
                    />
                  ) : (
                    <CheckCircle2
                      className="w-3.5 h-3.5 mt-0.5 shrink-0"
                      style={{ color: 'var(--v-accent)' }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{formatUserSyncMessage(lastUserSyncResult, lang)}</span>
                </div>
              )}

              {(pwaUpdateReady || lastUserSyncResult?.appUpdateReady) && (
                <button
                  type="button"
                  onClick={() => void applyPwaUpdate()}
                  className="w-full px-3 py-2 rounded-lg border text-xs font-semibold transition-opacity hover:opacity-85 min-h-[36px] cursor-pointer"
                  style={{
                    borderColor: 'var(--v-accent)',
                    backgroundColor: 'var(--v-accent-soft)',
                    color: 'var(--v-accent)',
                  }}
                >
                  {uiLabel(lang, 'syncDataApplyAppUpdate')}
                </button>
              )}
            </div>

            <PWAInstallDrawerSection />

            {/* 3C. Liturgical Simulator (Admin) & Discreet Admin Link */}
            {(onOpenAdmin || (adminAccess.canEditCms && onOpenSimulator)) && (
              <div className="pt-2 border-t space-y-2.5" style={{ borderColor: 'var(--v-border)' }}>
                {adminAccess.canEditCms && onOpenSimulator && (
                  <button
                    type="button"
                    data-testid="drawer-open-simulator-btn"
                    onClick={() => {
                      setStudioDrawerOpen(false);
                      onOpenSimulator();
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors hover:opacity-90 min-h-[46px] cursor-pointer"
                    style={{
                      borderColor: 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-secondary)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <SlidersHorizontal
                        className="w-4 h-4 shrink-0"
                        style={{ color: 'var(--v-accent)' }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">
                          {uiLabel(lang, 'simulateDateTime')}
                        </div>
                        <div
                          className="text-[11px] truncate"
                          style={{ color: 'var(--v-text-muted)' }}
                        >
                          {uiLabel(lang, 'adminSimTitle')}
                        </div>
                      </div>
                    </div>
                    <ChevronRight
                      className="w-4 h-4 shrink-0"
                      style={{ color: 'var(--v-text-muted)' }}
                      aria-hidden="true"
                    />
                  </button>
                )}

                {onOpenAdmin && (
                  <button
                    type="button"
                    data-testid="drawer-admin-link"
                    onClick={() => {
                      setStudioDrawerOpen(false);
                      onOpenAdmin();
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors hover:opacity-90 min-h-[46px] cursor-pointer"
                    style={{
                      borderColor: adminAccess.canEditCms
                        ? 'color-mix(in srgb, var(--v-accent) 40%, var(--v-border))'
                        : 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-secondary)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ShieldCheck
                        className="w-4 h-4 shrink-0"
                        style={{
                          color: adminAccess.canEditCms
                            ? 'var(--v-accent)'
                            : 'var(--v-text-muted)',
                        }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">
                          {adminAccess.canEditCms
                            ? t('navAdmin', lang)
                            : uiLabel(lang, 'drawerAdminLinkLabel')}
                        </div>
                        <div
                          className="text-[11px] truncate"
                          style={{ color: 'var(--v-text-muted)' }}
                        >
                          {uiLabel(lang, 'drawerAdminLinkDesc')}
                        </div>
                      </div>
                    </div>
                    <ChevronRight
                      className="w-4 h-4 shrink-0"
                      style={{ color: 'var(--v-text-muted)' }}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
