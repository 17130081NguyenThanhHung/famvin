import React from 'react';
import { useStudio } from '../../context/StudioContext';
import { getLiturgicalColorLabel, uiLabel } from '../../lib/i18n';
import type { InDayLiturgicalOption, LiturgicalColor } from '../../types/liturgy';

interface InDayOptionTabsProps {
  title: string;
  options: InDayLiturgicalOption[];
  selectedOptionId: string | null;
  onSelect: (option: InDayLiturgicalOption) => void;
}

const VESTMENT_DOT_STYLES: Record<LiturgicalColor, { bg: string; border: string }> = {
  WHITE: { bg: '#FFFDF7', border: '#B48222' },
  RED: { bg: '#B91C1C', border: '#991B1B' },
  VIOLET: { bg: '#6D28D9', border: '#5B21B6' },
  GREEN: { bg: '#15803D', border: '#166534' },
  ROSE: { bg: '#DB2777', border: '#9D174D' },
  BLACK: { bg: '#1F2937', border: '#4B5563' },
};

export function InDayOptionTabs({
  title,
  options,
  selectedOptionId,
  onSelect,
}: InDayOptionTabsProps) {
  const { prefs } = useStudio();
  if (options.length <= 1) return null;

  const gridCols =
    options.length === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : options.length === 3
        ? 'grid-cols-1 md:grid-cols-3'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <section
      aria-label={title}
      data-testid="in-day-option-tabs"
      className="rounded-xl border p-3.5 sm:p-4"
      style={{
        backgroundColor: 'var(--v-bg-secondary)',
        borderColor: 'var(--v-border)',
      }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
        <p
          className="text-xs font-semibold uppercase tracking-wider"
          style={{ color: 'var(--v-text-muted)' }}
        >
          {title}
        </p>
        <p className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
          {uiLabel(prefs.primaryLanguage, 'inDayHint')}
        </p>
      </div>

      <div className={`grid ${gridCols} gap-2`}>
        {options.map((opt) => {
          const active = opt.optionId === selectedOptionId;
          const isComm = Boolean(opt.isCommemoration);
          const swatch = VESTMENT_DOT_STYLES[opt.liturgicalColor] ?? VESTMENT_DOT_STYLES.GREEN;
          return (
            <button
              key={opt.optionId}
              type="button"
              onClick={() => onSelect(opt)}
              aria-pressed={active}
              data-testid={`option-btn-${opt.celebrationSlug}`}
              data-option-type={opt.optionType}
              data-commemoration={isComm ? 'true' : undefined}
              className="text-left px-3.5 py-2.5 rounded-lg border transition-all min-h-[48px] cursor-pointer"
              style={{
                borderColor: active
                  ? isComm
                    ? 'var(--v-rubric)'
                    : 'var(--v-accent)'
                  : 'var(--v-border)',
                backgroundColor: active ? 'var(--v-bg-elevated)' : 'transparent',
                color: 'var(--v-text-primary)',
                boxShadow: active ? '0 1px 4px rgba(0,0,0,0.06)' : undefined,
              }}
            >
              <div
                className="text-xs font-semibold leading-snug"
                style={{
                  color: active
                    ? isComm
                      ? 'var(--v-rubric)'
                      : 'var(--v-accent)'
                    : 'var(--v-text-primary)',
                }}
              >
                {opt.label}
              </div>
              <div
                className="text-[11px] mt-1.5 flex items-center gap-1.5 truncate"
                style={{ color: 'var(--v-text-muted)' }}
              >
                <span
                  aria-hidden="true"
                  className="inline-block w-2.5 h-2.5 rounded-full shrink-0 border"
                  style={{
                    backgroundColor: swatch.bg,
                    borderColor: swatch.border,
                  }}
                />
                <span className="truncate">
                  {opt.rankLabel} · {getLiturgicalColorLabel(opt.liturgicalColor, prefs.primaryLanguage)}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
