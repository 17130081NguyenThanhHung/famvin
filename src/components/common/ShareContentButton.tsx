import React, { useEffect, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { uiLabel } from '../../lib/i18n';
import {
  buildSharePayload,
  shareLiturgicalContent,
  type ShareDeepLinkTarget,
} from '../../services/liturgical-share';
import { emitCopyLinkToast } from './CopyLinkToast';

interface ShareContentButtonProps {
  target: ShareDeepLinkTarget;
  title: string;
  subtitle?: string;
  excerpt?: string;
  ariaLabel?: string;
  compact?: boolean;
}

export function ShareContentButton({
  target,
  title,
  subtitle,
  excerpt,
  ariaLabel,
  compact = false,
}: ShareContentButtonProps) {
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const [status, setStatus] = useState<'idle' | 'shared' | 'copied' | 'failed'>('idle');
  const [lastUrl, setLastUrl] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'idle') return;
    const timer = window.setTimeout(() => setStatus('idle'), 3500);
    return () => window.clearTimeout(timer);
  }, [status]);

  const handleShare = async () => {
    const payload = buildSharePayload({
      target,
      title,
      subtitle,
      excerpt,
    });
    const result = await shareLiturgicalContent(payload);
    setLastUrl(result.url);
    if (result.outcome === 'shared') {
      setStatus('shared');
    } else if (result.outcome === 'copied') {
      setStatus('copied');
      emitCopyLinkToast(lang, result.url);
    } else if (result.outcome === 'failed') {
      setStatus('failed');
    }
  };

  const isSuccess = status === 'shared' || status === 'copied';
  const labelText =
    status === 'shared'
      ? uiLabel(lang, 'shareShared')
      : status === 'copied'
        ? uiLabel(lang, 'shareCopied')
        : status === 'failed'
          ? uiLabel(lang, 'shareFailed')
          : uiLabel(lang, 'shareButton');

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={ariaLabel ?? `${uiLabel(lang, 'shareButton')}: ${title}`}
      title={lastUrl ?? (ariaLabel ?? uiLabel(lang, 'shareButton'))}
      data-shared-url={lastUrl ?? undefined}
      className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold whitespace-nowrap shrink-0 transition-colors hover:opacity-85 ${
        compact ? 'px-2.5 py-1 text-[11px] min-h-[32px]' : 'px-3 py-1.5 text-xs min-h-[36px]'
      }`}
      style={{
        borderColor: isSuccess ? 'var(--v-accent)' : 'var(--v-border)',
        backgroundColor: isSuccess ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
        color: isSuccess ? 'var(--v-accent)' : 'var(--v-text-primary)',
      }}
    >
      {isSuccess ? (
        <Check className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} aria-hidden="true" />
      ) : (
        <Share2
          className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'}
          style={{ color: 'var(--v-accent)' }}
          aria-hidden="true"
        />
      )}
      <span>{labelText}</span>
    </button>
  );
}
