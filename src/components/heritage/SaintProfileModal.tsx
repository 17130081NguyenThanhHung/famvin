import React, { useEffect, useState } from 'react';
import { Calendar, MapPin, X } from 'lucide-react';
import type { SaintProfile } from '../../types/heritage';
import { useStudio } from '../../context/StudioContext';
import {
  CANONIZATION_RANK_NAMES,
  getBranchDisplayName,
  pickLocalized,
  uiLabel,
} from '../../lib/i18n';
import {
  findMissalFeastBySaint,
  loadVincentianMissal,
  type VincentianMissalFeast,
} from '../../lib/vincentian-missal-loader';
import { cleanSaintBioHtml, isRichHtmlContent } from '../../lib/rich-text-sanitizer';
import { getSaintRouteSlug } from '../../lib/slug';
import { buildHeritagePath } from '../../services/app-router';
import { cleanVietnameseOcrText } from '../../services/cms-persistence';
import { splitBiographyParagraphs, stripOuterQuotes } from '../../services/saints-enrichment';
import { CopyLinkButton } from '../common/CopyLinkButton';
import { SafeRichTextRenderer } from '../common/SafeRichTextRenderer';
import { SaintPortraitFrame } from './SaintPortraitFrame';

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

  useEffect(() => {
    if (!saint) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [saint, onClose]);

  if (!saint) return null;

  const lang = prefs.primaryLanguage;
  const loc = pickLocalized(saint.translations, lang);
  if (!loc) return null;

  const rankLabel =
    pickLocalized(CANONIZATION_RANK_NAMES[saint.canonizationRank], lang) ?? saint.canonizationRank;

  const cleanedFullBiography = cleanSaintBioHtml(cleanVietnameseOcrText(loc.fullBiography));
  const bioParagraphs = splitBiographyParagraphs(cleanedFullBiography);
  const cleanQuote = stripOuterQuotes(
    loc.famousQuote ? cleanVietnameseOcrText(loc.famousQuote) : loc.famousQuote
  );
  const effectiveFeastMonth = saint.feastMonth ?? missalFeast?.month ?? 1;
  const effectiveFeastDay = saint.feastDay ?? missalFeast?.day ?? 1;
  const lifeSpan =
    saint.birthYear || saint.deathYear
      ? `${saint.birthYear ?? '?'} – ${saint.deathYear ?? '?'}`
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={loc.fullName}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div
          className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-b"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div className="text-xs font-semibold uppercase tracking-wider truncate" style={{ color: 'var(--v-accent)' }}>
            {rankLabel} · {uiLabel(lang, 'branchPrefix')}{' '}
            {getBranchDisplayName(saint.branchCode, lang)}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <CopyLinkButton
              compact
              testId="saint-modal-copy-link-btn"
              path={buildHeritagePath({
                subTab: 'SAINTS',
                saintSlug: getSaintRouteSlug(saint, lang),
                lang,
              })}
              contextTitle={loc.fullName}
            />
            <button
              type="button"
              onClick={onClose}
              aria-label={uiLabel(lang, 'close')}
              className="p-2 rounded-lg hover:opacity-75 min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row gap-6 items-start">
            <SaintPortraitFrame
              portraitUrl={saint.portraitUrl}
              fullName={loc.fullName}
              subtitle={loc.religiousTitle}
              lifeSpan={lifeSpan}
              size="lg"
              zoomable
            />

            <div className="space-y-2.5 flex-1 min-w-0">
              <h2 className="text-2xl sm:text-3xl font-semibold leading-tight font-editorial">
                {loc.fullName}
              </h2>
              <p className="text-sm font-medium" style={{ color: 'var(--v-text-muted)' }}>
                {loc.religiousTitle}
              </p>

              <div
                className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs pt-1"
                style={{ color: 'var(--v-text-muted)' }}
              >
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} />
                  {uiLabel(lang, 'saintFeastLabel')} {String(effectiveFeastDay).padStart(2, '0')}/
                  {String(effectiveFeastMonth).padStart(2, '0')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} />
                  {loc.countryName}
                </span>
                {lifeSpan && <span className="tabular-nums">{lifeSpan}</span>}
                {saint.canonizationOrBeatificationYear && (
                  <span className="tabular-nums">
                    {uiLabel(lang, 'saintCanonizedLabel')} {saint.canonizationOrBeatificationYear}
                  </span>
                )}
              </div>
            </div>
          </div>

          {cleanQuote && (
            <blockquote
              className="rounded-xl border border-l-4 p-5 font-editorial text-lg sm:text-xl italic leading-relaxed"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderTopColor: 'var(--v-border)',
                borderRightColor: 'var(--v-border)',
                borderBottomColor: 'var(--v-border)',
                borderLeftColor: 'var(--v-accent)',
                color: 'var(--v-text-primary)',
              }}
            >
              “{cleanQuote}”
            </blockquote>
          )}

          <div className="space-y-3.5">
            <h3
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--v-rubric)' }}
            >
              {uiLabel(lang, 'saintBioHeading')}
            </h3>

            {cleanedFullBiography && isRichHtmlContent(cleanedFullBiography) ? (
              <SafeRichTextRenderer
                html={cleanedFullBiography}
                className="space-y-3.5 font-reader leading-relaxed"
              />
            ) : (
              <div className="space-y-3.5 font-reader leading-relaxed">
                {bioParagraphs.map((para, idx) => {
                  const isPrayer = /^(Lời nguyện|Prayer):/i.test(para);
                  if (isPrayer) {
                    return (
                      <div
                        key={idx}
                        className="rounded-xl border p-4 italic text-sm sm:text-base leading-relaxed"
                        style={{
                          backgroundColor: 'color-mix(in srgb, var(--v-accent-soft) 55%, var(--v-bg-secondary))',
                          borderColor: 'color-mix(in srgb, var(--v-accent) 30%, var(--v-border))',
                        }}
                      >
                        <span className="font-semibold not-italic" style={{ color: 'var(--v-rubric)' }}>
                          {para.slice(0, para.indexOf(':') + 1)}
                        </span>
                        {para.slice(para.indexOf(':') + 1)}
                      </div>
                    );
                  }
                  return <p key={idx}>{para}</p>;
                })}
              </div>
            )}

            {lang === 'vi' && missalFeast?.appendix && (
              <details
                className="mt-3 rounded-xl border p-4"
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
