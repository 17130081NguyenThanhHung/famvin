import React from 'react';
import { useStudio } from '../../context/StudioContext';
import { uiLabel } from '../../lib/i18n';
import type { InDayLiturgicalOption } from '../../types/liturgy';

interface InDayOptionTabsProps {
  title: string;
  options: InDayLiturgicalOption[];
  selectedOptionId: string | null;
  onSelect: (option: InDayLiturgicalOption) => void;
}

export function InDayOptionTabs({
  title,
  options,
  selectedOptionId,
  onSelect,
}: InDayOptionTabsProps) {
  const { prefs } = useStudio();
  if (options.length <= 1) return null;

  return (
    <section
      aria-label={title}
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {options.map((opt) => {
          const active = opt.optionId === selectedOptionId;
          return (
            <button
              key={opt.optionId}
              type="button"
              onClick={() => onSelect(opt)}
              aria-pressed={active}
              className="text-left px-3.5 py-2.5 rounded-lg border transition-all min-h-[48px]"
              style={{
                borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                backgroundColor: active ? 'var(--v-bg-elevated)' : 'transparent',
                color: 'var(--v-text-primary)',
                boxShadow: active ? '0 1px 4px rgba(0,0,0,0.06)' : undefined,
              }}
            >
              <div
                className="text-xs font-semibold leading-snug"
                style={{ color: active ? 'var(--v-accent)' : 'var(--v-text-primary)' }}
              >
                {opt.label}
              </div>
              <div
                className="text-[11px] mt-1 truncate"
                style={{ color: 'var(--v-text-muted)' }}
              >
                {opt.rankLabel}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
