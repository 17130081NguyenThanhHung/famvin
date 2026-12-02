import React, { useEffect, useState } from 'react';
import { Calendar, ExternalLink, MapPin, Sparkles, X } from 'lucide-react';
import type { SaintProfile } from '../../types/heritage';
import { useStudio } from '../../context/StudioContext';
import { CANONIZATION_RANK_NAMES, pickLocalized, uiLabel } from '../../lib/i18n';
import {
  findMissalFeastBySaint,
  loadVincentianMissal,
  VINCENTIAN_MISSAL_PDF_URL,
  type VincentianMissalFeast,
} from '../../lib/vincentian-missal-loader';

interface SaintProfileModalProps {
  saint: SaintProfile | null;
  onClose: () => void;
  onJumpToFeastDate?: (month: number, day: number) => void;
}

export function SaintProfileModal({
  saint,
  onClose,
  onJumpToFeastDate,
}: SaintProfileModalProps) {
  const { prefs } = useStudio();
  const [missalFeast, setMissalFeast] = useState<VincentianMissalFeast | null>(null);

  useEffect(() => {
    if (!saint) {
      setMissalFeast(null);
      return;
    }
    let active = true;
    loadVincentianMissal().then((archive) => {
      if (!active) return;
      setMissalFeast(findMissalFeastBySaint(archive, saint));
    });
    return () => {
      active = false;
    };
  }, [saint]);

  if (!saint) return null;

  const lang = prefs.primaryLanguage;
  const loc = pickLocalized(saint.translations, lang);
  if (!loc) return null;

  const rankLabel =
    pickLocalized(CANONIZATION_RANK_NAMES[saint.canonizationRank], lang) ?? saint.canonizationRank;

  const showVerbatimViBio =
    lang === 'vi' && Boolean(missalFeast && missalFeast.biographyParagraphs.length > 0);
  const effectiveFeastMonth = missalFeast?.month ?? saint.feastMonth;
  const effectiveFeastDay = missalFeast?.day ?? saint.feastDay;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={loc.fullName}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div
          className="sticky top-0 z-10 flex items-center justify-between gap-4 px-6 py-4 border-b"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-accent)' }}>
            {rankLabel} · {uiLabel(lang, 'branchPrefix')} {saint.branchCode}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={uiLabel(lang, 'close')}
            className="p-2 rounded-lg hover:opacity-75 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row gap-6 items-start">
            <div
              className="w-28 h-36 sm:w-32 sm:h-40 rounded-xl overflow-hidden border shrink-0 flex items-center justify-center"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
              }}
            >
              {saint.portraitUrl ? (
                <img
                  src={saint.portraitUrl}
                  alt={loc.fullName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center px-3">
                  <Sparkles className="w-6 h-6 mx-auto mb-1.5" style={{ color: 'var(--v-accent)' }} />
                  <span className="font-editorial text-2xl font-semibold block">
                    {loc.fullName.charAt(0)}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-2.5 flex-1">
              <h2 className="text-2xl sm:text-3xl font-semibold leading-tight">
                {loc.fullName}
              </h2>
              <p className="text-sm font-medium" style={{ color: 'var(--v-text-muted)' }}>
                {loc.religiousTitle}
              </p>

              <div
                className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs pt-1"
                style={{ color: 'var(--v-text-muted)' }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} />
                  {uiLabel(lang, 'saintFeastLabel')} {String(effectiveFeastDay).padStart(2, '0')}/
                  {String(effectiveFeastMonth).padStart(2, '0')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} />
                  {loc.countryName}
                </span>
                {saint.birthYear && saint.deathYear && (
                  <span className="tabular-nums">
                    {saint.birthYear} – {saint.deathYear}
                  </span>
                )}
                {saint.canonizationOrBeatificationYear && (
                  <span className="tabular-nums">
                    {uiLabel(lang, 'saintCanonizedLabel')} {saint.canonizationOrBeatificationYear}
                  </span>
                )}
              </div>
            </div>
          </div>

          {loc.famousQuote && (
            <blockquote
              className="rounded-xl border p-5 font-editorial text-lg sm:text-xl italic leading-relaxed"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            >
              “{loc.famousQuote}”
            </blockquote>
          )}

          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--v-rubric)' }}
              >
                {showVerbatimViBio && missalFeast
                  ? `${missalFeast.biographyHeading} — ${missalFeast.vietnameseTitle}`
                  : uiLabel(lang, 'saintBioHeading')}
              </h3>
              {showVerbatimViBio && missalFeast && (
                <a
                  href={VINCENTIAN_MISSAL_PDF_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium underline underline-offset-2 hover:opacity-80"
                  style={{ color: 'var(--v-accent)' }}
                >
                  <span>
                    {uiLabel(lang, 'missalBioSourceNote', {
                      pages: `${missalFeast.startPage}–${missalFeast.endPage}`,
                    })}
                  </span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              )}
            </div>

            {showVerbatimViBio && missalFeast ? (
              <div className="space-y-3 font-reader leading-relaxed">
                {missalFeast.biographyParagraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
            ) : (
              <p className="font-reader leading-relaxed">{loc.fullBiography}</p>
            )}

            {showVerbatimViBio && missalFeast?.appendix && (
              <details
                className="mt-4 rounded-xl border p-4"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                }}
              >
                <summary
                  className="text-xs font-semibold uppercase tracking-wider cursor-pointer"
                  style={{ color: 'var(--v-accent)' }}
                >
                  {uiLabel(lang, 'missalAppendixHeading')} (
                  {missalFeast.appendix.groups.reduce((acc, g) => acc + g.entries.length, 0)})
                </summary>
                <div className="mt-4 space-y-4">
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                    {missalFeast.appendix.intro}
                  </p>
                  {missalFeast.appendix.groups.map((grp, gIdx) => (
                    <div key={gIdx} className="space-y-2">
                      <h4
                        className="text-xs font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--v-rubric)' }}
                      >
                        {grp.heading}
                      </h4>
                      <ul className="space-y-2 text-sm font-reader leading-relaxed">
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
                </div>
              </details>
            )}
          </div>

          <div
            className="pt-4 border-t flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: 'var(--v-border)' }}
          >
            {onJumpToFeastDate && (
              <button
                type="button"
                onClick={() => {
                  onJumpToFeastDate(effectiveFeastMonth, effectiveFeastDay);
                  onClose();
                }}
                className="px-4 py-2.5 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90 min-h-[44px]"
                style={{
                  backgroundColor: 'var(--v-accent)',
                  color: 'var(--v-accent-contrast)',
                }}
              >
                {uiLabel(lang, 'saintJumpToFeast')} ({String(effectiveFeastDay).padStart(2, '0')}/
                {String(effectiveFeastMonth).padStart(2, '0')})
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border text-sm font-medium min-h-[44px]"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
              }}
            >
              {uiLabel(lang, 'close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
