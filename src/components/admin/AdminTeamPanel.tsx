import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import {
  ADMIN_ROLE_CODES,
  ADMIN_ROLE_LABELS,
  BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
  validateAdminUid,
  type AdminRoleCode,
  type AdminRoleRecord,
} from '../../services/admin-auth';
import { deleteAdminRole, listAdminRoles, upsertAdminRole } from '../../lib/firebase';

interface AdminTeamPanelProps {
  lang: string;
  currentUserUid: string | null;
  onNotify: (msg: string) => void;
}

export function AdminTeamPanel({ lang, currentUserUid, onNotify }: AdminTeamPanelProps) {
  const isVi = lang === 'vi';
  const bi = (vi: string, en: string) => (isVi ? vi : en);

  const [rows, setRows] = useState<AdminRoleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newUid, setNewUid] = useState('');
  const [newRole, setNewRole] = useState<AdminRoleCode>('LITURGY_EDITOR');
  const [newActive, setNewActive] = useState(true);

  const loadRoster = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await listAdminRoles();
      setRows(list);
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
    setErrorMsg(null);
    try {
      await upsertAdminRole(safeUid, newRole, newActive);
      setNewUid('');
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

  const handleToggleActive = async (row: AdminRoleRecord) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await upsertAdminRole(row.uid, row.role, !row.active);
      onNotify(
        bi(
          `Đã ${!row.active ? 'kích hoạt' : 'tạm khóa'} quyền cho UID ${row.uid}.`,
          `${!row.active ? 'Activated' : 'Suspended'} access for UID ${row.uid}.`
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
      setSaving(false);
    }
  };

  const handleDelete = async (uid: string) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await deleteAdminRole(uid);
      onNotify(bi(`Đã thu hồi quyền của UID ${uid}.`, `Revoked access for UID ${uid}.`));
      await loadRoster();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : bi('Không thể xóa quyền Quản trị viên.', 'Unable to revoke admin role.')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Grant / Update Admin Form */}
      <section
        className="lg:col-span-5 rounded-2xl border p-6 space-y-4"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="space-y-1">
          <h2 className="text-xl font-semibold inline-flex items-center gap-2">
            <UserPlus className="w-5 h-5" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
            <span>{bi('Cấp quyền Biên tập viên / Admin', 'Grant Editor / Admin Access')}</span>
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
            {bi(
              'Chỉ Quản trị viên Cấp cao mới có thể cấp hoặc thu hồi quyền thêm dữ liệu. Cộng tác viên đăng nhập Google sẽ thấy mã Firebase UID của họ trên màn hình Quản trị để gửi cho bạn.',
              'Only the Super Admin can grant or revoke CMS write access. Collaborators who sign in with Google can copy their Firebase UID from the Admin gate and send it to you.'
            )}
          </p>
        </div>

        <form onSubmit={(e) => void handleSaveRole(e)} className="space-y-3">
          <div>
            <label htmlFor="admin-uid-input" className="text-xs font-semibold block mb-1">
              Firebase UID
            </label>
            <input
              id="admin-uid-input"
              type="text"
              value={newUid}
              onChange={(e) => setNewUid(e.target.value)}
              placeholder={bi('Dán Firebase UID của cộng tác viên...', 'Paste collaborator Firebase UID...')}
              className="w-full rounded-lg border px-3 py-2 text-sm font-mono min-h-[42px]"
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
              className="w-full rounded-lg border px-3 py-2 text-sm min-h-[42px]"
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

          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={newActive}
              onChange={(e) => setNewActive(e.target.checked)}
            />
            <span>{bi('Kích hoạt quyền ngay lập tức', 'Activate access immediately')}</span>
          </label>

          {errorMsg && (
            <p className="text-xs font-medium" style={{ color: 'var(--v-rubric)' }}>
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
              : bi('Lưu phân quyền Admin', 'Save Admin Role')}
          </button>
        </form>
      </section>

      {/* Roster List */}
      <section
        className="lg:col-span-7 rounded-2xl border p-6 space-y-4"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">
              {bi('Danh sách Quản trị viên được ủy quyền', 'Authorized Administrators')}
            </h2>
            <p className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
              {bi(
                'Đồng bộ trực tiếp với bộ sưu tập Firestore /admins và Security Rules.',
                'Synchronized directly with Firestore /admins and Security Rules.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadRoster()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold min-h-[38px]"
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
          className="rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          style={{
            borderColor: 'var(--v-accent)',
            backgroundColor: 'var(--v-accent-soft)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 shrink-0" style={{ color: 'var(--v-accent)' }} />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{BOOTSTRAPPED_SUPER_ADMIN_EMAIL}</div>
              <div className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                {ADMIN_ROLE_LABELS.SUPER_ADMIN[lang] ?? ADMIN_ROLE_LABELS.SUPER_ADMIN.en} ·{' '}
                {bi('Chủ sở hữu hệ thống (Mặc định)', 'System Owner (Bootstrapped)')}
              </div>
            </div>
          </div>
          <span
            className="text-xs font-semibold uppercase tracking-wider"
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
        ) : rows.length === 0 ? (
          <p className="text-sm py-4" style={{ color: 'var(--v-text-muted)' }}>
            {bi(
              'Chưa có cộng tác viên nào khác được cấp quyền. Hiện chỉ có tài khoản Quản trị viên Cấp cao mới có thể thêm và xuất bản dữ liệu.',
              'No delegated editors yet. Currently only the Super Admin account can add and publish CMS data.'
            )}
          </p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--v-border)' }}>
            {rows.map((row) => (
              <div
                key={row.uid}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-mono text-xs font-semibold break-all">
                    {row.uid}
                    {row.uid === currentUserUid && (
                      <span className="ml-2 text-[11px] font-sans" style={{ color: 'var(--v-accent)' }}>
                        ({bi('Bạn', 'You')})
                      </span>
                    )}
                  </div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
                    {ADMIN_ROLE_LABELS[row.role][lang] ?? ADMIN_ROLE_LABELS[row.role].en} ·{' '}
                    <span style={{ color: row.active ? 'var(--v-accent)' : 'var(--v-rubric)' }}>
                      {row.active ? bi('Đang hoạt động', 'Active') : bi('Đã tạm khóa', 'Suspended')}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleToggleActive(row)}
                    className="px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[36px]"
                    style={{
                      borderColor: row.active ? 'var(--v-border)' : 'var(--v-accent)',
                      color: row.active ? 'var(--v-text-primary)' : 'var(--v-accent)',
                      backgroundColor: 'var(--v-bg-secondary)',
                    }}
                  >
                    {row.active ? bi('Tạm khóa', 'Suspend') : bi('Kích hoạt', 'Activate')}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    aria-label={`${bi('Thu hồi quyền', 'Revoke access')} ${row.uid}`}
                    onClick={() => void handleDelete(row.uid)}
                    className="p-2 rounded-lg border hover:opacity-75 min-h-[36px]"
                    style={{
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-rubric)',
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
