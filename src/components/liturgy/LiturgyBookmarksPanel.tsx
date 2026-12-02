import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronUp,
  NotebookPen,
  ScrollText,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { localizeCitation, uiLabel } from '../../lib/i18n';
import {
  filterLiturgicalBookmarks,
  type BookmarkPassageKind,
  type LiturgicalBookmark,
} from '../../services/liturgical-bookmarks';
import type { ShareDeepLinkTarget } from '../../services/liturgical-share';
import { ShareContentButton } from '../common/ShareContentButton';

interface LiturgyBookmarksPanelProps {
  bookmarks: LiturgicalBookmark[];
  onOpenBookmark: (bookmark: LiturgicalBookmark) => void;
  onRemoveBookmark: (id: string) => void;
  onUpdateNote: (id: string, note: string) => void;
  onClearAll: () => void;
  onNavigateTab: (tab: 'HOURS' | 'MASS') => void;
}

export function LiturgyBookmarksPanel({
  bookmarks,
  onOpenBookmark,
  onRemoveBookmark,
  onUpdateNote,
  onClearAll,
  onNavigateTab,
}: LiturgyBookmarksPanelProps) {
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const [kindFilter, setKindFilter] = useState<BookmarkPassageKind | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const filtered = useMemo(
    () =>
      filterLiturgicalBookmarks(bookmarks, {
        kind: kindFilter,
        query: searchQuery,
      }),
    [bookmarks, kindFilter, searchQuery]
  );

  const hourCount = useMemo(
    () => bookmarks.filter((b) => b.kind === 'HOUR').length,
    [bookmarks]
  );
  const massCount = useMemo(
    () => bookmarks.filter((b) => b.kind === 'MASS').length,
    [bookmarks]
  );

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const beginEditNote = (bookmark: LiturgicalBookmark) => {
    setEditingNoteId(bookmark.id);
    setNoteDraft(bookmark.note ?? '');
  };

  const commitNote = (id: string) => {
    onUpdateNote(id, noteDraft);
    setEditingNoteId(null);
    setNoteDraft('');
  };

  const buildShareTarget = (bookmark: LiturgicalBookmark): ShareDeepLinkTarget => {
    if (bookmark.kind === 'MASS') {
      return {
        kind: 'MASS',
        dateISO: bookmark.dateISO,
        mode: bookmark.massMode ?? 'PROPER',
        branchCode: bookmark.branchCode,
        lang: bookmark.lang,
        readingId: bookmark.readingId,
      };
    }
    return {
      kind: 'HOUR',
      dateISO: bookmark.dateISO,
      hour: bookmark.hour ?? 'MORNING_PRAYER',
      branchCode: bookmark.branchCode,
      lang: bookmark.lang,
      invitatoryPsalm: bookmark.invitatoryPsalm,
      complineHymn: bookmark.complineHymn,
      sectionId: bookmark.sectionId,
    };
  };

  return (
    <div className="space-y-6">
      <header
        className="pb-5 border-b space-y-2.5"
        style={{ borderColor: 'var(--v-border)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p
              className="text-xs font-semibold uppercase tracking-widest"
              style={{ color: 'var(--v-rubric)' }}
            >
              {uiLabel(lang, 'tabBookmarks')}
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold mt-1">
              {uiLabel(lang, 'bookmarksHeading')}
            </h2>
          </div>
          {bookmarks.length > 0 && (
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                {uiLabel(lang, 'bookmarksCountSummary', { n: bookmarks.length })}
              </span>
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors hover:opacity-85 min-h-[36px]"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                  color: 'var(--v-text-muted)',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{uiLabel(lang, 'bookmarksClearAll')}</span>
              </button>
            </div>
          )}
        </div>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
          {uiLabel(lang, 'bookmarksSubtitle')}
        </p>
      </header>

      {bookmarks.length === 0 ? (
        <div
          className="rounded-xl border p-8 sm:p-10 text-center space-y-4"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div
            className="w-12 h-12 rounded-xl mx-auto flex items-center justify-center border"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-accent)',
            }}
          >
            <Bookmark className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-lg font-semibold font-editorial">
              {uiLabel(lang, 'bookmarksEmptyTitle')}
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
              {uiLabel(lang, 'bookmarksEmptyDesc')}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigateTab('HOURS')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 min-h-[40px]"
              style={{
                backgroundColor: 'var(--v-accent)',
                color: 'var(--v-accent-contrast)',
              }}
            >
              <ScrollText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{uiLabel(lang, 'bookmarksGoHours')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('MASS')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-semibold transition-colors hover:opacity-85 min-h-[40px]"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-elevated)',
                color: 'var(--v-text-primary)',
              }}
            >
              <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
              <span>{uiLabel(lang, 'bookmarksGoMass')}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Search & Kind Filter Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--v-text-muted)' }}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={uiLabel(lang, 'bookmarksSearchPlaceholder')}
                aria-label={uiLabel(lang, 'bookmarksSearchPlaceholder')}
                className="w-full pl-10 pr-9 py-2 rounded-lg border text-sm min-h-[40px]"
                style={{
                  backgroundColor: 'var(--v-bg-primary)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={uiLabel(lang, 'clearFilters')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded hover:opacity-75"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {(
                [
                  { id: 'ALL', label: `${uiLabel(lang, 'bookmarksFilterAll')} (${bookmarks.length})` },
                  { id: 'HOUR', label: `${uiLabel(lang, 'bookmarksFilterHours')} (${hourCount})` },
                  { id: 'MASS', label: `${uiLabel(lang, 'bookmarksFilterMass')} (${massCount})` },
                ] as const
              ).map((item) => {
                const active = kindFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setKindFilter(item.id)}
                    aria-pressed={active}
                    className="px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[38px]"
                    style={{
                      borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                      backgroundColor: active ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
                      color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div
              className="rounded-xl border p-8 text-center space-y-3"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
              }}
            >
              <p className="text-sm" style={{ color: 'var(--v-text-muted)' }}>
                {uiLabel(lang, 'bookmarksNoMatches')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setKindFilter('ALL');
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-lg border text-xs font-semibold min-h-[38px]"
                style={{
                  borderColor: 'var(--v-accent)',
                  backgroundColor: 'var(--v-accent-soft)',
                  color: 'var(--v-accent)',
                }}
              >
                {uiLabel(lang, 'clearFilters')}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filtered.map((bookmark) => {
                const isExpanded = Boolean(expandedIds[bookmark.id]);
                const hasMoreText = bookmark.fullText.length > bookmark.excerpt.length + 12;
                const isEditingNote = editingNoteId === bookmark.id;

                return (
                  <section
                    key={bookmark.id}
                    className="rounded-xl border p-5 sm:p-6 space-y-3.5 transition-colors"
                    style={{
                      backgroundColor: 'var(--v-bg-primary)',
                      borderColor: 'var(--v-border)',
                    }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div
                          className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium"
                          style={{ color: 'var(--v-text-muted)' }}
                        >
                          <span
                            className="font-semibold uppercase tracking-wider"
                            style={{ color: 'var(--v-accent)' }}
                          >
                            {bookmark.contextLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{bookmark.formattedDate || bookmark.dateISO}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{bookmark.celebrationTitle}</span>
                        </div>

                        <h3
                          className="text-lg sm:text-xl font-semibold font-editorial"
                          style={{ color: 'var(--v-rubric)' }}
                        >
                          {bookmark.title}
                        </h3>
                      </div>

                      {bookmark.citation && (
                        <span
                          className="text-xs font-semibold tracking-wide shrink-0"
                          style={{ color: 'var(--v-text-muted)' }}
                        >
                          {localizeCitation(bookmark.citation, lang)}
                        </span>
                      )}
                    </div>

                    {/* Saved Passage Text */}
                    <div className="space-y-2">
                      {isExpanded ? (
                        <div className="font-reader whitespace-pre-line leading-relaxed text-[15px]">
                          {bookmark.fullText}
                        </div>
                      ) : (
                        <p className="font-reader leading-relaxed text-[15px]">
                          {bookmark.excerpt}
                        </p>
                      )}

                      {hasMoreText && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(bookmark.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold hover:opacity-80"
                          style={{ color: 'var(--v-accent)' }}
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{uiLabel(lang, 'bookmarksReadLess')}</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{uiLabel(lang, 'bookmarksReadMore')}</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {/* Personal Reflection Note */}
                    {isEditingNote ? (
                      <div
                        className="rounded-lg border p-3.5 space-y-2.5"
                        style={{
                          backgroundColor: 'var(--v-bg-secondary)',
                          borderColor: 'var(--v-border)',
                        }}
                      >
                        <textarea
                          rows={2}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder={uiLabel(lang, 'bookmarksNotePlaceholder')}
                          aria-label={uiLabel(lang, 'bookmarksAddNote')}
                          className="w-full rounded-lg border px-3 py-2 text-sm resize-y"
                          style={{
                            backgroundColor: 'var(--v-bg-elevated)',
                            borderColor: 'var(--v-border)',
                            color: 'var(--v-text-primary)',
                          }}
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => commitNote(bookmark.id)}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold min-h-[34px]"
                            style={{
                              backgroundColor: 'var(--v-accent)',
                              color: 'var(--v-accent-contrast)',
                            }}
                          >
                            {uiLabel(lang, 'bookmarksSaveNote')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNoteId(null)}
                            className="px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[34px]"
                            style={{
                              borderColor: 'var(--v-border)',
                              backgroundColor: 'var(--v-bg-elevated)',
                              color: 'var(--v-text-muted)',
                            }}
                          >
                            {uiLabel(lang, 'bookmarksCancel')}
                          </button>
                        </div>
                      </div>
                    ) : bookmark.note ? (
                      <div
                        className="rounded-lg border-l-2 px-3.5 py-2.5 text-sm italic"
                        style={{
                          backgroundColor: 'var(--v-bg-secondary)',
                          borderColor: 'var(--v-accent)',
                          color: 'var(--v-text-primary)',
                        }}
                      >
                        {bookmark.note}
                      </div>
                    ) : null}

                    {/* Action Bar */}
                    <div
                      className="pt-3 border-t flex flex-wrap items-center justify-between gap-2"
                      style={{ borderColor: 'var(--v-border)' }}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenBookmark(bookmark)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 min-h-[34px]"
                          style={{
                            backgroundColor: 'var(--v-accent)',
                            color: 'var(--v-accent-contrast)',
                          }}
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{uiLabel(lang, 'bookmarksOpenInLiturgy')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => beginEditNote(bookmark)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors hover:opacity-85 min-h-[34px]"
                          style={{
                            borderColor: 'var(--v-border)',
                            backgroundColor: 'var(--v-bg-secondary)',
                            color: 'var(--v-text-primary)',
                          }}
                        >
                          <NotebookPen className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                          <span>
                            {bookmark.note
                              ? uiLabel(lang, 'bookmarksEditNote')
                              : uiLabel(lang, 'bookmarksAddNote')}
                          </span>
                        </button>

                        <ShareContentButton
                          compact
                          target={buildShareTarget(bookmark)}
                          title={`${bookmark.title} — ${bookmark.celebrationTitle}`}
                          subtitle={`${bookmark.contextLabel} · ${bookmark.formattedDate || bookmark.dateISO}`}
                          excerpt={bookmark.excerpt}
                          ariaLabel={`${uiLabel(lang, 'shareButton')}: ${bookmark.title}`}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveBookmark(bookmark.id)}
                        aria-label={`${uiLabel(lang, 'bookmarksRemove')}: ${bookmark.title}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors hover:opacity-85 min-h-[34px]"
                        style={{
                          borderColor: 'var(--v-border)',
                          backgroundColor: 'var(--v-bg-elevated)',
                          color: 'var(--v-text-muted)',
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{uiLabel(lang, 'bookmarksRemove')}</span>
                      </button>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
