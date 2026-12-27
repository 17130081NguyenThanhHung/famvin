import React, { useEffect, useState } from 'react';
import { BookOpenCheck, HeartHandshake, Scale, X } from 'lucide-react';
import { uiLabel } from '../../lib/i18n';
import {
  getCreditsSectionOrder,
  loadIcelCopyrightNotice,
  OFFICIAL_ICEL_COPYRIGHT_NOTICE,
} from '../../lib/liturgical-credits';

export interface CreditsCopyrightModalProps {
  open: boolean;
  onClose: () => void;
  lang: string;
  /** Optional override primarily for testing or preloaded notices */
  icelNotice?: string | null;
}

export function createCreditsEscapeKeyHandler(onClose: () => void): (event: { key: string }) => void {
  return (event) => {
    if (event.key === 'Escape') {
      onClose();
    }
  };
}

export function handleCreditsBackdropClick(
  event: { target: unknown; currentTarget: unknown },
  onClose: () => void
): void {
  if (event.target === event.currentTarget) {
    onClose();
  }
}

export function CreditsCopyrightModal({
  open,
  onClose,
  lang,
  icelNotice,
}: CreditsCopyrightModalProps) {
  const [loadedIcelNotice, setLoadedIcelNotice] = useState<string>(
    () => icelNotice?.trim() || OFFICIAL_ICEL_COPYRIGHT_NOTICE
  );

  // Sync with prop if explicitly passed
  useEffect(() => {
    if (icelNotice && icelNotice.trim().length > 0) {
      setLoadedIcelNotice(icelNotice.trim());
    }
  }, [icelNotice]);

  // Fetch canonical ICEL copyright notice from public/data/kpv-book-en/index.json when opened
  useEffect(() => {
    if (!open || (icelNotice && icelNotice.trim().length > 0)) return;
    let active = true;
    loadIcelCopyrightNotice().then((notice) => {
      if (active && notice) {
        setLoadedIcelNotice(notice);
      }
    });
    return () => {
      active = false;
    };
  }, [open, icelNotice]);

  // Close cleanly on Escape key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = createCreditsEscapeKeyHandler(onClose);
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isVi = lang === 'vi';
  const sectionOrder = getCreditsSectionOrder(lang);
  const icelText = icelNotice?.trim() || loadedIcelNotice || OFFICIAL_ICEL_COPYRIGHT_NOTICE;

  const icelSection = (
    <section
      key="icel"
      data-testid="credits-section-icel"
      className="rounded-xl border p-4 sm:p-5 space-y-2.5"
      style={{
        backgroundColor: 'var(--v-bg-secondary)',
        borderColor: sectionOrder === 'icel-first' ? 'var(--v-rubric)' : 'var(--v-border)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2"
          style={{ color: 'var(--v-rubric)' }}
        >
          <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{uiLabel(lang, 'creditsIcelHeading')}</span>
        </h3>
        {!isVi && (
          <span
            className="text-[11px] font-medium"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {uiLabel(lang, 'creditsIcelBadge')}
          </span>
        )}
      </div>
      <p
        data-testid="credits-icel-notice-text"
        className="font-editorial text-[13.5px] sm:text-sm leading-relaxed"
        style={{ color: 'var(--v-text-primary)' }}
      >
        {icelText}
      </p>
    </section>
  );

  const sourcesSection = (
    <section
      key="sources"
      data-testid="credits-section-sources"
      className="rounded-xl border p-4 sm:p-5 space-y-3.5"
      style={{
        backgroundColor: 'var(--v-bg-secondary)',
        borderColor: 'var(--v-border)',
      }}
    >
      <h3
        className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2"
        style={{ color: 'var(--v-rubric)' }}
      >
        <BookOpenCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{uiLabel(lang, 'creditsSourcesHeading')}</span>
      </h3>

      <div className="space-y-3 text-sm leading-relaxed">
        <div className="space-y-1">
          <p className="font-semibold text-xs sm:text-[13px]" style={{ color: 'var(--v-text-primary)' }}>
            {uiLabel(lang, 'creditsViLiturgyLabel')}
          </p>
          <p className="text-[13px] sm:text-sm" style={{ color: 'var(--v-text-muted)' }}>
            {uiLabel(lang, 'creditsViLiturgyText')}
          </p>
        </div>

        <div
          className="pt-3 border-t space-y-1"
          style={{ borderColor: 'var(--v-border)' }}
        >
          <p className="font-semibold text-xs sm:text-[13px]" style={{ color: 'var(--v-text-primary)' }}>
            {uiLabel(lang, 'creditsVincentianLabel')}
          </p>
          <p className="text-[13px] sm:text-sm" style={{ color: 'var(--v-text-muted)' }}>
            {uiLabel(lang, 'creditsVincentianText')}
          </p>
        </div>
      </div>
    </section>
  );

  const nonCommercialSection = (
    <section
      key="non-commercial"
      data-testid="credits-section-noncommercial"
      className="rounded-xl border p-4 sm:p-5 space-y-2"
      style={{
        backgroundColor: 'var(--v-bg-elevated)',
        borderColor: 'var(--v-border)',
      }}
    >
      <h3
        className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2"
        style={{ color: 'var(--v-rubric)' }}
      >
        <HeartHandshake className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{uiLabel(lang, 'creditsNonCommercialHeading')}</span>
      </h3>
      <p
        className="font-editorial italic text-sm leading-relaxed"
        style={{ color: 'var(--v-text-primary)' }}
      >
        {uiLabel(lang, 'creditsNonCommercialText')}
      </p>
    </section>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="credits-copyright-modal-title"
      data-testid="credits-copyright-modal"
      onClick={(event) => handleCreditsBackdropClick(event, onClose)}
    >
      <div
        data-testid="credits-copyright-modal-panel"
        className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl border shadow-xl overflow-hidden"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
          color: 'var(--v-text-primary)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 sm:py-5 border-b shrink-0"
          style={{ borderColor: 'var(--v-border)' }}
        >
          <div className="min-w-0">
            <h2
              id="credits-copyright-modal-title"
              className="font-editorial text-lg sm:text-xl font-semibold leading-snug"
              style={{ color: 'var(--v-text-primary)' }}
            >
              {uiLabel(lang, 'creditsModalTitle')}
            </h2>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
              {uiLabel(lang, 'creditsModalSubtitle')}
            </p>
          </div>
          <button
            type="button"
            data-testid="credits-modal-close-btn"
            onClick={onClose}
            aria-label={uiLabel(lang, 'close')}
            className="p-2 rounded-lg hover:opacity-75 transition-opacity min-h-[36px] min-w-[36px] flex items-center justify-center shrink-0 cursor-pointer"
            style={{ color: 'var(--v-text-muted)' }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 sm:px-6 py-4 sm:py-5 space-y-4 overflow-y-auto">
          {sectionOrder === 'icel-first' ? (
            <>
              {icelSection}
              {sourcesSection}
            </>
          ) : (
            <>
              {sourcesSection}
              {icelSection}
            </>
          )}
          {nonCommercialSection}
        </div>

        {/* Footer */}
        <div
          className="px-5 sm:px-6 py-3.5 border-t flex items-center justify-end shrink-0"
          style={{ borderColor: 'var(--v-border)' }}
        >
          <button
            type="button"
            data-testid="credits-modal-dismiss-btn"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border text-xs font-medium hover:opacity-85 transition-opacity min-h-[36px] cursor-pointer"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-secondary)',
              color: 'var(--v-text-primary)',
            }}
          >
            {uiLabel(lang, 'close')}
          </button>
        </div>
      </div>
    </div>
  );
}
