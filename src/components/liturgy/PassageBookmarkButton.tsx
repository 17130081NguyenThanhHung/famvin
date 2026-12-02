import React from 'react';
import { Bookmark } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { uiLabel } from '../../lib/i18n';

interface PassageBookmarkButtonProps {
  isBookmarked: boolean;
  passageTitle: string;
  onToggle: () => void;
  compact?: boolean;
}

export function PassageBookmarkButton({
  isBookmarked,
  passageTitle,
  onToggle,
  compact = true,
}: PassageBookmarkButtonProps) {
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const label = isBookmarked
    ? uiLabel(lang, 'bookmarkSaved')
    : uiLabel(lang, 'bookmarkSave');

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isBookmarked}
      aria-label={`${label}: ${passageTitle}`}
      className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold whitespace-nowrap shrink-0 transition-colors hover:opacity-85 ${
        compact ? 'px-2.5 py-1 text-[11px] min-h-[32px]' : 'px-3 py-1.5 text-xs min-h-[36px]'
      }`}
      style={{
        borderColor: isBookmarked ? 'var(--v-accent)' : 'var(--v-border)',
        backgroundColor: isBookmarked ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
        color: isBookmarked ? 'var(--v-accent)' : 'var(--v-text-primary)',
      }}
    >
      <Bookmark
        className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'}
        fill={isBookmarked ? 'currentColor' : 'none'}
        style={{ color: 'var(--v-accent)' }}
        aria-hidden="true"
      />
      <span>{label}</span>
    </button>
  );
}
