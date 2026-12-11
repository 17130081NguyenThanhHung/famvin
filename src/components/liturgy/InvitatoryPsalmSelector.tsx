import React from 'react';
import { BookOpen } from 'lucide-react';
import {
  INVITATORY_PSALM_ORDER,
  INVITATORY_PSALMS,
  type InvitatoryPsalmId,
} from '../../data/invitatory-psalms';
import { pickLocalized } from '../../lib/i18n';

interface InvitatoryPsalmSelectorProps {
  selectedId: InvitatoryPsalmId;
  onSelect: (id: InvitatoryPsalmId) => void;
  lang: string;
}

const HEADING_BY_LANG: Record<string, string> = {
  vi: 'THÁNH VỊNH GIÁO ĐẦU',
  en: 'INVITATORY PSALM',
  fr: 'PSAUME INVITATOIRE',
  es: 'SALMO INVITATORIO',
  it: 'SALMO INVITATORIO',
};

const OR_SEPARATOR_BY_LANG: Record<string, string> = {
  vi: 'HOẶC',
  en: 'OR',
  fr: 'OU',
  es: 'O',
  it: 'O',
};

export function InvitatoryPsalmSelector({
  selectedId,
  onSelect,
  lang,
}: InvitatoryPsalmSelectorProps) {
  const heading = HEADING_BY_LANG[lang] ?? HEADING_BY_LANG.vi;
  const orLabel = OR_SEPARATOR_BY_LANG[lang] ?? OR_SEPARATOR_BY_LANG.vi;

  return (
    <div
      data-testid="invitatory-psalm-selector"
      className="space-y-1.5 pt-1 pb-2"
    >
      {/* Line 1: Compact liturgical heading */}
      <div
        className="flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold select-none"
        style={{ color: 'var(--v-rubric)' }}
      >
        <span aria-hidden="true">—</span>
        <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{heading}</span>
      </div>

      {/* Line 2: Inline italic text tabs separated by subtle 'HOẶC' */}
      <div
        role="tablist"
        aria-label={heading}
        className="flex flex-wrap items-center gap-x-3 gap-y-1.5"
      >
        {INVITATORY_PSALM_ORDER.map((id, idx) => {
          const def = INVITATORY_PSALMS[id];
          const active = selectedId === id;
          const tabLabel = pickLocalized(def.shortLabelByLang, lang) ?? def.citation;

          return (
            <React.Fragment key={id}>
              {idx > 0 && (
                <span
                  aria-hidden="true"
                  className="text-[11px] uppercase tracking-widest select-none"
                  style={{ color: 'var(--v-text-muted)', opacity: 0.65 }}
                >
                  {orLabel}
                </span>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`invitatory-psalm-tab-${id}`}
                onClick={() => onSelect(id)}
                className={
                  active
                    ? 'font-reader-rubric italic font-medium border-b-2 pb-0.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2'
                    : 'font-reader-rubric italic font-normal border-b-2 border-transparent pb-0.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 text-[var(--v-text-muted)] hover:text-[var(--v-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2'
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
                {tabLabel}
              </button>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

