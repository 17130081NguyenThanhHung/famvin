import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock3,
  KeyRound,
  Mail,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  ADMIN_ROLE_CODES,
  ADMIN_ROLE_LABELS,
  BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
  mergeAdminRoster,
  normalizeAdminEmail,
  sanitizeAdminDisplayName,
  validateAdminUid,
  type AdminRoleCode,
  type AdminRosterEntry,
} from '../../services/admin-auth';
import {
  listAdminInvites,
  listAdminRoles,
  revokeAdminAccess,
  upsertAdminEmailInvite,
  upsertAdminRole,
} from '../../lib/firebase';

interface AdminTeamPanelProps {
  lang: string;
  currentUserUid: string | null;
  onNotify: (msg: string) => void;
}

type GrantMode = 'EMAIL' | 'UID';

export function AdminTeamPanel({ lang, currentUserUid, onNotify }: AdminTeamPanelProps) {
  const isVi = lang === 'vi';
  const bi = (vi: string, en: string) => (isVi ? vi : en);

  const [entries, setEntries] = useState<AdminRosterEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyEntryKey, setBusyEntryKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [grantMode, setGrantMode] = useState<GrantMode>('EMAIL');
  const [newEmail, setNewEmail] = useState('');
  const [newUid, setNewUid] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<AdminRoleCode>('LITURGY_EDITOR');
  const [newActive, setNewActive] = useState(true);

  const loadRoster = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [invites, uidRoles] = await Promise.all([
        listAdminInvites().catch(() => []),
        listAdminRoles().catch(() => []),
      ]);
      setEntries(mergeAdminRoster(invites, uidRoles));
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : bi('Không thể tải danh sách Quản trị viên.', 'Unable to load admin roster.')
      );
    } finally {
      setLoading(false);
    }
  }, [isVi]);

  useEffect(() => {
    void loadRoster();
  }, [loadRoster]);

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (grantMode === 'EMAIL') {
      const safeEmail = normalizeAdminEmail(newEmail);
      if (!safeEmail) {
        setErrorMsg(
          bi(
            'Vui lòng nhập địa chỉ Email Google hợp lệ (ví dụ: tencongtacvien@gmail.com).',
            'Please enter a valid Google Email address (e.g., collaborator@gmail.com).'
          )
        );
        return;
      }
      if (safeEmail === BOOTSTRAPPED_SUPER_ADMIN_EMAIL) {
        setErrorMsg(
          bi(
            'Email Quản trị viên gốc đã được bảo vệ mặc định trong hệ thống.',
            'The bootstrapped owner email is already permanently protected.'
          )
        );
        return;
      }

      setSaving(true);
      try {
        const cleanName = sanitizeAdminDisplayName(newDisplayName);
        await upsertAdminEmailInvite(safeEmail, newRole, {
          displayName: cleanName,
          active: newActive,
        });
        setNewEmail('');
        setNewDisplayName('');
        onNotify(
          bi(
            `Đã cấp quyền ${ADMIN_ROLE_LABELS[newRole].vi} cho ${safeEmail}. Hệ thống sẽ tự động liên kết tài khoản khi cộng tác viên đăng nhập Google.`,
            `Granted ${ADMIN_ROLE_LABELS[newRole].en} to ${safeEmail}. Their account will auto-link on first Google sign-in.`
          )
        );
        await loadRoster();
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : bi('Lỗi khi lưu phân quyền theo Email.', 'Failed to save email admin permission.')
        );
      } finally {
        setSaving(false);
      }
      return;
    }

    // Optional Firebase UID mode
    const safeUid = validateAdminUid(newUid);
    if (!safeUid) {
      setErrorMsg(
        bi(
          'Firebase UID không hợp lệ (chỉ gồm chữ cái, chữ số, dấu - hoặc _, dài 1–128 ký tự).',
          'Invalid Firebase UID (letters, digits, hyphen, or underscore only; 1–128 characters).'
        )
      );
      return;
    }

    setSaving(true);
    try {
      const cleanName = sanitizeAdminDisplayName(newDisplayName);
      await upsertAdminRole(safeUid, newRole, newActive, {
        displayName: cleanName || undefined,
      });
      setNewUid('');
      setNewDisplayName('');
      onNotify(
        bi(
          `Đã cấp quyền ${ADMIN_ROLE_LABELS[newRole].vi} cho UID ${safeUid}.`,
          `Granted ${ADMIN_ROLE_LABELS[newRole].en} to UID ${safeUid}.`
        )
      );
      await loadRoster();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : bi('Lỗi khi lưu phân quyền Quản trị viên.', 'Failed to save admin role.')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleChangeRole = async (entry: AdminRosterEntry, nextRole: AdminRoleCode) => {
    if (nextRole === entry.role) return;
    setBusyEntryKey(entry.entryKey);
    setErrorMsg(null);
    try {
      if (entry.email) {
        await upsertAdminEmailInvite(entry.email, nextRole, {
          displayName: entry.displayName,
          active: entry.active,
        });
      } else if (entry.uid) {
        await upsertAdminRole(entry.uid, nextRole, entry.active, {
          displayName: entry.displayName,
        });
      }
      const targetLabel = entry.email ?? entry.uid ?? '';
      onNotify(
        bi(
          `Đã đổi vai trò của ${targetLabel} thành ${ADMIN_ROLE_LABELS[nextRole].vi}.`,
          `Updated role for ${targetLabel} to ${ADMIN_ROLE_LABELS[nextRole].en}.`
        )
      );
      await loadRoster();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : bi('Không thể đổi vai trò Quản trị viên.', 'Unable to update admin role.')
      );
    } finally {
      setBusyEntryKey(null);
    }
  };

  const handleToggleActive = async (entry: AdminRosterEntry) => {
    setBusyEntryKey(entry.entryKey);
    setErrorMsg(null);
    try {
      const nextActive = !entry.active;
      if (entry.email) {
        await upsertAdminEmailInvite(entry.email, entry.role, {
          displayName: entry.displayName,
          active: nextActive,
        });
      } else if (entry.uid) {
        await upsertAdminRole(entry.uid, entry.role, nextActive, {
          displayName: entry.displayName,
        });
      }
      const targetLabel = entry.email ?? entry.uid ?? '';
      onNotify(
        bi(
          `Đã ${nextActive ? 'kích hoạt' : 'tạm khóa'} quyền cho ${targetLabel}.`,
          `${nextActive ? 'Activated' : 'Suspended'} access for ${targetLabel}.`
        )
      );
      await loadRoster();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : bi('Không thể cập nhật trạng thái.', 'Unable to update status.')
      );
    } finally {
      setBusyEntryKey(null);
    }
  };

  const handleRevoke = async (entry: AdminRosterEntry) => {
    setBusyEntryKey(entry.entryKey);
    setErrorMsg(null);
    try {
      await revokeAdminAccess({ email: entry.email, uid: entry.uid });
      const targetLabel = entry.email ?? entry.uid ?? '';
      onNotify(
        bi(`Đã thu hồi toàn bộ quyền của ${targetLabel}.`, `Revoked access for ${targetLabel}.`)
      );
      await loadRoster();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : bi('Không thể xóa quyền Quản trị viên.', 'Unable to revoke admin role.')
      );
    } finally {
      setBusyEntryKey(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Grant / Update Admin Form (Email-first + optional Firebase UID tab) */}
      <section
        className="lg:col-span-5 rounded-2xl border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="space-y-1">
          <h2 className="text-xl font-semibold inline-flex items-center gap-2">
            <UserPlus className="w-5 h-5 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
            <span>{bi('Cấp quyền Biên tập viên / Admin', 'Grant Editor / Admin Access')}</span>
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
            {bi(
              'Nhập trực tiếp địa chỉ Email Google của cộng tác viên để cấp quyền. Khi họ đăng nhập Google tại /admin, hệ thống sẽ tự động đối chiếu Email và liên kết tài khoản.',
              'Enter a collaborator’s Google Email to grant access. When they sign in with Google at /admin, their account is automatically matched and linked.'
            )}
          </p>
        </div>

        {/* Mode Switcher: Email Google (Default) vs Firebase UID */}
        <div
          role="tablist"
          aria-label={bi('Phương thức cấp quyền', 'Grant method')}
          className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={grantMode === 'EMAIL'}
            onClick={() => {
              setGrantMode('EMAIL');
              setErrorMsg(null);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold min-h-[38px] transition-colors"
            style={{
              backgroundColor: grantMode === 'EMAIL' ? 'var(--v-accent)' : 'transparent',
              color: grantMode === 'EMAIL' ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
            }}
          >
            <Mail className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{bi('Email Google', 'Google Email')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={grantMode === 'UID'}
            onClick={() => {
              setGrantMode('UID');
              setErrorMsg(null);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold min-h-[38px] transition-colors"
            style={{
              backgroundColor: grantMode === 'UID' ? 'var(--v-accent)' : 'transparent',
              color: grantMode === 'UID' ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
            }}
          >
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Firebase UID</span>
          </button>
        </div>

        <form onSubmit={(e) => void handleSaveRole(e)} className="space-y-3.5">
          {grantMode === 'EMAIL' ? (
            <div>
              <label htmlFor="admin-email-input" className="text-xs font-semibold block mb-1">
                {bi('Email Google của cộng tác viên', 'Collaborator Google Email')}
              </label>
              <input
                id="admin-email-input"
                type="email"
                inputMode="email"
                autoComplete="off"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="tencongtacvien@gmail.com"
                className="w-full rounded-lg border px-3 py-2 text-sm min-h-[44px]"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                }}
              />
            </div>
          ) : (
            <div>
              <label htmlFor="admin-uid-input" className="text-xs font-semibold block mb-1">
                Firebase UID
              </label>
              <input
                id="admin-uid-input"
                type="text"
                autoComplete="off"
                value={newUid}
                onChange={(e) => setNewUid(e.target.value)}
                placeholder={bi(
                  'Dán Firebase UID của cộng tác viên...',
                  'Paste collaborator Firebase UID...'
                )}
                className="w-full rounded-lg border px-3 py-2 text-sm font-mono min-h-[44px]"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                }}
              />
            </div>
          )}

          <div>
            <label htmlFor="admin-displayname-input" className="text-xs font-semibold block mb-1">
              {bi('Tên hiển thị / Ghi chú (tùy chọn)', 'Display Name / Note (optional)')}
            </label>
            <input
              id="admin-displayname-input"
              type="text"
              maxLength={100}
              value={newDisplayName}
              onChange={(e) => setNewDisplayName(e.target.value)}
              placeholder={bi(
                'Ví dụ: Cha Giuse Nguyễn Văn A · Ban Phụng vụ',
                'e.g., Fr. Joseph Nguyen · Liturgy Team'
              )}
              className="w-full rounded-lg border px-3 py-2 text-sm min-h-[44px]"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
              }}
            />
          </div>

          <div>
            <label htmlFor="admin-role-select" className="text-xs font-semibold block mb-1">
              {bi('Vai trò phân quyền', 'Assigned Role')}
            </label>
            <select
              id="admin-role-select"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as AdminRoleCode)}
              className="w-full rounded-lg border px-3 py-2 text-sm min-h-[44px]"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
              }}
            >
              {ADMIN_ROLE_CODES.map((code) => (
                <option key={code} value={code}>
                  {ADMIN_ROLE_LABELS[code][lang] ?? ADMIN_ROLE_LABELS[code].en} ({code})
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2.5 text-xs cursor-pointer py-1">
            <input
              type="checkbox"
              checked={newActive}
              onChange={(e) => setNewActive(e.target.checked)}
              className="w-4 h-4"
            />
            <span>{bi('Kích hoạt quyền ngay lập tức', 'Activate access immediately')}</span>
          </label>

          {errorMsg && (
            <p
              role="alert"
              className="text-xs font-medium rounded-lg border px-3 py-2"
              style={{
                color: 'var(--v-rubric)',
                borderColor: 'var(--v-rubric)',
                backgroundColor: 'var(--v-bg-secondary)',
              }}
            >
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold min-h-[44px] transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{
              backgroundColor: 'var(--v-accent)',
              color: 'var(--v-accent-contrast)',
            }}
          >
            {saving
              ? bi('Đang lưu lên Firestore...', 'Saving to Firestore...')
              : grantMode === 'EMAIL'
                ? bi('Cấp quyền qua Email Google', 'Grant Access by Email')
                : bi('Lưu phân quyền theo UID', 'Save Role by UID')}
          </button>
        </form>
      </section>

      {/* Roster List */}
      <section
        className="lg:col-span-7 rounded-2xl border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">
              {bi('Danh sách Quản trị viên được ủy quyền', 'Authorized Administrators')}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
              {bi(
                'Đồng bộ trực tiếp với Firestore /admin_invites, /admins và Security Rules.',
                'Synchronized directly with Firestore /admin_invites, /admins, and Security Rules.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadRoster()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-secondary)',
            }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{bi('Tải lại', 'Refresh')}</span>
          </button>
        </div>

        {/* Bootstrapped Super Admin Row */}
        <div
          className="rounded-xl border px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
          style={{
            borderColor: 'var(--v-accent)',
            backgroundColor: 'var(--v-accent-soft)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 shrink-0" style={{ color: 'var(--v-accent)' }} />
            <div className="min-w-0">
              <div className="text-sm font-semibold break-all">{BOOTSTRAPPED_SUPER_ADMIN_EMAIL}</div>
              <div className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                {ADMIN_ROLE_LABELS.SUPER_ADMIN[lang] ?? ADMIN_ROLE_LABELS.SUPER_ADMIN.en} ·{' '}
                {bi('Chủ sở hữu hệ thống (Mặc định)', 'System Owner (Bootstrapped)')}
              </div>
            </div>
          </div>
          <span
            className="text-xs font-semibold uppercase tracking-wider shrink-0"
            style={{ color: 'var(--v-accent)' }}
          >
            {bi('Bảo vệ cố định', 'Protected')}
          </span>
        </div>

        {/* Delegated Admins from Firestore */}
        {loading ? (
          <p className="text-sm py-4" style={{ color: 'var(--v-text-muted)' }}>
            {bi('Đang tải danh sách từ Firestore...', 'Loading roster from Firestore...')}
          </p>
        ) : entries.length === 0 ? (
          <p className="text-sm py-4 leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
            {bi(
              'Chưa có cộng tác viên nào khác được cấp quyền. Nhập Email Google ở biểu mẫu bên cạnh để mời Biên tập viên Phụng vụ, Biên tập viên Di sản hoặc Quản trị viên Cấp cao.',
              'No delegated editors yet. Enter a Google Email in the form to invite a Liturgy Editor, Heritage Editor, or Super Admin.'
            )}
          </p>
        ) : (
          <div className="space-y-3">
            {entries.map((entry) => {
              const isRowBusy = saving || busyEntryKey === entry.entryKey;
              const isSelf = Boolean(entry.uid && entry.uid === currentUserUid);
              const isLinked = entry.linkStatus === 'LINKED';
              const primaryLabel = entry.email ?? entry.uid ?? '—';

              return (
                <div
                  key={entry.entryKey}
                  data-testid={`admin-roster-row-${entry.entryKey}`}
                  className="rounded-xl border p-4 space-y-3"
                  style={{
                    borderColor: 'var(--v-border)',
                    backgroundColor: 'var(--v-bg-secondary)',
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-semibold break-all">
                          {primaryLabel}
                        </span>
                        {isSelf && (
                          <span
                            className="text-[11px] font-semibold"
                            style={{ color: 'var(--v-accent)' }}
                          >
                            ({bi('Bạn', 'You')})
                          </span>
                        )}
                      </div>

                      {entry.displayName && (
                        <p className="text-xs font-medium" style={{ color: 'var(--v-text-primary)' }}>
                          {entry.displayName}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs pt-0.5">
                        <span
                          className="inline-flex items-center gap-1 font-medium"
                          style={{
                            color: isLinked ? 'var(--v-accent)' : 'var(--v-text-muted)',
                          }}
                        >
                          {isLinked ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <Clock3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            {isLinked
                              ? bi('Đã liên kết tài khoản', 'Account linked')
                              : bi('Chờ đăng nhập lần đầu', 'Pending first sign-in')}
                          </span>
                        </span>

                        <span aria-hidden="true" style={{ color: 'var(--v-text-muted)' }}>
                          ·
                        </span>

                        <span
                          className="font-medium"
                          style={{
                            color: entry.active ? 'var(--v-accent)' : 'var(--v-rubric)',
                          }}
                        >
                          {entry.active
                            ? bi('Đang hoạt động', 'Active')
                            : bi('Đã tạm khóa', 'Suspended')}
                        </span>

                        {entry.uid && entry.email && (
                          <>
                            <span aria-hidden="true" style={{ color: 'var(--v-text-muted)' }}>
                              ·
                            </span>
                            <code
                              className="text-[11px] font-mono"
                              style={{ color: 'var(--v-text-muted)' }}
                              title={entry.uid}
                            >
                              UID: {entry.uid.length > 14 ? `${entry.uid.slice(0, 10)}…` : entry.uid}
                            </code>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Action Row: Inline Change Role + Suspend/Activate + Revoke */}
                  <div
                    className="pt-2.5 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    style={{ borderColor: 'var(--v-border)' }}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <label
                        htmlFor={`role-select-${entry.entryKey}`}
                        className="text-xs font-medium shrink-0"
                        style={{ color: 'var(--v-text-muted)' }}
                      >
                        {bi('Đổi vai trò:', 'Role:')}
                      </label>
                      <select
                        id={`role-select-${entry.entryKey}`}
                        aria-label={`${bi('Đổi vai trò cho', 'Change role for')} ${primaryLabel}`}
                        value={entry.role}
                        disabled={isRowBusy}
                        onChange={(e) =>
                          void handleChangeRole(entry, e.target.value as AdminRoleCode)
                        }
                        className="rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[38px] flex-1 sm:max-w-[230px]"
                        style={{
                          backgroundColor: 'var(--v-bg-elevated)',
                          borderColor: 'var(--v-border)',
                        }}
                      >
                        {ADMIN_ROLE_CODES.map((code) => (
                          <option key={code} value={code}>
                            {ADMIN_ROLE_LABELS[code][lang] ?? ADMIN_ROLE_LABELS[code].en}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isRowBusy}
                        onClick={() => void handleToggleActive(entry)}
                        className="px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[38px] transition-opacity hover:opacity-85 disabled:opacity-50"
                        style={{
                          borderColor: entry.active ? 'var(--v-border)' : 'var(--v-accent)',
                          color: entry.active ? 'var(--v-text-primary)' : 'var(--v-accent)',
                          backgroundColor: 'var(--v-bg-elevated)',
                        }}
                      >
                        {entry.active ? bi('Tạm khóa', 'Suspend') : bi('Kích hoạt', 'Activate')}
                      </button>

                      <button
                        type="button"
                        disabled={isRowBusy}
                        aria-label={`${bi('Thu hồi quyền', 'Revoke access')} ${primaryLabel}`}
                        onClick={() => void handleRevoke(entry)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[38px] hover:opacity-80 disabled:opacity-50"
                        style={{
                          borderColor: 'var(--v-border)',
                          backgroundColor: 'var(--v-bg-elevated)',
                          color: 'var(--v-rubric)',
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{bi('Thu hồi', 'Revoke')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
