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

  return (
    <div
      className="space-y-2 py-0.5"
      role="group"
      aria-label={label}
      data-testid="compline-marian-selector"
    >
      <p
        className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider leading-none"
        style={{ color: 'var(--v-rubric)' }}
      >
        {label}
      </p>

      <div className="flex flex-nowrap overflow-x-auto scrollbar-none gap-2 pb-1 -mx-1 px-1 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap sm:overflow-visible">
        {COMPLINE_MARIAN_ORDER.map((id) => {
          const def = COMPLINE_MARIAN_ANTIPHONS[id];
          const active = selectedId === id;
          const primaryLabel =
            pickLocalized(def.shortLabelByLang, lang) ?? def.shortLabelByLang.vi;
          const latinLabel = def.latinTitle;
          const showLatinSuffix =
            Boolean(latinLabel) &&
            !primaryLabel.toLowerCase().includes(latinLabel.toLowerCase());

          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(id)}
              className={`h-8 sm:h-9 px-3 rounded-full border text-xs sm:text-[13px] leading-none whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
                active
                  ? 'bg-amber-800 border-amber-800 text-white shadow-sm dark:bg-amber-700 dark:border-amber-700'
                  : 'bg-white/80 border-stone-200 text-stone-700 hover:bg-stone-100 hover:border-stone-300 dark:bg-stone-900/75 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800'
              }`}
            >
              <span className="font-medium">{primaryLabel}</span>
              {showLatinSuffix && (
                <>
                  <span
                    aria-hidden="true"
                    className={active ? 'opacity-65' : 'opacity-45'}
                  >
                    ·
                  </span>
                  <span className="italic opacity-80 font-normal">
                    {latinLabel}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
