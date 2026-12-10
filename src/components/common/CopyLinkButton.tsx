import React, { useEffect, useState } from 'react';
import { Check, Link2 } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { buildAbsoluteAppUrl, translateAppPathname } from '../../services/app-router';
import { copyTextToClipboard } from '../../services/liturgical-share';
import { emitCopyLinkToast } from './CopyLinkToast';

interface CopyLinkButtonProps {
  /** Relative app path (e.g. "/di-san/thanh-vinh-son-phaolo" or "/en/heritage/st-vincent-de-paul") or full URL */
  path: string;
  /** Accessible context title for screen readers */
  contextTitle?: string;
  compact?: boolean;
  testId?: string;
}

export function CopyLinkButton({
  path,
  contextTitle,
  compact = false,
  testId,
}: CopyLinkButtonProps) {
  const { cms } = useAppData();
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;
  const isVi = lang === 'vi';

  const [copied, setCopied] = useState(false);
  const [lastCopiedUrl, setLastCopiedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2400);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const resolvedUrl = /^https?:\/\//i.test(path)
    ? path
    : buildAbsoluteAppUrl(
        translateAppPathname({
          pathname: path,
          targetLang: lang,
          saints: cms.saints,
          prayers: cms.prayers,
        })
      );

  const defaultLabel = isVi ? 'Sao chép link' : 'Copy link';
  const copiedLabel = isVi ? 'Đã sao chép' : 'Copied';

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(resolvedUrl);
    setLastCopiedUrl(resolvedUrl);
    if (ok) {
      setCopied(true);
      emitCopyLinkToast(lang, resolvedUrl);
    }
  };

  return (
    <button
      type="button"
      data-testid={testId ?? 'copy-link-btn'}
      data-copied-url={lastCopiedUrl ?? resolvedUrl}
      onClick={handleCopy}
      aria-label={
        contextTitle ? `${defaultLabel}: ${contextTitle}` : defaultLabel
      }
      title={resolvedUrl}
      className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold whitespace-nowrap shrink-0 transition-colors hover:opacity-85 ${
        compact
          ? 'px-2.5 py-1.5 text-[11px] min-h-[34px]'
          : 'px-3 py-1.5 text-xs min-h-[38px]'
      }`}
      style={{
        borderColor: copied ? 'var(--v-accent)' : 'var(--v-border)',
        backgroundColor: copied ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
        color: copied ? 'var(--v-accent)' : 'var(--v-text-primary)',
      }}
    >
      {copied ? (
        <Check
          className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-3.5 h-3.5 shrink-0'}
          style={{ color: 'var(--v-accent)' }}
          aria-hidden="true"
        />
      ) : (
        <Link2
          className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-3.5 h-3.5 shrink-0'}
          style={{ color: 'var(--v-accent)' }}
          aria-hidden="true"
        />
      )}
      <span>{copied ? copiedLabel : defaultLabel}</span>
    </button>
  );
}
