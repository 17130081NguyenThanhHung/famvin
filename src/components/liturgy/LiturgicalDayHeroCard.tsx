import React, { useMemo } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import type { LiturgicalColor } from '../../types/liturgy';
import {
  resolveLiturgicalHeroTheme,
  shouldShowHeroTodayButton,
  shouldShowVietnameseLunar,
} from '../../services/liturgical-hero-theme';
import { convertIsoToVietnameseLunar } from '../../services/vietnamese-lunar-calendar';
import { getIntlLocale, getLiturgicalColorLabel, uiLabel } from '../../lib/i18n';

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
  sundayCycleBannerLabel: string;
  seasonalContextTitle?: string | null;
  calendarSourceLabel?: string | null;
  seasonTransitionNote?: string | null;
  transferredFromNotice?: string | null;
  firstVespersNote?: string | null;
  roseOptionalVioletNote?: string | null;
  vietnameseTraditionalLunarLabel?: string | null;
  canChangeDate: boolean;
  onPrevDay: () => void;
  onNextDay: () => void;
  onJumpToToday: () => void;
  onOpenDatePicker: () => void;
  // Admin Hero Banner (right column on desktop)
  activeHeroImageUrl: string;
  showHeroOverlay: boolean;
  formattedHeroQuote: string;
  onHeroImageError: () => void;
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
  sundayCycleBannerLabel,
  seasonalContextTitle,
  calendarSourceLabel,
  seasonTransitionNote,
  transferredFromNotice,
  firstVespersNote,
  roseOptionalVioletNote,
  vietnameseTraditionalLunarLabel,
  canChangeDate,
  onPrevDay,
  onNextDay,
  onJumpToToday,
  onOpenDatePicker,
  activeHeroImageUrl,
  showHeroOverlay,
  formattedHeroQuote,
  onHeroImageError,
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
      className="relative overflow-hidden rounded-2xl border shadow-sm"
      style={{
        borderColor: heroTheme.borderColor,
      }}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Dynamic Liturgical Color Hero Surface */}
        <div
          className="relative lg:col-span-7 p-5 sm:p-6 lg:p-7 flex flex-col justify-between gap-5 overflow-hidden"
          style={{
            backgroundImage: heroTheme.gradient,
            color: heroTheme.textPrimary,
          }}
        >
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

          {/* Bottom Row: Liturgical Rank + Feast Heading + Seasonal / Calendar Context */}
          <div
            className="relative z-10 pt-4 border-t space-y-1.5"
            style={{ borderColor: heroTheme.dividerColor }}
          >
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
        </div>

        {/* Preserved Admin Hero Banner Column (right column on lg:, compact banner below on mobile) */}
        <div
          data-testid="homepage-hero-banner"
          className="lg:col-span-5 relative h-36 sm:h-44 lg:h-auto lg:min-h-full bg-stone-900"
        >
          <img
            src={activeHeroImageUrl}
            alt={uiLabel(lang, 'heroImageAlt')}
            referrerPolicy="no-referrer"
            onError={onHeroImageError}
            className="w-full h-full object-cover"
          />
          <div
            data-testid="homepage-hero-overlay"
            className={`absolute inset-0 ${
              showHeroOverlay
                ? 'bg-gradient-to-t from-black/70 via-black/25 to-transparent'
                : ''
            } flex items-end p-4 sm:p-5`}
          >
            <div className="text-white space-y-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
              <p className="text-[11px] sm:text-xs uppercase tracking-widest opacity-85">
                {sundayCycleBannerLabel}
              </p>
              {formattedHeroQuote && (
                <p
                  data-testid="homepage-hero-quote"
                  className="font-editorial text-base sm:text-lg italic opacity-95"
                >
                  {formattedHeroQuote}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
