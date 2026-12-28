import React, { useState } from 'react';
import {
  BellRing,
  BookOpen,
  CheckCircle2,
  Columns2,
  Globe2,
  Languages,
  Moon,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Sun,
  Type,
  WifiOff,
  X,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { useAppData } from '../../context/AppDataContext';
import { getLiturgicalColorLabel, uiLabel } from '../../lib/i18n';
import {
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

export function ThemeStudioDrawer() {
  const {
    prefs,
    updatePrefs,
    resetTypographyDefaults,
    isStudioDrawerOpen,
    setStudioDrawerOpen,
    setNotificationModalOpen,
    setTimezoneModalOpen,
    notificationSchedule,
    dayLiturgicalColor,
    effectiveTimezone,
    isAutoTimezone,
    resetTimezoneToAuto,
  } = useStudio();
  const {
    cms,
    t,
    cachedDaysCount,
    userSyncStatus,
    lastUserSyncResult,
    lastSyncedAtIso,
    pwaUpdateReady,
    syncLatestData,
    applyPwaUpdate,
  } = useAppData();
  const [typographyResetFeedback, setTypographyResetFeedback] = useState(false);

  if (!isStudioDrawerOpen) return null;

  const lang = prefs.primaryLanguage;
  const activeLanguages = cms.languages.filter((l) => l.isActive);
  const currentDayColorLabel = getLiturgicalColorLabel(dayLiturgicalColor, lang);

  const handleResetTypography = () => {
    resetTypographyDefaults();
    setTypographyResetFeedback(true);
    window.setTimeout(() => setTypographyResetFeedback(false), 2400);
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
        className="w-full max-w-2xl mx-auto lg:mx-0 lg:max-w-md max-h-[86vh] lg:max-h-none lg:h-full overflow-y-auto px-5 sm:px-6 pt-3 pb-6 lg:py-6 rounded-t-3xl lg:rounded-none border-t lg:border-t-0 lg:border-l shadow-2xl pb-safe"
        style={{ backgroundColor: 'var(--v-bg-primary)', borderColor: 'var(--v-border)' }}
      >
        {/* Bottom Sheet Grab Handle (Mobile & iPad < 1024px) */}
        <div className="lg:hidden flex justify-center pb-3" aria-hidden="true">
          <span
            className="w-11 h-1.5 rounded-full opacity-40"
            style={{ backgroundColor: 'var(--v-text-muted)' }}
          />
        </div>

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
            className="p-2 rounded-lg hover:opacity-75 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-7 py-6 text-sm">
          {/* 0. Install App (PWA — visible on Mobile, iPad & Desktop) */}
          <PWAInstallDrawerSection />

          {/* 1. Background Modes */}
          <section className="space-y-3 pt-4 border-t" style={{ borderColor: 'var(--v-border)' }}>
            <h3 className="font-semibold">{uiLabel(lang, 'studioBgMode')}</h3>
            <div className="grid grid-cols-2 gap-2.5">
              {THEME_MODES.map((m) => {
                const active = prefs.themePresetSlug === m.slug;
                return (
                  <button
                    key={m.slug}
                    type="button"
                    onClick={() => updatePrefs({ themePresetSlug: m.slug })}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-lg border text-left transition-colors min-h-[44px]"
                    style={{
                      borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                      backgroundColor: active ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    <span style={{ color: active ? 'var(--v-accent)' : 'var(--v-text-muted)' }}>
                      {m.icon}
                    </span>
                    <span className="font-medium whitespace-nowrap truncate">
                      {uiLabel(lang, m.labelKey)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Liturgical Accent Color Sync */}
          <section className="space-y-3 pt-4 border-t" style={{ borderColor: 'var(--v-border)' }}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">{uiLabel(lang, 'studioAccentTitle')}</h3>
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.syncLiturgicalAccent}
                  onChange={(e) => updatePrefs({ syncLiturgicalAccent: e.target.checked })}
                />
                <span>
                  {uiLabel(lang, 'studioAccentAuto')} ({currentDayColorLabel})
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
                      className="flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium text-left"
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
          </section>

          {/* 3. Reading Layout */}
          <section className="space-y-3 pt-4 border-t" style={{ borderColor: 'var(--v-border)' }}>
            <h3 className="font-semibold flex items-center gap-2">
              <Columns2 className="w-4 h-4" aria-hidden="true" />
              <span>{uiLabel(lang, 'studioLayoutTitle')}</span>
            </h3>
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
                      updatePrefs({ readingLayout: l.id as StudioPreferences['readingLayout'] })
                    }
                    className="py-2.5 px-2 rounded-lg border text-xs font-medium text-center transition-colors min-h-[44px]"
                    style={{
                      borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                      backgroundColor: active ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
                      color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                    }}
                  >
                    {l.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Typography & Rubrics */}
          <section className="space-y-4 pt-4 border-t" style={{ borderColor: 'var(--v-border)' }}>
            <h3 className="font-semibold">{uiLabel(lang, 'studioFontSection')}</h3>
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
                  A-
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

            <label className="flex items-center justify-between gap-3 cursor-pointer py-1">
              <span>{uiLabel(lang, 'studioShowRubrics')}</span>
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors hover:opacity-85 min-h-[44px]"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                  color: 'var(--v-text-primary)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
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
          </section>

          {/* 5. Global i18n & Bilingual Mode */}
          <section className="space-y-4 pt-4 border-t" style={{ borderColor: 'var(--v-border)' }}>
            <h3 className="font-semibold flex items-center gap-2">
              <Languages className="w-4 h-4" aria-hidden="true" />
              <span>{uiLabel(lang, 'studioI18nSection')}</span>
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="studio-primary-lang"
                  className="block text-xs mb-1"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {uiLabel(lang, 'studioPrimaryLang')}
                </label>
                <select
                  id="studio-primary-lang"
                  value={prefs.primaryLanguage}
                  onChange={(e) => updatePrefs({ primaryLanguage: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border text-sm min-h-[44px]"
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
                  disabled={!prefs.bilingualEnabled}
                  onChange={(e) => updatePrefs({ secondaryLanguage: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border text-sm min-h-[44px] disabled:opacity-45"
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
            </div>

            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span>{uiLabel(lang, 'studioEnableBilingual')}</span>
              <input
                type="checkbox"
                checked={prefs.bilingualEnabled}
                onChange={(e) => updatePrefs({ bilingualEnabled: e.target.checked })}
              />
            </label>

            {prefs.bilingualEnabled && (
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
                        updatePrefs({ bilingualLayout: opt.id as 'SPLIT' | 'INTERLEAVED' })
                      }
                      className="py-2 px-3 rounded-lg border text-xs font-medium"
                      style={{
                        borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                        backgroundColor: active ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
                        color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* 6. Liturgical Timezone */}
          <section className="space-y-3 pt-4 border-t" style={{ borderColor: 'var(--v-border)' }}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold flex items-center gap-2">
                <Globe2 className="w-4 h-4" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                <span>{uiLabel(lang, 'tzStudioSection')}</span>
              </h3>
              <span
                className="px-2 py-0.5 rounded text-[11px] font-semibold"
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
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="drawer-open-timezone-btn"
                  onClick={() => {
                    setStudioDrawerOpen(false);
                    setTimezoneModalOpen(true);
                  }}
                  className="px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap min-h-[36px] cursor-pointer"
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
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap min-h-[36px] cursor-pointer"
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
          </section>

          {/* 7. Daily Push Notifications */}
          <section className="space-y-3 pt-4 border-t" style={{ borderColor: 'var(--v-border)' }}>
            <h3 className="font-semibold flex items-center gap-2">
              <BellRing className="w-4 h-4" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
              <span>{uiLabel(lang, 'notifStudioSection')}</span>
            </h3>
            <div
              className="rounded-xl border p-3.5 flex items-center justify-between gap-3"
              style={{
                borderColor: notificationSchedule.enabled ? 'var(--v-accent)' : 'var(--v-border)',
                backgroundColor: notificationSchedule.enabled
                  ? 'var(--v-accent-soft)'
                  : 'var(--v-bg-secondary)',
              }}
            >
              <div className="text-xs leading-relaxed">
                {notificationSchedule.enabled ? (
                  <div className="space-y-0.5 tabular-nums">
                    {(notificationSchedule.mode === 'MORNING_PRAYER' ||
                      notificationSchedule.mode === 'BOTH') && (
                      <div className="font-semibold">
                        {uiLabel(lang, 'notifTargetMorning')} · {notificationSchedule.morningPrayerTime}
                      </div>
                    )}
                    {(notificationSchedule.mode === 'MASS_READINGS' ||
                      notificationSchedule.mode === 'BOTH') && (
                      <div className="font-semibold">
                        {uiLabel(lang, 'notifTargetMass')} · {notificationSchedule.massReadingsTime}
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
                className="px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 min-h-[36px]"
                style={{
                  borderColor: 'var(--v-accent)',
                  backgroundColor: 'var(--v-bg-elevated)',
                  color: 'var(--v-accent)',
                }}
              >
                {uiLabel(lang, 'notifStudioConfigure')}
              </button>
            </div>
          </section>

          {/* 7. Cloud Data Sync & Offline Pack (for installed PWA & web readers) */}
          <section className="space-y-3 pt-4 border-t" style={{ borderColor: 'var(--v-border)' }}>
            <h3 className="font-semibold flex items-center gap-2">
              <RefreshCw className="w-4 h-4" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
              <span>{uiLabel(lang, 'syncDataTitle')}</span>
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
              {uiLabel(lang, 'syncDataDesc')}
            </p>
            <div
              className="rounded-xl border p-3.5 space-y-3"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
              }}
            >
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
                <span className="font-medium">v{cms.version}</span>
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
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-60 min-h-[44px]"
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
                      lastUserSyncResult.status === 'offline' || lastUserSyncResult.status === 'error'
                        ? 'var(--v-rubric)'
                        : 'var(--v-accent)',
                    backgroundColor: 'var(--v-bg-elevated)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  {lastUserSyncResult.status === 'offline' || lastUserSyncResult.status === 'error' ? (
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
                  className="w-full px-3 py-2 rounded-lg border text-xs font-semibold transition-opacity hover:opacity-85 min-h-[36px]"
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
          </section>
        </div>
      </aside>
    </div>
  );
}
