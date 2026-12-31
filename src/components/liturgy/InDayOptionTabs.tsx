import React from 'react';
import { getLiturgicalColorLabel, uiLabel } from '../../lib/i18n';
import { resolveLiturgicalHeroTheme } from '../../services/liturgical-hero-theme';
import type { InDayLiturgicalOption } from '../../types/liturgy';

export interface InDayOptionTabsProps {
  options: InDayLiturgicalOption[];
  selectedOptionId: string | null;
  onSelect: (option: InDayLiturgicalOption) => void;
  lang: string;
  title?: string;
  textPrimary?: string;
  textSecondary?: string;
}

export function formatCompactHeroOptionLabel(label: string): string {
  const trimmed = (label ?? '').trim();
  if (!trimmed) return '';

  const seasonalViMatch = /^Ngày thường trong mùa\s*\((.+)\)$/i.exec(trimmed);
  if (seasonalViMatch && seasonalViMatch[1].trim()) {
    return seasonalViMatch[1].trim();
  }

  const strippedGeneral = trimmed
    .replace(
      /^(?:Lịch chung:\s*|General Calendar:\s*|Calendrier général\s*:\s*|Calendario general:\s*|Calendario generale:\s*)/i,
      ''
    )
    .trim();

  return strippedGeneral || trimmed;
}

export function InDayOptionTabs({
  options,
  selectedOptionId,
  onSelect,
  lang,
  title,
  textPrimary = '#FFFFFF',
  textSecondary = 'rgba(255, 255, 255, 0.88)',
}: InDayOptionTabsProps) {
  if (options.length <= 1) return null;

  const ariaLabel = title || uiLabel(lang, 'inDayHint');

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-testid="in-day-option-tabs"
      className="mt-3 flex flex-nowrap sm:flex-wrap items-center justify-start gap-1.5 overflow-x-auto scrollbar-none w-full max-w-full"
    >
      {options.map((opt) => {
        const active = opt.optionId === selectedOptionId;
        const isComm = Boolean(opt.isCommemoration);
        const swatchTheme = resolveLiturgicalHeroTheme(opt.liturgicalColor);
        const colorName = getLiturgicalColorLabel(opt.liturgicalColor, lang);
        const chipTitle = `${opt.label} · ${opt.rankLabel}`;
        const compactLabel = formatCompactHeroOptionLabel(opt.label);

        return (
          <button
            key={opt.optionId}
            type="button"
            onClick={() => onSelect(opt)}
            aria-pressed={active}
            aria-label={`${chipTitle} · ${colorName}`}
            title={chipTitle}
            data-testid={`option-btn-${opt.celebrationSlug}`}
            data-option-type={opt.optionType}
            data-commemoration={isComm ? 'true' : undefined}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs backdrop-blur-sm whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              active
                ? 'bg-white/25 border-white/50 font-semibold shadow-sm'
                : 'bg-white/10 hover:bg-white/18 border-white/15 opacity-85'
            }`}
            style={{
              color: active ? textPrimary : textSecondary,
            }}
          >
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full shrink-0 border"
              style={{
                backgroundColor: swatchTheme.swatchBg,
                borderColor: swatchTheme.swatchBorder,
              }}
            />
            <span className="max-w-[230px] sm:max-w-[320px] truncate">{compactLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
