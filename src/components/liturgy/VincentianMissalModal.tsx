import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, ExternalLink, ScrollText, Search, X } from 'lucide-react';
import {
  formatMissalDateVi,
  loadVincentianMissal,
  searchMissalFeasts,
  VINCENTIAN_MISSAL_PDF_URL,
  type VincentianMissalArchive,
  type VincentianMissalFeast,
  type VincentianMissalMassPart,
} from '../../lib/vincentian-missal-loader';
import { uiLabel } from '../../lib/i18n';

interface VincentianMissalModalProps {
  open: boolean;
  onClose: () => void;
  lang: string;
  initialMmdd?: string | null;
}

type ModalTab = 'FEASTS' | 'RITES';
type FeastPaneTab = 'ALL' | 'BIO' | 'MASS' | 'APPENDIX';

function MassPartCard({ part }: { part: VincentianMissalMassPart }) {
  const isRubricOnly = part.partType === 'GLORIA_RUBRIC' || part.partType === 'CREDO_RUBRIC';

  if (isRubricOnly) {
    return (
      <div
        className="rounded-lg border px-4 py-2.5 text-sm italic font-medium"
        style={{
          borderColor: 'var(--v-border)',
          backgroundColor: 'var(--v-bg-secondary)',
          color: 'var(--v-rubric)',
        }}
      >
        {part.label}
        {part.paragraphs && part.paragraphs.length > 0 && ` — ${part.paragraphs.join(' ')}`}
      </div>
    );
  }

  return (
    <section
      className="space-y-2.5 pb-6 border-b last:border-b-0 last:pb-0"
      style={{ borderColor: 'var(--v-border)' }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4
          className="text-base sm:text-lg font-semibold font-editorial"
          style={{ color: 'var(--v-rubric)' }}
        >
          {part.label}
        </h4>
        {part.citation && (
          <span
            className="text-xs font-semibold tracking-wide"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {part.citation}
          </span>
        )}
      </div>

      {part.subtitle && (
        <p className="text-sm italic" style={{ color: 'var(--v-rubric)' }}>
          {part.subtitle}
        </p>
      )}

      {part.intro && (
        <p className="text-sm italic font-medium" style={{ color: 'var(--v-rubric)' }}>
          {part.intro}
        </p>
      )}

      {part.psalmResponse && (
        <div
          className="px-4 py-2.5 rounded-lg border font-reader font-medium"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
          }}
        >
          <span
            className="text-xs font-semibold uppercase tracking-wider mr-2"
            style={{ color: 'var(--v-rubric)' }}
          >
            Đ.
          </span>
          {part.psalmResponse}
        </div>
      )}

      {part.stanzas && part.stanzas.length > 0 && (
        <div className="space-y-3 pl-3 border-l-2" style={{ borderColor: 'var(--v-border)' }}>
          {part.stanzas.map((stanza, idx) => (
            <div key={idx} className="font-reader leading-relaxed space-y-0.5">
              {stanza.map((line, lIdx) => (
                <p key={lIdx}>{line}</p>
              ))}
            </div>
          ))}
        </div>
      )}

      {part.lines && part.lines.length > 0 && (
        <div className="font-reader leading-relaxed space-y-1 pl-3 border-l-2" style={{ borderColor: 'var(--v-accent)' }}>
          {part.lines.map((line, idx) => (
            <p key={idx}>{line}</p>
          ))}
        </div>
      )}

      {part.paragraphs && part.paragraphs.length > 0 && (
        <div className="space-y-2.5 font-reader leading-relaxed">
          {part.paragraphs.map((p, idx) => {
            const isClosing = /^(Đó là [Ll]ời Chúa|Chúng con cầu xin)/i.test(p.trim());
            return (
              <p
                key={idx}
                className={isClosing ? 'italic text-sm' : undefined}
                style={isClosing ? { color: 'var(--v-rubric)' } : undefined}
              >
                {p}
              </p>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function VincentianMissalModal({
  open,
  onClose,
  lang,
  initialMmdd,
}: VincentianMissalModalProps) {
  const [archive, setArchive] = useState<VincentianMissalArchive | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ModalTab>('FEASTS');
  const [query, setQuery] = useState('');
  const [selectedMmdd, setSelectedMmdd] = useState<string>('09-27');
  const [selectedRiteId, setSelectedRiteId] = useState<string>('nghi-thuc-dau-le');
  const [feastPane, setFeastPane] = useState<FeastPaneTab>('ALL');

  useEffect(() => {
    if (!open) return;
    let mounted = true;
    setLoading(true);
    loadVincentianMissal().then((data) => {
      if (!mounted) return;
      setArchive(data);
      setLoading(false);
      if (data && data.feasts.length > 0) {
        if (initialMmdd && data.feasts.some((f) => f.mmdd === initialMmdd)) {
          setSelectedMmdd(initialMmdd);
          setActiveTab('FEASTS');
        } else if (!data.feasts.some((f) => f.mmdd === selectedMmdd)) {
          setSelectedMmdd(data.feasts[0].mmdd);
        }
      }
    });
    return () => {
      mounted = false;
    };
  }, [open, initialMmdd]);

  useEffect(() => {
    setFeastPane('ALL');
  }, [selectedMmdd]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredFeasts = useMemo(
    () => searchMissalFeasts(archive, query),
    [archive, query]
  );

  const selectedFeast: VincentianMissalFeast | null = useMemo(() => {
    if (!archive) return null;
    return (
      filteredFeasts.find((f) => f.mmdd === selectedMmdd) ??
      archive.feasts.find((f) => f.mmdd === selectedMmdd) ??
      filteredFeasts[0] ??
      null
    );
  }, [archive, filteredFeasts, selectedMmdd]);

  const selectedRite = useMemo(() => {
    if (!archive) return null;
    return archive.ordinaryRites.find((r) => r.id === selectedRiteId) ?? archive.ordinaryRites[0] ?? null;
  }, [archive, selectedRiteId]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={uiLabel(lang, 'missalModalTitle')}
    >
      <div
        className="w-full max-w-6xl h-[92vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        {/* Top Modal Header */}
        <header
          className="px-4 sm:px-6 py-4 border-b flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--v-border)' }}
        >
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-semibold font-editorial truncate">
              {uiLabel(lang, 'missalModalTitle')}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
              {uiLabel(lang, 'missalModalSubtitle')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={VINCENTIAN_MISSAL_PDF_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-opacity hover:opacity-85 min-h-[38px]"
              style={{
                borderColor: 'var(--v-accent)',
                color: 'var(--v-accent)',
                backgroundColor: 'var(--v-accent-soft)',
              }}
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{uiLabel(lang, 'missalOpenPdf')}</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label={uiLabel(lang, 'close')}
              className="p-2 rounded-lg border hover:opacity-80 min-h-[38px] min-w-[38px] flex items-center justify-center"
              style={{ borderColor: 'var(--v-border)' }}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Sub-Navigation Tabs */}
        <div
          className="px-4 sm:px-6 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{
            borderColor: 'var(--v-border)',
            backgroundColor: 'var(--v-bg-secondary)',
          }}
        >
          <div className="flex items-center gap-2" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'FEASTS'}
              onClick={() => setActiveTab('FEASTS')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors min-h-[38px]"
              style={{
                backgroundColor: activeTab === 'FEASTS' ? 'var(--v-accent)' : 'var(--v-bg-elevated)',
                color: activeTab === 'FEASTS' ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
              }}
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>{uiLabel(lang, 'missalTabFeasts')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'RITES'}
              onClick={() => setActiveTab('RITES')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors min-h-[38px]"
              style={{
                backgroundColor: activeTab === 'RITES' ? 'var(--v-accent)' : 'var(--v-bg-elevated)',
                color: activeTab === 'RITES' ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
              }}
            >
              <ScrollText className="w-4 h-4" aria-hidden="true" />
              <span>{uiLabel(lang, 'missalTabRites')}</span>
            </button>
          </div>

          {activeTab === 'FEASTS' && (
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--v-text-muted)' }}
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={uiLabel(lang, 'missalSearchPlaceholder')}
                aria-label={uiLabel(lang, 'missalSearchPlaceholder')}
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border text-xs sm:text-sm min-h-[38px]"
                style={{
                  backgroundColor: 'var(--v-bg-elevated)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              />
            </div>
          )}
        </div>

        {/* Main Split Content */}
        {loading || !archive ? (
          <div className="flex-1 flex items-center justify-center p-8 text-sm" style={{ color: 'var(--v-text-muted)' }}>
            {uiLabel(lang, 'missalLoading')}
          </div>
        ) : activeTab === 'FEASTS' ? (
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
            {/* Left Index of 32 Feasts */}
            <aside
              className="md:col-span-4 border-b md:border-b-0 md:border-r overflow-y-auto max-h-[28vh] md:max-h-full divide-y"
              style={{ borderColor: 'var(--v-border)' }}
            >
              {filteredFeasts.length === 0 ? (
                <p className="p-6 text-sm text-center" style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'missalNoResults')}
                </p>
              ) : (
                filteredFeasts.map((feast) => {
                  const isActive = selectedFeast?.mmdd === feast.mmdd;
                  return (
                    <button
                      key={feast.id}
                      type="button"
                      onClick={() => setSelectedMmdd(feast.mmdd)}
                      className="w-full text-left px-4 py-3 transition-colors hover:opacity-90 flex items-start gap-3"
                      style={{
                        backgroundColor: isActive ? 'var(--v-accent-soft)' : 'transparent',
                        borderColor: 'var(--v-border)',
                      }}
                    >
                      <span
                        className="text-xs font-semibold tabular-nums shrink-0 mt-0.5 px-2 py-0.5 rounded border"
                        style={{
                          borderColor: isActive ? 'var(--v-accent)' : 'var(--v-border)',
                          color: isActive ? 'var(--v-accent)' : 'var(--v-text-muted)',
                          backgroundColor: 'var(--v-bg-elevated)',
                        }}
                      >
                        {formatMissalDateVi(feast)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className="text-xs sm:text-sm font-semibold leading-snug"
                          style={{ color: isActive ? 'var(--v-accent)' : 'var(--v-text-primary)' }}
                        >
                          {feast.vietnameseTitle}
                        </p>
                        {feast.internationalTitle && (
                          <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
                            {feast.internationalTitle}
                          </p>
                        )}
                        <p className="text-[11px] mt-0.5" style={{ color: 'var(--v-rubric)' }}>
                          {feast.rankLabel} · tr. {feast.startPage}–{feast.endPage}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </aside>

            {/* Right Verbatim Feast Reader */}
            <div className="md:col-span-8 overflow-y-auto p-5 sm:p-8 space-y-6">
              {selectedFeast && (
                <>
                  <header className="pb-4 border-b space-y-2" style={{ borderColor: 'var(--v-border)' }}>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider">
                      <span style={{ color: 'var(--v-accent)' }}>
                        Ngày {selectedFeast.day} tháng {selectedFeast.month}
                      </span>
                      <span style={{ color: 'var(--v-text-muted)' }}>·</span>
                      <span style={{ color: 'var(--v-rubric)' }}>{selectedFeast.rankLabel}</span>
                      <span style={{ color: 'var(--v-text-muted)' }}>·</span>
                      <span style={{ color: 'var(--v-text-muted)' }}>
                        tr. {selectedFeast.startPage}–{selectedFeast.endPage}
                      </span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-semibold font-editorial leading-snug">
                      {selectedFeast.vietnameseTitle}
                    </h3>
                    {selectedFeast.internationalTitle && (
                      <p className="text-sm italic" style={{ color: 'var(--v-text-muted)' }}>
                        {selectedFeast.internationalTitle}
                      </p>
                    )}
                    {selectedFeast.roleSubtitle && (
                      <p className="text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
                        {selectedFeast.roleSubtitle}
                      </p>
                    )}

                    {/* Quick view switcher inside selected feast */}
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {(
                        [
                          { id: 'ALL', label: uiLabel(lang, 'all') },
                          { id: 'BIO', label: uiLabel(lang, 'missalToggleBio') },
                          { id: 'MASS', label: uiLabel(lang, 'missalToggleMass') },
                          ...(selectedFeast.appendix
                            ? [{ id: 'APPENDIX', label: uiLabel(lang, 'missalToggleAppendix') }]
                            : []),
                        ] as { id: FeastPaneTab; label: string }[]
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setFeastPane(tab.id)}
                          className="px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors min-h-[34px]"
                          style={{
                            borderColor: feastPane === tab.id ? 'var(--v-accent)' : 'var(--v-border)',
                            backgroundColor:
                              feastPane === tab.id ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
                            color: feastPane === tab.id ? 'var(--v-accent)' : 'var(--v-text-primary)',
                          }}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </header>

                  {/* Verbatim Biography Section */}
                  {(feastPane === 'ALL' || feastPane === 'BIO') && (
                    <section
                      className="rounded-xl border p-5 space-y-3"
                      style={{
                        borderColor: 'var(--v-border)',
                        backgroundColor: 'var(--v-bg-secondary)',
                      }}
                    >
                      <h4
                        className="text-xs font-semibold uppercase tracking-widest"
                        style={{ color: 'var(--v-rubric)' }}
                      >
                        {selectedFeast.biographyHeading}
                      </h4>
                      <div className="space-y-2.5 font-reader leading-relaxed">
                        {selectedFeast.biographyParagraphs.map((para, idx) => (
                          <p key={idx}>{para}</p>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Verbatim Mass Readings & Prayers Section */}
                  {(feastPane === 'ALL' || feastPane === 'MASS') && (
                    <div className="space-y-6">
                      <h4
                        className="text-xs font-semibold uppercase tracking-widest"
                        style={{ color: 'var(--v-accent)' }}
                      >
                        THÁNH LỄ
                      </h4>
                      {selectedFeast.massParts.map((part, idx) => (
                        <MassPartCard key={`${selectedFeast.id}-p-${idx}`} part={part} />
                      ))}
                    </div>
                  )}

                  {/* Verbatim Spanish Civil War Martyrs Appendix (Nov 6) */}
                  {selectedFeast.appendix && (feastPane === 'ALL' || feastPane === 'APPENDIX') && (
                    <section
                      className="pt-6 border-t space-y-5"
                      style={{ borderColor: 'var(--v-border)' }}
                    >
                      <div className="space-y-1.5">
                        <h4
                          className="text-base sm:text-lg font-semibold font-editorial"
                          style={{ color: 'var(--v-rubric)' }}
                        >
                          {selectedFeast.appendix.title}
                        </h4>
                        <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                          {selectedFeast.appendix.intro}
                        </p>
                      </div>

                      {selectedFeast.appendix.groups.map((grp, gIdx) => (
                        <div key={gIdx} className="space-y-3">
                          <h5
                            className="text-xs font-semibold uppercase tracking-wider"
                            style={{ color: 'var(--v-accent)' }}
                          >
                            {grp.heading} ({grp.entries.length})
                          </h5>
                          <ul className="space-y-2.5 font-reader text-sm leading-relaxed">
                            {grp.entries.map((entry, eIdx) => (
                              <li
                                key={eIdx}
                                className="pl-3 border-l-2"
                                style={{ borderColor: 'var(--v-border)' }}
                              >
                                {entry}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </section>
                  )}
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
            {/* Left Index of 6 Ordinary Rites */}
            <aside
              className="md:col-span-4 border-b md:border-b-0 md:border-r overflow-y-auto divide-y"
              style={{ borderColor: 'var(--v-border)' }}
            >
              {archive.ordinaryRites.map((rite) => {
                const isActive = selectedRite?.id === rite.id;
                return (
                  <button
                    key={rite.id}
                    type="button"
                    onClick={() => setSelectedRiteId(rite.id)}
                    className="w-full text-left px-4 py-3.5 transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: isActive ? 'var(--v-accent-soft)' : 'transparent',
                      borderColor: 'var(--v-border)',
                    }}
                  >
                    <p
                      className="text-sm font-semibold"
                      style={{ color: isActive ? 'var(--v-accent)' : 'var(--v-text-primary)' }}
                    >
                      {rite.title}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
                      tr. {rite.pages}
                    </p>
                  </button>
                );
              })}
            </aside>

            {/* Right Verbatim Ordinary Rite Reader */}
            <div className="md:col-span-8 overflow-y-auto p-5 sm:p-8 space-y-5">
              {selectedRite && (
                <>
                  <header className="pb-4 border-b" style={{ borderColor: 'var(--v-border)' }}>
                    <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--v-rubric)' }}>
                      Nghi Thức Thánh Lễ · tr. {selectedRite.pages}
                    </p>
                    <h3 className="text-xl sm:text-2xl font-semibold font-editorial mt-1">
                      {selectedRite.title}
                    </h3>
                  </header>
                  <div className="space-y-3 font-reader leading-relaxed">
                    {selectedRite.paragraphs.map((para, idx) => {
                      const isRubric =
                        /^\(/.test(para) ||
                        /^(Linh mục|Chủ tế\s+(?:dang|đặt|nâng|chắp|đọc|cúi|bẻ|cầm|ban)|Rồi chủ tế|Giáo dân tung hô|Đặt chén)/i.test(
                          para
                        );
                      return (
                        <p
                          key={idx}
                          className={isRubric ? 'text-sm italic' : undefined}
                          style={isRubric ? { color: 'var(--v-rubric)' } : undefined}
                        >
                          {para}
                        </p>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
