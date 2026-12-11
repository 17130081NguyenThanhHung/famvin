import React from 'react';
import { Sparkles } from 'lucide-react';
import {
  COMPLINE_MARIAN_ANTIPHONS,
  COMPLINE_MARIAN_ORDER,
  type ComplineMarianId,
} from '../../data/hour-supplements';
import { pickLocalized } from '../../lib/i18n';

interface ComplineMarianSelectorProps {
  selectedId: ComplineMarianId;
  onSelect: (id: ComplineMarianId) => void;
  lang: string;
}

const HEADING_BY_LANG: Record<string, string> = {
  vi: 'CA VÃN KÍNH ĐỨC MẸ',
  en: 'MARIAN ANTIPHON',
  fr: 'ANTIENNE MARIALE',
  es: 'ANTÍFONA MARIANA',
  it: 'ANTIFONA MARIANA',
};

const OR_SEPARATOR_BY_LANG: Record<string, string> = {
  vi: 'HOẶC',
  en: 'OR',
  fr: 'OU',
  es: 'O',
  it: 'O',
};

export function ComplineMarianSelector({
  selectedId,
  onSelect,
  lang,
}: ComplineMarianSelectorProps) {
  const heading = HEADING_BY_LANG[lang] ?? HEADING_BY_LANG.vi;
  const orLabel = OR_SEPARATOR_BY_LANG[lang] ?? OR_SEPARATOR_BY_LANG.vi;

  return (
    <div
      data-testid="compline-marian-selector"
      className="space-y-1.5 pt-1 pb-2"
    >
      {/* Line 1: Compact liturgical heading */}
      <div
        className="flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold select-none"
        style={{ color: 'var(--v-rubric)' }}
      >
        <span aria-hidden="true">—</span>
        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{heading}</span>
      </div>

      {/* Line 2: Inline italic text tabs separated by subtle 'HOẶC' */}
      <div
        role="tablist"
        aria-label={heading}
        className="flex flex-wrap items-center gap-x-3 gap-y-1.5"
      >
        {COMPLINE_MARIAN_ORDER.map((id, idx) => {
          const def = COMPLINE_MARIAN_ANTIPHONS[id];
          const active = selectedId === id;
          const primaryLabel =
            pickLocalized(def.shortLabelByLang, lang) ?? def.shortLabelByLang.vi;
          const latinLabel = def.latinTitle;
          const showLatinSuffix =
            Boolean(latinLabel) &&
            !primaryLabel.toLowerCase().includes(latinLabel.toLowerCase());
          const fullLabel = showLatinSuffix
            ? `${primaryLabel} · ${latinLabel}`
            : primaryLabel;
          const isLast = idx === COMPLINE_MARIAN_ORDER.length - 1;

          return (
            <span key={id} className="inline-flex items-center gap-x-3">
              <button
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`compline-marian-tab-${id}`}
                onClick={() => onSelect(id)}
                className={
                  active
                    ? 'font-reader-rubric italic font-medium border-b-2 pb-0.5 transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2'
                    : 'font-reader-rubric italic font-normal border-b-2 border-transparent pb-0.5 transition-colors cursor-pointer text-left text-[var(--v-text-muted)] hover:text-[var(--v-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2'
                }
                style={
                  active
                    ? {
                        color: 'var(--v-rubric)',
                        borderBottomColor: 'var(--v-rubric)',
                      }
                    : undefined
                }
              >
                {fullLabel}
              </button>
              {!isLast && (
                <span
                  aria-hidden="true"
                  className="text-[11px] uppercase tracking-widest select-none"
                  style={{ color: 'var(--v-text-muted)', opacity: 0.65 }}
                >
                  {orLabel}
                </span>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}
