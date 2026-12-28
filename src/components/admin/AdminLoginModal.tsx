import React, { useEffect, useState } from 'react';
import { Check, Copy, Lock, LogIn, LogOut, ShieldAlert, X } from 'lucide-react';
import type { AdminAccessState } from '../../services/admin-auth';
import { uiLabel } from '../../lib/i18n';

interface AdminLoginModalProps {
  open: boolean;
  onClose: () => void;
  access: AdminAccessState;
  lang: string;
  onLoginGoogle: () => Promise<void>;
  onLogout: () => Promise<void>;
  busy?: boolean;
  redirectPending?: boolean;
  errorMessage?: string | null;
}

export function AdminLoginModal({
  open,
  onClose,
  access,
  lang,
  onLoginGoogle,
  onLogout,
  busy = false,
  redirectPending = false,
  errorMessage,
}: AdminLoginModalProps) {
  const [copiedUid, setCopiedUid] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isVi = lang === 'vi';
  const bi = (vi: string, en: string) => (isVi ? vi : en);
  const isBusy = Boolean(busy || redirectPending || access.status === 'loading');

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-modal-title"
      data-testid="admin-login-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border p-6 space-y-5 shadow-xl"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
          color: 'var(--v-text-primary)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--v-accent-soft)',
                color: access.status === 'unauthorized' ? 'var(--v-rubric)' : 'var(--v-accent)',
              }}
            >
              {access.status === 'unauthorized' ? (
                <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Lock className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 id="admin-login-modal-title" className="text-xl font-semibold leading-tight">
                {bi('Cổng Đăng Nhập Quản Trị', 'Administrator Sign-In')}
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
                {bi(
                  'Phụng Vụ Vinh Sơn · Xác thực bảo mật Firebase',
                  'Vincentian Liturgy · Protected Firebase Auth'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={uiLabel(lang, 'close')}
            className="p-2 rounded-lg hover:opacity-75 min-h-[36px] min-w-[36px] flex items-center justify-center"
            style={{ color: 'var(--v-text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {access.status === 'unauthorized' ? (
          <div className="space-y-4">
            <div
              className="rounded-xl border p-3.5 text-sm leading-relaxed"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-rubric)',
              }}
            >
              <p className="font-semibold mb-1" style={{ color: 'var(--v-rubric)' }}>
                {uiLabel(lang, 'adminGateUnauthorizedTitle')}
              </p>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                {uiLabel(lang, 'adminGateUnauthorizedDesc', { email: access.email ?? '—' })}
              </p>
            </div>

            {access.uid && (
              <div
                className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2"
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
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold shrink-0 min-h-[34px]"
                  style={{
                    borderColor: 'var(--v-accent)',
                    color: 'var(--v-accent)',
                    backgroundColor: 'var(--v-bg-elevated)',
                  }}
                >
                  {copiedUid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {copiedUid ? uiLabel(lang, 'adminUidCopied') : uiLabel(lang, 'adminCopyUid')}
                  </span>
                </button>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border text-xs font-medium min-h-[40px]"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                }}
              >
                {uiLabel(lang, 'close')}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onLogout()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold min-h-[40px] disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--v-accent)',
                  color: 'var(--v-accent-contrast)',
                }}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{uiLabel(lang, 'adminGateSwitchBtn')}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
              {bi(
                'Khu vực Quản trị được ẩn khỏi thanh điều hướng công cộng. Chỉ tài khoản Google có trong danh sách Quản trị viên mới được phép mở và chỉnh sửa dữ liệu Kinh Phụng Vụ & Di Sản.',
                'The Admin workspace is hidden from public navigation. Only authorized Administrator Google accounts can unlock and edit Liturgical & Heritage content.'
              )}
            </p>

            {errorMessage && (
              <div
                role="alert"
                data-testid="admin-login-error"
                className="rounded-xl border px-3.5 py-2.5 text-xs font-medium leading-relaxed"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-rubric)',
                  color: 'var(--v-rubric)',
                }}
              >
                {errorMessage}
              </div>
            )}

            <button
              type="button"
              disabled={isBusy}
              onClick={() => void onLoginGoogle()}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold min-h-[46px] transition-opacity hover:opacity-90 disabled:opacity-60"
              style={{
                backgroundColor: 'var(--v-accent)',
                color: 'var(--v-accent-contrast)',
              }}
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>
                {redirectPending
                  ? bi('Đang hoàn tất đăng nhập Google...', 'Completing Google sign-in...')
                  : isBusy
                    ? bi('Đang xác thực...', 'Authenticating...')
                    : uiLabel(lang, 'adminGateLoginBtn')}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
