import React, { useEffect } from 'react';
import { Check, X } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { useAppData } from '../../context/AppDataContext';
import { pickLocalized, uiLabel } from '../../lib/i18n';
import { INITIAL_BRANCHES } from '../../data/liturgy-seed';
import { VISIBLE_VINCENTIAN_BRANCH_CODES } from '../../services/data-schema-version';

export function BranchSelectorModal() {
  const { prefs, updatePrefs, isBranchModalOpen, setBranchModalOpen } = useStudio();
  const { cms, t } = useAppData();

  useEffect(() => {
    if (!isBranchModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setBranchModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isBranchModalOpen, setBranchModalOpen]);

  if (!isBranchModalOpen) return null;

  const lang = prefs.primaryLanguage;
  const activeBranches = VISIBLE_VINCENTIAN_BRANCH_CODES.map(
    (code) =>
      cms.branches.find((b) => b.code === code) ??
      INITIAL_BRANCHES.find((b) => b.code === code)
  ).filter((b): b is NonNullable<typeof b> => Boolean(b));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={t('branchSelectorTitle', lang)}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setBranchModalOpen(false);
        }
      }}
    >
      <div
        className="w-full max-w-2xl rounded-xl border p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
        style={{ backgroundColor: 'var(--v-bg-primary)', borderColor: 'var(--v-border)' }}
      >
        <div
          className="flex items-start justify-between gap-4 pb-4 border-b"
          style={{ borderColor: 'var(--v-border)' }}
        >
          <div>
            <h2 className="text-2xl font-semibold">
              {t('branchSelectorTitle', lang)}
            </h2>
            <p className="text-sm mt-1" style={{ color: 'var(--v-text-muted)' }}>
              {t('branchSelectorSubtitle', lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBranchModalOpen(false)}
            aria-label={uiLabel(lang, 'close')}
            className="p-2 rounded-lg hover:opacity-75 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-5">
          {activeBranches.map((branch) => {
            const loc = pickLocalized(branch.translations, lang);
            const selected = prefs.branchCode === branch.code;
            return (
              <button
                key={branch.code}
                type="button"
                onClick={() => {
                  updatePrefs({ branchCode: branch.code });
                  setBranchModalOpen(false);
                }}
                className="p-4 rounded-xl border text-left transition-colors flex flex-col justify-between gap-2 min-h-[104px]"
                style={{
                  borderColor: selected ? 'var(--v-accent)' : 'var(--v-border)',
                  backgroundColor: selected ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-sm leading-snug">
                    {loc?.name ?? branch.code}
                  </span>
                  {selected && (
                    <Check
                      className="w-4 h-4 shrink-0 mt-0.5"
                      style={{ color: 'var(--v-accent)' }}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                  {loc?.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
