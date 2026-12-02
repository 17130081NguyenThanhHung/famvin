import React from 'react';
import {
  INVITATORY_PSALM_ORDER,
  INVITATORY_PSALMS,
  type InvitatoryPsalmId,
} from '../../data/invitatory-psalms';
import { pickLocalized, uiLabel } from '../../lib/i18n';

interface InvitatoryPsalmSelectorProps {
  selectedId: InvitatoryPsalmId;
  onSelect: (id: InvitatoryPsalmId) => void;
  lang: string;
}

export function InvitatoryPsalmSelector({
  selectedId,
  onSelect,
  lang,
}: InvitatoryPsalmSelectorProps) {
  const label = uiLabel(lang, 'invitatorySelectLabel');
  const note = uiLabel(lang, 'invitatorySelectNote');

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

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {INVITATORY_PSALM_ORDER.map((id) => {
          const def = INVITATORY_PSALMS[id];
          const active = selectedId === id;
          const btnLabel = pickLocalized(def.shortLabelByLang, lang) ?? def.citation;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(id)}
              className="px-3 py-2 rounded-lg border text-xs font-semibold transition-colors min-h-[38px] text-center"
              style={{
                borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-elevated)',
                color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
              }}
            >
              {btnLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}
