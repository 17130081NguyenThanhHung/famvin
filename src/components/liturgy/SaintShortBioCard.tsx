import React, { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, ExternalLink, Sparkles } from 'lucide-react';
import { SaintPortraitFrame } from '../heritage/SaintPortraitFrame';
import { SafeRichTextRenderer } from '../common/SafeRichTextRenderer';
import { pickLocalized } from '../../lib/i18n';
import {
  cleanSaintBioHtml,
  cleanSaintBioPlainText,
  isRichHtmlContent,
} from '../../lib/rich-text-sanitizer';
import { cleanVietnameseOcrText } from '../../services/cms-persistence';
import { splitBiographyParagraphs, stripOuterQuotes } from '../../services/saints-enrichment';
import {
  CHURCH_SAINT_BIO_SOURCE_URL_REGEX,
  normalizeChurchSaintBioLocale,
  resolveLocalizedChurchSaintBio,
  splitChurchSaintFullBioParagraphs,
  type ChurchSaintBioLocale,
  type ChurchSaintBioRecord,
} from '../../services/church-saint-bios';
import type { SaintProfile } from '../../types/heritage';
import type { RomanSaintBioEntry } from '../../data/roman-saints-biographies';

interface SaintShortBioCardProps {
  lang: string;
  vincentianSaints: SaintProfile[];
  churchSaintBio?: ChurchSaintBioRecord | null;
  romanSaintBio: RomanSaintBioEntry | null;
  rankLabel?: string;
  isCommemoration?: boolean;
  onOpenSaintInHeritage?: (saintId: string) => void;
  onOpenSaintProfile: (saintId: string) => void;
}

/**
 * Collapsible "Tiểu sử ngắn của vị Thánh" card displayed directly above Giáo đầu
 * for both Vincentian Family Saints/Blesseds and General Roman Saints.
 * Includes a "Xem đầy đủ / Thu gọn" toggle so the prayer canvas stays calm and focused.
 */
export function SaintShortBioCard({
  lang,
  vincentianSaints,
  churchSaintBio = null,
  romanSaintBio,
  rankLabel,
  isCommemoration = false,
  onOpenSaintInHeritage,
  onOpenSaintProfile,
}: SaintShortBioCardProps) {
  const [expanded, setExpanded] = useState(false);

  const hasVincentian = vincentianSaints.length > 0;
  const hasChurchBio = !hasVincentian && Boolean(churchSaintBio);
  if (!hasVincentian && !hasChurchBio && !romanSaintBio) return null;

  const isVi = lang === 'vi';
  const uiLocale: ChurchSaintBioLocale = normalizeChurchSaintBioLocale(lang);
  const UI_COPY: Record<
    ChurchSaintBioLocale,
    {
      readMore: string;
      showLess: string;
      commemoration: string;
      todaysSaint: string;
      generalCalendar: string;
      sourceReference: string;
    }
  > = {
    vi: {
      readMore: 'Xem đầy đủ',
      showLess: 'Thu gọn',
      commemoration: 'Kỷ niệm vị Thánh trong ngày',
      todaysSaint: 'Tiểu sử vị Thánh hôm nay',
      generalCalendar: 'Lịch Chung Rô-ma',
      sourceReference: 'Nguồn tham khảo',
    },
    en: {
      readMore: 'Read more',
      showLess: 'Show less',
      commemoration: 'Saint Commemoration',
      todaysSaint: 'Today’s Saint',
      generalCalendar: 'General Roman Calendar',
      sourceReference: 'Source reference',
    },
    fr: {
      readMore: 'Lire la suite',
      showLess: 'Réduire',
      commemoration: 'Commémoration du saint',
      todaysSaint: 'Saint du jour',
      generalCalendar: 'Calendrier romain général',
      sourceReference: 'Source de référence',
    },
    es: {
      readMore: 'Leer más',
      showLess: 'Mostrar menos',
      commemoration: 'Conmemoración del santo',
      todaysSaint: 'Santo del día',
      generalCalendar: 'Calendario Romano General',
      sourceReference: 'Fuente de referencia',
    },
    it: {
      readMore: 'Leggi tutto',
      showLess: 'Riduci',
      commemoration: 'Commemorazione del santo',
      todaysSaint: 'Santo del giorno',
      generalCalendar: 'Calendario Romano Generale',
      sourceReference: 'Fonte di riferimento',
    },
  };
  const copy = UI_COPY[uiLocale];
  const toggleLabel = expanded ? copy.showLess : copy.readMore;

  return (
    <section
      data-testid="daily-saint-summary-card"
      aria-label={isVi ? 'Tiểu sử ngắn vị Thánh hôm nay' : copy.todaysSaint}
      className="rounded-xl border p-4 sm:p-5 space-y-3"
      style={{
        borderColor: 'color-mix(in srgb, var(--v-accent) 32%, var(--v-border))',
        backgroundColor: 'color-mix(in srgb, var(--v-accent-soft) 50%, var(--v-bg-secondary))',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2">
          <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
          <span
            className="text-xs font-bold uppercase tracking-wider"
            style={{ color: 'var(--v-accent)' }}
          >
            {isCommemoration ? copy.commemoration : copy.todaysSaint}
          </span>
        </div>
        <span className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
          {hasVincentian
            ? isVi
              ? 'Di Sản Gia Đình Vinh Sơn'
              : 'Vincentian Family Heritage'
            : hasChurchBio
              ? copy.generalCalendar
              : rankLabel || copy.generalCalendar}
        </span>
      </div>

      {hasVincentian ? (
        <div className="space-y-3">
          {vincentianSaints.slice(0, 2).map((saint) => {
            const tr = pickLocalized(saint.translations, lang);
            const rankText =
              saint.canonizationRank === 'SAINT'
                ? isVi
                  ? 'Thánh'
                  : 'Saint'
                : isVi
                  ? 'Chân phước'
                  : 'Blessed';
            const lifeSpan =
              saint.birthYear || saint.deathYear
                ? `${saint.birthYear ?? '?'} – ${saint.deathYear ?? '?'}`
                : null;
            const cleanedShortBio = cleanSaintBioPlainText(
              cleanVietnameseOcrText(tr?.shortBio ?? '')
            );
            const cleanedFullBio = cleanSaintBioHtml(
              cleanVietnameseOcrText(tr?.fullBiography ?? '')
            );
            const fullBioIsHtml = isRichHtmlContent(cleanedFullBio);
            const fullBioParagraphs = fullBioIsHtml
              ? []
              : splitBiographyParagraphs(cleanedFullBio);
            const canExpand = Boolean(cleanedFullBio);
            const cleanedQuote = tr?.famousQuote
              ? stripOuterQuotes(cleanSaintBioPlainText(cleanVietnameseOcrText(tr.famousQuote)))
              : '';

            return (
              <div
                key={saint.id}
                className="rounded-lg border p-3.5 sm:p-4 space-y-3"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-elevated)',
                }}
              >
                <div className="flex items-start gap-3.5 sm:gap-4">
                  <SaintPortraitFrame
                    portraitUrl={saint.portraitUrl}
                    fullName={tr?.fullName ?? saint.id}
                    subtitle={tr?.religiousTitle}
                    lifeSpan={lifeSpan}
                    size="md"
                    zoomable
                  />
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded"
                        style={{
                          backgroundColor: 'var(--v-accent-soft)',
                          color: 'var(--v-accent)',
                        }}
                      >
                        {rankText}
                      </span>
                      <h3 className="font-editorial text-base sm:text-lg font-semibold leading-snug">
                        {tr?.fullName ?? saint.id}
                      </h3>
                      {lifeSpan && (
                        <span className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                          ({lifeSpan})
                        </span>
                      )}
                    </div>
                    {tr?.religiousTitle && (
                      <p className="text-xs sm:text-sm font-medium" style={{ color: 'var(--v-text-muted)' }}>
                        {tr.religiousTitle}
                        {tr.countryName ? ` · ${tr.countryName}` : ''}
                      </p>
                    )}
                    {cleanedShortBio && (
                      <p className="hidden sm:block text-sm leading-relaxed" style={{ color: 'var(--v-text-primary)' }}>
                        {cleanedShortBio}
                      </p>
                    )}
                  </div>
                </div>

                {cleanedShortBio && (
                  <p className="sm:hidden text-sm leading-relaxed" style={{ color: 'var(--v-text-primary)' }}>
                    {cleanedShortBio}
                  </p>
                )}

                {expanded && canExpand && (
                  <div
                    data-testid="saint-bio-expanded-content"
                    className="pt-2.5 border-t text-sm sm:text-[15px] leading-relaxed"
                    style={{
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    {fullBioIsHtml ? (
                      <SafeRichTextRenderer
                        html={cleanedFullBio}
                        className="space-y-2.5"
                      />
                    ) : (
                      <div className="space-y-2.5">
                        {fullBioParagraphs.map((para, idx) => (
                          <p key={idx} className="leading-relaxed">
                            {para}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {cleanedQuote && (
                  <p className="text-xs sm:text-sm italic" style={{ color: 'var(--v-text-muted)' }}>
                    “{cleanedQuote}”
                  </p>
                )}

                <div className="pt-0.5 flex flex-wrap items-center gap-2">
                  {canExpand && (
                    <button
                      type="button"
                      data-testid="saint-bio-toggle-btn"
                      aria-expanded={expanded}
                      onClick={() => setExpanded((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-semibold min-h-[38px] transition-colors hover:opacity-85"
                      style={{
                        borderColor: 'var(--v-border)',
                        backgroundColor: 'var(--v-bg-secondary)',
                        color: 'var(--v-text-primary)',
                      }}
                    >
                      <span>{toggleLabel}</span>
                      {expanded ? (
                        <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="open-saint-in-heritage-btn"
                    onClick={() =>
                      onOpenSaintInHeritage
                        ? onOpenSaintInHeritage(saint.id)
                        : onOpenSaintProfile(saint.id)
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold min-h-[38px] transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--v-accent)',
                      color: 'var(--v-accent-contrast)',
                    }}
                  >
                    <span>
                      {isVi ? 'Xem hồ sơ trong Di Sản' : 'View in Heritage'}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : churchSaintBio ? (
        (() => {
          const localizedBio = resolveLocalizedChurchSaintBio(churchSaintBio, lang);
          const fullBioParagraphs = splitChurchSaintFullBioParagraphs(localizedBio.fullBio);
          const trimmedSourceUrl = (churchSaintBio.sourceUrl ?? '').trim();
          const safeSourceUrl =
            trimmedSourceUrl && CHURCH_SAINT_BIO_SOURCE_URL_REGEX.test(trimmedSourceUrl)
              ? trimmedSourceUrl
              : '';
          const canExpand = fullBioParagraphs.length > 0 || Boolean(safeSourceUrl);

          return (
            <div
              data-testid="church-saint-bio-card-body"
              data-resolved-locale={localizedBio.resolvedLocale}
              className="rounded-lg border p-3.5 sm:p-4 space-y-2.5"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-elevated)',
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  data-testid="church-saint-bio-rank-badge"
                  className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded"
                  style={{
                    backgroundColor: 'var(--v-accent-soft)',
                    color: 'var(--v-accent)',
                  }}
                >
                  {localizedBio.rank}
                </span>
                <h3 className="font-editorial text-base sm:text-lg font-semibold leading-snug">
                  {localizedBio.title}
                </h3>
              </div>

              <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-primary)' }}>
                {localizedBio.summary}
              </p>

              {expanded && canExpand && (
                <div
                  data-testid="saint-bio-expanded-content"
                  className="space-y-2.5 pt-2.5 border-t text-sm sm:text-[15px] leading-relaxed"
                  style={{
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  {fullBioParagraphs.map((para, idx) => (
                    <p key={idx} className="leading-relaxed">
                      {para}
                    </p>
                  ))}
                  {safeSourceUrl && (
                    <div className="pt-1">
                      <a
                        href={safeSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="church-saint-bio-source-link"
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold underline underline-offset-2 break-all hover:opacity-80"
                        style={{ color: 'var(--v-accent)' }}
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{copy.sourceReference}</span>
                      </a>
                    </div>
                  )}
                </div>
              )}

              {canExpand && (
                <div className="pt-1">
                  <button
                    type="button"
                    data-testid="saint-bio-toggle-btn"
                    aria-expanded={expanded}
                    onClick={() => setExpanded((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-semibold min-h-[38px] transition-colors hover:opacity-85"
                    style={{
                      borderColor: 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-secondary)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    <span>{toggleLabel}</span>
                    {expanded ? (
                      <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}
            </div>
          );
        })()
      ) : romanSaintBio ? (
        <div
          className="rounded-lg border p-3.5 sm:p-4 space-y-2"
          style={{
            borderColor: 'var(--v-border)',
            backgroundColor: 'var(--v-bg-elevated)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-editorial text-base sm:text-lg font-semibold leading-snug">
              {isVi ? romanSaintBio.fullNameVi : romanSaintBio.fullNameEn}
            </h3>
            {romanSaintBio.lifeSpan && (
              <span className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                ({romanSaintBio.lifeSpan})
              </span>
            )}
          </div>
          {(isVi ? romanSaintBio.titleVi : romanSaintBio.titleEn) && (
            <p className="text-xs sm:text-sm font-medium" style={{ color: 'var(--v-text-muted)' }}>
              {isVi ? romanSaintBio.titleVi : romanSaintBio.titleEn}
            </p>
          )}
          <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-primary)' }}>
            {isVi ? romanSaintBio.shortBioVi : romanSaintBio.shortBioEn}
          </p>
          {expanded && (
            <div
              data-testid="saint-bio-expanded-content"
              className="space-y-2 pt-2 border-t text-sm leading-relaxed"
              style={{
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            >
              {(isVi ? romanSaintBio.fullBioVi : romanSaintBio.fullBioEn).map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          )}
          {(isVi ? romanSaintBio.quoteVi : romanSaintBio.quoteEn) && (
            <p className="text-xs sm:text-sm italic" style={{ color: 'var(--v-text-muted)' }}>
              “{isVi ? romanSaintBio.quoteVi : romanSaintBio.quoteEn}”
            </p>
          )}
          <div className="pt-1">
            <button
              type="button"
              data-testid="saint-bio-toggle-btn"
              aria-expanded={expanded}
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-semibold min-h-[38px] transition-colors hover:opacity-85"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
                color: 'var(--v-text-primary)',
              }}
            >
              <span>{toggleLabel}</span>
              {expanded ? (
                <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
