import React, { useMemo } from 'react';
import {
  Bell,
  BellRing,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Users,
} from 'lucide-react';
import type { InDayLiturgicalOption, LiturgicalColor } from '../../types/liturgy';
import {
  resolveLiturgicalHeroTheme,
  shouldShowHeroTodayButton,
  shouldShowVietnameseLunar,
} from '../../services/liturgical-hero-theme';
import { convertIsoToVietnameseLunar } from '../../services/vietnamese-lunar-calendar';
import { getIntlLocale, getLiturgicalColorLabel, uiLabel } from '../../lib/i18n';
import { InDayOptionTabs, formatCompactHeroOptionLabel } from './InDayOptionTabs';

export { formatCompactHeroOptionLabel };

export interface LiturgicalDayHeroCardProps {
  localDateISO: string;
  todayISO: string;
  lang: string;
  color: LiturgicalColor;
  rankLabel: string;
  title: string;
  subtitle?: string | null;
  slug?: string;
  psalterWeekLabel: string;
  liturgicalCycleShortLabel: string;
  seasonalContextTitle?: string | null;
  calendarSourceLabel?: string | null;
  seasonTransitionNote?: string | null;
  transferredFromNotice?: string | null;
  firstVespersNote?: string | null;
  roseOptionalVioletNote?: string | null;
  vietnameseTraditionalLunarLabel?: string | null;
  formattedHeroQuote?: string | null;
  canChangeDate: boolean;
  onPrevDay: () => void;
  onNextDay: () => void;
  onJumpToToday: () => void;
  onOpenDatePicker: () => void;
  // 3 Frosted-Glass Quick Action Chips (bottom row inside Hero Card)
  branchCode: string;
  branchName?: string;
  onOpenBranchModal: () => void;
  notificationEnabled: boolean;
  notificationTimeLabel?: string | null;
  onOpenNotificationModal: () => void;
  localTimeDisplay: string;
  ianaTimezone: string;
  isAutoTimezone: boolean;
  isSimulationEnabled?: boolean;
  onOpenTimezoneModal: () => void;
  // Compact In-Day Liturgical Options (rendered only when inDayOptions.length > 1)
  inDayOptions?: InDayLiturgicalOption[];
  selectedOptionId?: string | null;
  onSelectInDayOption?: (option: InDayLiturgicalOption) => void;
  inDayOptionsTitle?: string;
}

function formatHeroSolarDateHeader(localDateISO: string, lang: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDateISO.trim());
  if (!match) return localDateISO;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const locale = getIntlLocale(lang);

  try {
    const weekday = new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      timeZone: 'UTC',
    }).format(dt);
    const monthName = new Intl.DateTimeFormat(locale, {
      month: 'long',
      timeZone: 'UTC',
    }).format(dt);
    const capWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);

    if (lang === 'vi') {
      return `${capWeekday}, ${monthName}, năm ${year}`;
    }
    if (lang === 'es') {
      return `${capWeekday}, ${monthName} de ${year}`;
    }
    return `${capWeekday}, ${monthName} ${year}`;
  } catch {
    return localDateISO;
  }
}

const FROSTED_CHIP_BASE_CLASS =
  'bg-white/12 hover:bg-white/20 border border-white/20 backdrop-blur-sm rounded-full px-3 py-1.5 text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer max-w-full';

export function LiturgicalDayHeroCard({
  localDateISO,
  todayISO,
  lang,
  color,
  rankLabel,
  title,
  subtitle,
  slug,
  psalterWeekLabel,
  liturgicalCycleShortLabel,
  seasonalContextTitle,
  calendarSourceLabel,
  seasonTransitionNote,
  transferredFromNotice,
  firstVespersNote,
  roseOptionalVioletNote,
  vietnameseTraditionalLunarLabel,
  formattedHeroQuote,
  canChangeDate,
  onPrevDay,
  onNextDay,
  onJumpToToday,
  onOpenDatePicker,
  branchCode,
  branchName,
  onOpenBranchModal,
  notificationEnabled,
  notificationTimeLabel,
  onOpenNotificationModal,
  localTimeDisplay,
  ianaTimezone,
  isAutoTimezone,
  isSimulationEnabled = false,
  onOpenTimezoneModal,
  inDayOptions,
  selectedOptionId = null,
  onSelectInDayOption,
  inDayOptionsTitle,
}: LiturgicalDayHeroCardProps) {
  const heroTheme = useMemo(() => resolveLiturgicalHeroTheme(color), [color]);
  const showTodayBtn = useMemo(
    () => shouldShowHeroTodayButton(localDateISO, todayISO),
    [localDateISO, todayISO]
  );
  const showVietnameseLunar = useMemo(() => shouldShowVietnameseLunar(lang), [lang]);

  const solarDayNumber = useMemo(() => {
    const match = /^\d{4}-\d{2}-(\d{2})$/.exec(localDateISO.trim());
    return match ? String(Number(match[1])) : localDateISO;
  }, [localDateISO]);

  const solarHeaderLine = useMemo(
    () => formatHeroSolarDateHeader(localDateISO, lang),
    [localDateISO, lang]
  );

  const vietnameseLunar = useMemo(() => {
    if (!showVietnameseLunar) return null;
    return convertIsoToVietnameseLunar(localDateISO);
  }, [showVietnameseLunar, localDateISO]);

  const vestmentColorLabel = useMemo(
    () => getLiturgicalColorLabel(color, lang),
    [color, lang]
  );

  return (
    <section
      data-testid="liturgical-day-hero-card"
      data-liturgical-color={heroTheme.colorKey}
      className="relative w-full overflow-hidden rounded-2xl border shadow-sm"
      style={{
        borderColor: heroTheme.borderColor,
        backgroundImage: heroTheme.gradient,
        color: heroTheme.textPrimary,
      }}
    >
      <div className="relative w-full p-5 sm:p-6 lg:p-7 flex flex-col justify-between gap-4 sm:gap-5 overflow-hidden">
        {/* Subtle Liturgical Cross Watermark */}
        <svg
          aria-hidden="true"
          viewBox="0 0 180 240"
          fill="none"
          className="pointer-events-none select-none absolute -right-4 top-1/2 -translate-y-1/2 w-40 h-52 sm:w-48 sm:h-64"
          style={{ opacity: heroTheme.watermarkOpacity, color: '#FFFFFF' }}
        >
          <rect x="78" y="14" width="24" height="212" rx="4" fill="currentColor" />
          <rect x="26" y="66" width="128" height="24" rx="4" fill="currentColor" />
          <circle cx="90" cy="78" r="34" stroke="currentColor" strokeWidth="6" />
        </svg>

        {/* Top Bar: Localized Solar Date (left) + Today Pill & Prev/Next Arrows (right) */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <button
            type="button"
            data-testid="hero-solar-date-btn"
            onClick={onOpenDatePicker}
            disabled={!canChangeDate}
            aria-label={uiLabel(lang, 'heroOpenDatePickerAria')}
            title={uiLabel(lang, 'chooseLiturgicalDate')}
            className="group inline-flex items-center gap-2 text-left text-xs sm:text-sm font-medium tracking-wide transition-opacity hover:opacity-100 disabled:cursor-default cursor-pointer min-h-[36px] min-w-0"
            style={{ color: heroTheme.textSecondary }}
          >
            <span className="truncate underline-offset-4 group-hover:underline">
              {solarHeaderLine}
            </span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {showTodayBtn && (
              <button
                type="button"
                data-testid="liturgy-today-btn"
                onClick={onJumpToToday}
                title={uiLabel(lang, 'todayTooltip')}
                className="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-transform active:scale-[0.98] hover:opacity-95 min-h-[34px] shadow-xs cursor-pointer"
                style={{
                  backgroundColor: heroTheme.todayPillBg,
                  color: heroTheme.todayPillText,
                }}
              >
                {uiLabel(lang, 'todayLabel')}
              </button>
            )}

            {canChangeDate && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  data-testid="hero-prev-day-btn"
                  onClick={onPrevDay}
                  aria-label={uiLabel(lang, 'prevDay')}
                  title={uiLabel(lang, 'prevDay')}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border transition-opacity hover:opacity-90 active:scale-[0.96] cursor-pointer"
                  style={{
                    backgroundColor: heroTheme.controlBg,
                    borderColor: heroTheme.controlBorder,
                    color: heroTheme.textPrimary,
                  }}
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-testid="hero-next-day-btn"
                  onClick={onNextDay}
                  aria-label={uiLabel(lang, 'nextDay')}
                  title={uiLabel(lang, 'nextDay')}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border transition-opacity hover:opacity-90 active:scale-[0.96] cursor-pointer"
                  style={{
                    backgroundColor: heroTheme.controlBg,
                    borderColor: heroTheme.controlBorder,
                    color: heroTheme.textPrimary,
                  }}
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Center Prominent Row: Big Lora Solar Day Number + Meta (Left) | Vietnamese Lunar Block (Right, vi only) */}
        <div className="relative z-10 flex flex-wrap sm:flex-nowrap items-end justify-between gap-4">
          <div className="flex items-end gap-3.5 sm:gap-4 min-w-0">
            <button
              type="button"
              data-testid="hero-day-number-btn"
              onClick={onOpenDatePicker}
              disabled={!canChangeDate}
              aria-label={uiLabel(lang, 'heroOpenDatePickerAria')}
              title={uiLabel(lang, 'chooseLiturgicalDate')}
              className="group relative inline-flex items-baseline gap-1.5 text-left transition-transform active:scale-[0.98] disabled:cursor-default cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white rounded-xl"
              style={{ color: heroTheme.textPrimary }}
            >
              <span className="font-editorial text-5xl sm:text-6xl font-bold leading-none tracking-tight tabular-nums">
                {solarDayNumber}
              </span>
              {canChangeDate && (
                <Calendar
                  className="w-4 h-4 sm:w-[18px] sm:h-[18px] opacity-75 group-hover:opacity-100 transition-opacity shrink-0 mb-1"
                  aria-hidden="true"
                />
              )}
            </button>

            {/* Concise Psalter Week, Cycle & Liturgical Color metadata */}
            <div
              data-testid="liturgical-hero-meta"
              className="flex flex-col gap-1 pb-0.5 min-w-0"
            >
              <div
                className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-[13px] font-medium"
                style={{ color: heroTheme.textSecondary }}
              >
                <span>{psalterWeekLabel}</span>
                <span aria-hidden="true" style={{ color: heroTheme.textMuted }}>
                  ·
                </span>
                <span data-testid="liturgical-cycle-label">{liturgicalCycleShortLabel}</span>
              </div>
              <div
                className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs"
                style={{ color: heroTheme.textMuted }}
              >
                <span
                  aria-hidden="true"
                  className="inline-block w-2 h-2 rounded-full border shrink-0"
                  style={{
                    backgroundColor: heroTheme.swatchBg,
                    borderColor: heroTheme.swatchBorder,
                  }}
                />
                <span>{vestmentColorLabel}</span>
                {color === 'ROSE' && roseOptionalVioletNote && (
                  <span
                    data-testid="rose-optional-violet-note"
                    className="italic opacity-90"
                  >
                    ({roseOptionalVioletNote})
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Vietnamese Lunar Calendar Block — STRICTLY rendered ONLY when lang === 'vi' */}
          {showVietnameseLunar && vietnameseLunar && (
            <div
              data-testid="hero-lunar-calendar"
              aria-label={uiLabel(lang, 'heroLunarCalendarLabel')}
              className="shrink-0 pl-4 sm:pl-5 border-l text-left sm:text-right"
              style={{ borderColor: heroTheme.dividerColor }}
            >
              <p
                className="font-editorial text-base sm:text-lg font-semibold leading-snug tabular-nums"
                style={{ color: heroTheme.textPrimary }}
              >
                {vietnameseLunar.formattedDateLine}
              </p>
              <p
                className="text-xs sm:text-[13px] font-medium leading-snug"
                style={{ color: heroTheme.textMuted }}
              >
                {vietnameseLunar.formattedYearLine}
              </p>
              {vietnameseTraditionalLunarLabel && (
                <p
                  data-testid="vietnamese-lunar-date-label"
                  className="text-[11px] font-semibold mt-0.5"
                  style={{ color: heroTheme.textSecondary }}
                >
                  {vietnameseTraditionalLunarLabel}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Feast Heading, Seasonal / Calendar Context, Motto & 3 Frosted-Glass Chips */}
        <div
          className="relative z-10 pt-4 border-t"
          style={{ borderColor: heroTheme.dividerColor }}
        >
          <div className="space-y-1.5">
            <p
              data-testid="hero-rank-label"
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: heroTheme.textMuted }}
            >
              {rankLabel}
            </p>

            <h1
              className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight leading-snug"
              style={{ color: heroTheme.textPrimary }}
            >
              {title}
            </h1>

            {subtitle && (
              <p
                className="text-sm sm:text-[15px] leading-relaxed"
                style={{ color: heroTheme.textSecondary }}
              >
                {subtitle}
              </p>
            )}

            {(seasonalContextTitle || calendarSourceLabel) && slug !== 'seasonal-default' && (
              <p
                className="text-xs sm:text-[13px] flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5"
                style={{ color: heroTheme.textMuted }}
              >
                {seasonalContextTitle && <span>{seasonalContextTitle}</span>}
                {seasonalContextTitle && calendarSourceLabel && <span aria-hidden="true">·</span>}
                {calendarSourceLabel && <span className="italic">{calendarSourceLabel}</span>}
              </p>
            )}

            {formattedHeroQuote && (
              <p
                data-testid="homepage-hero-quote"
                className="text-xs sm:text-[13px] italic pt-0.5"
                style={{ color: heroTheme.textSecondary }}
              >
                {formattedHeroQuote}
              </p>
            )}

            {seasonTransitionNote && (
              <p
                data-testid="season-transition-note"
                className="text-xs italic pt-0.5"
                style={{ color: heroTheme.textSecondary }}
              >
                {seasonTransitionNote}
              </p>
            )}

            {transferredFromNotice && (
              <p
                data-testid="transferred-solemnity-notice"
                className="text-xs italic pt-0.5"
                style={{ color: heroTheme.textSecondary }}
              >
                {transferredFromNotice}
              </p>
            )}

            {firstVespersNote && (
              <p
                className="text-xs sm:text-sm italic pt-0.5"
                style={{ color: heroTheme.textSecondary }}
              >
                {firstVespersNote}
              </p>
            )}
          </div>

          {/* Compact In-Day Liturgical Options Segmented Chip Bar (rendered ONLY when > 1 option) */}
          {inDayOptions && inDayOptions.length > 1 && onSelectInDayOption && (
            <InDayOptionTabs
              options={inDayOptions}
              selectedOptionId={selectedOptionId}
              onSelect={onSelectInDayOption}
              lang={lang}
              title={inDayOptionsTitle}
              textPrimary={heroTheme.textPrimary}
              textSecondary={heroTheme.textSecondary}
            />
          )}

          {/* Bottom Row: 3 Frosted-Glass Quick Action Chips */}
          <div
            data-testid="hero-quick-chips"
            className={`border-t border-white/15 pt-3 ${
              inDayOptions && inDayOptions.length > 1 ? 'mt-3' : 'mt-4'
            } flex flex-wrap items-center gap-2`}
          >
            {/* 1. Branch Chip (CM / DC) */}
            <button
              type="button"
              data-testid="hero-branch-chip"
              aria-haspopup="dialog"
              title={
                branchName
                  ? `${uiLabel(lang, 'branchPrefix')} ${branchName}`
                  : `${uiLabel(lang, 'branchPrefix')} ${branchCode}`
              }
              onClick={onOpenBranchModal}
              className={FROSTED_CHIP_BASE_CLASS}
              style={{ color: heroTheme.textPrimary }}
            >
              <Users className="w-3.5 h-3.5 shrink-0 opacity-90" aria-hidden="true" />
              <span className="font-medium whitespace-nowrap">
                {uiLabel(lang, 'branchPrefix')}{' '}
                <strong className="font-semibold">{branchCode}</strong>
              </span>
            </button>

            {/* 2. Daily Prayer Reminders Chip */}
            <button
              type="button"
              data-testid="hero-notif-chip"
              aria-haspopup="dialog"
              onClick={onOpenNotificationModal}
              className={`${FROSTED_CHIP_BASE_CLASS} tabular-nums`}
              style={{ color: heroTheme.textPrimary }}
            >
              {notificationEnabled ? (
                <BellRing className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Bell className="w-3.5 h-3.5 shrink-0 opacity-90" aria-hidden="true" />
              )}
              <span className="font-medium whitespace-nowrap">
                {uiLabel(lang, 'notifButtonLabel')}
                {notificationEnabled && notificationTimeLabel ? ` · ${notificationTimeLabel}` : ''}
              </span>
            </button>

            {/* 3. Clock & Timezone Chip */}
            <button
              type="button"
              data-testid="timezone-selector-btn"
              aria-haspopup="dialog"
              aria-label={uiLabel(lang, 'tzSelectAria')}
              title={uiLabel(lang, 'tzButtonTooltip')}
              onClick={onOpenTimezoneModal}
              className={`${FROSTED_CHIP_BASE_CLASS} tabular-nums`}
              style={{ color: heroTheme.textPrimary }}
            >
              <Clock className="w-3.5 h-3.5 shrink-0 opacity-90" aria-hidden="true" />
              <span className="font-semibold whitespace-nowrap">{localTimeDisplay}</span>
              <span aria-hidden="true" style={{ color: heroTheme.textMuted }}>
                ·
              </span>
              <span className="truncate max-w-[140px] sm:max-w-[200px]">{ianaTimezone}</span>
              {!isSimulationEnabled && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold leading-none whitespace-nowrap ${
                    isAutoTimezone ? 'bg-white/15' : 'bg-white/25'
                  }`}
                  style={{ color: heroTheme.textPrimary }}
                >
                  {isAutoTimezone
                    ? uiLabel(lang, 'tzBadgeAuto')
                    : uiLabel(lang, 'tzBadgeManual')}
                </span>
              )}
              <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
