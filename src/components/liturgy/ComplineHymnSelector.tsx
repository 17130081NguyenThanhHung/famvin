import React from 'react';
import { Music } from 'lucide-react';
import {
  COMPLINE_HYMN_ORDER,
  type ComplineHymnId,
} from '../../data/hour-supplements';

interface ComplineHymnSelectorProps {
  selectedId: ComplineHymnId;
  onSelect: (id: ComplineHymnId) => void;
  lang: string;
}

const HEADING_BY_LANG: Record<string, string> = {
  vi: 'THÁNH THI',
  en: 'HYMN',
  fr: 'HYMNE',
  es: 'HIMNO',
  it: 'INNO',
};

const OR_SEPARATOR_BY_LANG: Record<string, string> = {
  vi: 'HOẶC',
  en: 'OR',
  fr: 'OU',
  es: 'O',
  it: 'O',
};

const TAB_LABELS_BY_ID: Record<ComplineHymnId, Record<string, string>> = {
  '1': {
    vi: 'Đêm tối xuống dần',
    en: 'Te lucis ante terminum',
    fr: 'Avant la fin du jour',
    es: 'Te lucis ante terminum',
    it: 'Te lucis ante terminum',
  },
  '2': {
    vi: 'Chúa Kitô Ánh Sáng',
    en: 'Christe, qui, splendor et dies',
    fr: 'Christ, splendeur du jour',
    es: 'Cristo, luz y día',
    it: 'Cristo, luce del giorno',
  },
  easter: {
    vi: 'Ngôi Lời (Mùa Phục Sinh)',
    en: 'Jesu, redemptor saeculi (Easter)',
    fr: 'Verbe du Père (Temps Pascal)',
    es: 'Verbo del Padre (Pascua)',
    it: 'Verbo del Padre (Tempo Pasquale)',
  },
};

export function ComplineHymnSelector({
  selectedId,
  onSelect,
  lang,
}: ComplineHymnSelectorProps) {
  const heading = HEADING_BY_LANG[lang] ?? HEADING_BY_LANG.vi;
  const orLabel = OR_SEPARATOR_BY_LANG[lang] ?? OR_SEPARATOR_BY_LANG.vi;

  return (
    <div
      data-testid="compline-hymn-selector"
      className="space-y-1.5 pt-1 pb-2"
    >
      {/* Line 1: Compact liturgical heading */}
      <div
        className="flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold select-none"
        style={{ color: 'var(--v-rubric)' }}
      >
        <span aria-hidden="true">—</span>
        <Music className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{heading}</span>
      </div>

      {/* Line 2: Inline italic text tabs separated by subtle 'HOẶC' */}
      <div
        role="tablist"
        aria-label={heading}
        className="flex flex-wrap items-center gap-x-3 gap-y-1.5"
      >
        {COMPLINE_HYMN_ORDER.map((id, idx) => {
          const active = selectedId === id;
          const tabLabel = TAB_LABELS_BY_ID[id][lang] ?? TAB_LABELS_BY_ID[id].vi;

          return (
            <React.Fragment key={id}>
              {idx > 0 && (
                <span
                  aria-hidden="true"
                  className="text-[11px] uppercase tracking-widest select-none"
                  style={{ color: 'var(--v-text-muted)', opacity: 0.65 }}
                >
                  {' '}
                  {orLabel}{' '}
                </span>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`compline-hymn-tab-${id}`}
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
