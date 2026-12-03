import React, { useState } from 'react';
import { Check, Copy, Lock, LogIn, LogOut, ShieldAlert } from 'lucide-react';
import type { AdminAccessState } from '../../services/admin-auth';
import { uiLabel } from '../../lib/i18n';

interface AdminAccessGateProps {
  access: AdminAccessState;
  lang: string;
  onLoginGoogle: () => Promise<void>;
  onLogout: () => Promise<void>;
  busy?: boolean;
}

export function AdminAccessGate({
  access,
  lang,
  onLoginGoogle,
  onLogout,
  busy = false,
}: AdminAccessGateProps) {
  const [copiedUid, setCopiedUid] = useState(false);

  const handleCopyUid = async () => {
    if (!access.uid) return;
    try {
      await navigator.clipboard.writeText(access.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2400);
    } catch {
      setCopiedUid(false);
    }
  };

  if (access.status === 'loading') {
    return (
      <section
        aria-live="polite"
        className="rounded-2xl border p-6 flex items-center gap-3 text-sm"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
          color: 'var(--v-text-muted)',
        }}
      >
        <Lock className="w-4 h-4 animate-pulse shrink-0" style={{ color: 'var(--v-accent)' }} />
        <span>
          {lang === 'vi'
            ? 'Đang kiểm tra trạng thái xác thực Quản trị viên...'
            : 'Verifying Administrator credentials...'}
        </span>
      </section>
    );
  }

  if (access.status === 'unauthorized') {
    return (
      <section
        data-testid="admin-access-gate"
        className="rounded-2xl border p-6 space-y-4"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-rubric)',
        }}
      >
        <div className="flex items-start gap-3.5">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--v-accent-soft)',
              color: 'var(--v-rubric)',
            }}
          >
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 flex-1 min-w-0">
            <h2 className="text-lg font-semibold">
              {uiLabel(lang, 'adminGateUnauthorizedTitle')}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
              {uiLabel(lang, 'adminGateUnauthorizedDesc', {
                email: access.email ?? '—',
              })}
            </p>
          </div>
        </div>

        {access.uid && (
          <div
            className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
            }}
          >
            <div className="min-w-0">
              <span
                className="text-[11px] font-semibold uppercase tracking-wider block"
                style={{ color: 'var(--v-text-muted)' }}
              >
                Firebase UID
              </span>
              <code className="text-xs font-mono break-all select-all">{access.uid}</code>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyUid()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold shrink-0 min-h-[36px] transition-opacity hover:opacity-85"
              style={{
                borderColor: 'var(--v-accent)',
                color: 'var(--v-accent)',
                backgroundColor: 'var(--v-bg-elevated)',
              }}
            >
              {copiedUid ? (
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {copiedUid ? uiLabel(lang, 'adminUidCopied') : uiLabel(lang, 'adminCopyUid')}
              </span>
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => void onLogout()}
            disabled={busy}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-semibold min-h-[42px] transition-opacity hover:opacity-85"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-secondary)',
              color: 'var(--v-text-primary)',
            }}
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>{uiLabel(lang, 'adminGateSwitchBtn')}</span>
          </button>
        </div>
      </section>
    );
  }

  // Unauthenticated guest gate
  return (
    <section
      data-testid="admin-access-gate"
      className="rounded-2xl border p-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
      style={{
        backgroundColor: 'var(--v-bg-elevated)',
        borderColor: 'var(--v-accent)',
      }}
    >
      <div className="flex items-start gap-3.5">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{
            backgroundColor: 'var(--v-accent-soft)',
            color: 'var(--v-accent)',
          }}
        >
          <Lock className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">{uiLabel(lang, 'adminGateTitle')}</h2>
          <p className="text-sm leading-relaxed max-w-2xl" style={{ color: 'var(--v-text-muted)' }}>
            {uiLabel(lang, 'adminGateDesc')}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void onLoginGoogle()}
        disabled={busy}
        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold min-h-[44px] whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
        style={{
          backgroundColor: 'var(--v-accent)',
          color: 'var(--v-accent-contrast)',
        }}
      >
        <LogIn className="w-4 h-4" aria-hidden="true" />
        <span>{uiLabel(lang, 'adminGateLoginBtn')}</span>
      </button>
    </section>
  );
}
