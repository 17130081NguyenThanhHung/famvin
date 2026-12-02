import React from 'react';
import {
  COMPLINE_MARIAN_ANTIPHONS,
  COMPLINE_MARIAN_ORDER,
  type ComplineMarianId,
} from '../../data/hour-supplements';
import { pickLocalized, uiLabel } from '../../lib/i18n';

interface ComplineMarianSelectorProps {
  selectedId: ComplineMarianId;
  onSelect: (id: ComplineMarianId) => void;
  lang: string;
}

export function ComplineMarianSelector({
  selectedId,
  onSelect,
  lang,
}: ComplineMarianSelectorProps) {
  const label = uiLabel(lang, 'complineMarianSelectLabel');
  const note = uiLabel(lang, 'complineMarianSelectNote');

  return (
    <div
      className="rounded-xl border p-3 sm:p-3.5 space-y-2.5"
      style={{
        backgroundColor: 'var(--v-bg-secondary)',
        borderColor: 'var(--v-border)',
      }}
      role="group"
      aria-label={label}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-1.5">
        <span
          className="text-xs font-semibold uppercase tracking-wider"
          style={{ color: 'var(--v-rubric)' }}
        >
          {label}
        </span>
        <span className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
          {note}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
        {COMPLINE_MARIAN_ORDER.map((id) => {
          const def = COMPLINE_MARIAN_ANTIPHONS[id];
          const active = selectedId === id;
          const btnLabel =
            pickLocalized(def.shortLabelByLang, lang) ?? def.shortLabelByLang.vi;
          const hint =
            pickLocalized(def.seasonHintByLang, lang) ?? def.latinTitle;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(id)}
              className="px-3 py-2 rounded-lg border text-left transition-colors min-h-[44px] flex flex-col justify-center"
              style={{
                borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-elevated)',
                color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
              }}
            >
              <span className="text-xs font-semibold leading-snug">{btnLabel}</span>
              <span
                className="text-[11px] leading-tight mt-0.5"
                style={{
                  color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-muted)',
                  opacity: active ? 0.88 : 1,
                }}
              >
                {hint}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
