import React, { useEffect } from 'react';
import {
  AlertTriangle,
  CloudDownload,
  CloudUpload,
  Download,
  Loader2,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  formatCloudConflictTimestamp,
  type PublishConflictCheckResult,
} from '../../services/cms-publish-safety';

export interface CloudPublishConflictModalProps {
  conflict: PublishConflictCheckResult | null;
  lang: string;
  isPulling: boolean;
  isPublishing: boolean;
  onPullFromCloud: () => void;
  onOverwriteCloud: () => void;
  onDownloadBackup: () => void;
  onClose: () => void;
}

export function CloudPublishConflictModal({
  conflict,
  lang,
  isPulling,
  isPublishing,
  onPullFromCloud,
  onOverwriteCloud,
  onDownloadBackup,
  onClose,
}: CloudPublishConflictModalProps) {
  const isVi = lang === 'vi';
  const bi = (vi: string, en: string) => (isVi ? vi : en);
  const busy = isPulling || isPublishing;

  useEffect(() => {
    if (!conflict) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [conflict, busy, onClose]);

  if (!conflict) return null;

  const cloudUpdatedFormatted = formatCloudConflictTimestamp(conflict.cloudUpdatedAtIso, lang);
  const localSyncedFormatted = formatCloudConflictTimestamp(conflict.localSyncedUpdatedAtIso, lang);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-publish-conflict-title"
      aria-describedby="cloud-publish-conflict-desc"
      data-testid="cloud-publish-conflict-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <div
        className="w-full max-w-xl rounded-2xl border shadow-2xl p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-rubric)',
          color: 'var(--v-text-primary)',
        }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--v-rubric) 14%, transparent)',
                color: 'var(--v-rubric)',
              }}
            >
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p
                className="text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--v-rubric)' }}
              >
                {bi('Phát hiện xung đột Firestore Cloud', 'Firestore Cloud Conflict Detected')}
              </p>
              <h2
                id="cloud-publish-conflict-title"
                className="text-base sm:text-lg font-semibold leading-snug mt-0.5"
              >
                {bi(
                  'Dữ liệu trên Cloud mới hơn phiên bản máy này vừa đồng bộ',
                  'Cloud data is newer than this device’s last sync'
                )}
              </h2>
            </div>
          </div>

          <button
            type="button"
            data-testid="conflict-modal-close-btn"
            disabled={busy}
            onClick={onClose}
            aria-label={bi('Đóng hộp thoại', 'Close dialog')}
            className="p-2 rounded-lg border transition-opacity hover:opacity-80 disabled:opacity-50 shrink-0 min-h-[40px] min-w-[40px] inline-flex items-center justify-center"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-secondary)',
              color: 'var(--v-text-primary)',
            }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Description */}
        <p
          id="cloud-publish-conflict-desc"
          className="text-xs sm:text-sm leading-relaxed"
          style={{ color: 'var(--v-text-muted)' }}
        >
          {bi(
            'Đã tạm dừng xuất bản để tránh ghi đè thay đổi từ thiết bị hoặc quản trị viên khác. Hãy so sánh mốc phiên bản bên dưới trước khi quyết định.',
            'Publishing was paused to prevent overwriting updates from another device or administrator. Compare the version checkpoints below before continuing.'
          )}
        </p>

        {/* Version / Timestamp Comparison Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div
            className="rounded-xl border p-3.5 space-y-1.5"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-accent)',
            }}
          >
            <div
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--v-accent)' }}
            >
              {bi('Bản mới nhất trên Cloud', 'Latest on Firestore Cloud')}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: 'var(--v-text-muted)' }}>
                {bi('Phiên bản:', 'Version:')}
              </span>
              <span className="font-semibold">v{conflict.cloudVersion}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: 'var(--v-text-muted)' }}>
                {bi('Cập nhật lúc:', 'Updated at:')}
              </span>
              <span className="font-semibold text-right">{cloudUpdatedFormatted}</span>
            </div>
            {conflict.cloudDataVersion && (
              <div className="flex items-center justify-between gap-2">
                <span style={{ color: 'var(--v-text-muted)' }}>Schema:</span>
                <span className="font-mono text-[11px]">{conflict.cloudDataVersion}</span>
              </div>
            )}
            {conflict.cloudUpdatedBy && (
              <div className="flex items-center justify-between gap-2">
                <span style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Bởi:', 'By:')}
                </span>
                <span className="truncate max-w-[160px] font-medium" title={conflict.cloudUpdatedBy}>
                  {conflict.cloudUpdatedBy}
                </span>
              </div>
            )}
          </div>

          <div
            className="rounded-xl border p-3.5 space-y-1.5"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
            }}
          >
            <div
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--v-text-muted)' }}
            >
              {bi('Mốc đồng bộ trên máy này', 'This Device’s Last Sync')}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: 'var(--v-text-muted)' }}>
                {bi('Đã đồng bộ:', 'Last synced:')}
              </span>
              <span className="font-semibold">
                {conflict.localSyncedVersion !== null
                  ? `v${conflict.localSyncedVersion}`
                  : bi('Chưa rõ', 'Unknown')}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: 'var(--v-text-muted)' }}>
                {bi('Thời điểm:', 'Synced at:')}
              </span>
              <span className="font-semibold text-right">{localSyncedFormatted}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: 'var(--v-text-muted)' }}>
                {bi('Bản nháp hiện tại:', 'Local draft:')}
              </span>
              <span className="font-semibold">v{conflict.localCurrentVersion}</span>
            </div>
            {conflict.localSyncedDataVersion && (
              <div className="flex items-center justify-between gap-2">
                <span style={{ color: 'var(--v-text-muted)' }}>Schema:</span>
                <span className="font-mono text-[11px]">{conflict.localSyncedDataVersion}</span>
              </div>
            )}
          </div>
        </div>

        {/* Backup reassurance + 1-click JSON export */}
        <div
          className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
            color: 'var(--v-text-muted)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
            <span>
              {bi(
                'Nếu ghi đè, hệ thống sẽ tự động sao lưu bản cục bộ vào IndexedDB trước khi xuất bản.',
                'If overwriting, a timestamped local backup is automatically saved to IndexedDB first.'
              )}
            </span>
          </div>
          <button
            type="button"
            data-testid="conflict-modal-download-backup-btn"
            disabled={busy}
            onClick={onDownloadBackup}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold shrink-0 transition-opacity hover:opacity-85 disabled:opacity-50"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-elevated)',
              color: 'var(--v-text-primary)',
            }}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{bi('Tải bản sao lưu JSON', 'Download JSON Backup')}</span>
          </button>
        </div>

        {/* Two explicit decision actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            data-testid="conflict-modal-pull-btn"
            disabled={busy}
            onClick={onPullFromCloud}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold min-h-[44px] disabled:opacity-60 transition-opacity"
            style={{
              backgroundColor: 'var(--v-accent)',
              color: 'var(--v-accent-contrast)',
            }}
          >
            {isPulling ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <CloudDownload className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {bi('Tải bản mới từ Cloud về trước', 'Load latest from Cloud first')}
            </span>
          </button>

          <button
            type="button"
            data-testid="conflict-modal-overwrite-btn"
            disabled={busy}
            onClick={onOverwriteCloud}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold min-h-[44px] disabled:opacity-60 transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--v-rubric)',
              borderColor: 'var(--v-rubric)',
              color: '#FFFFFF',
            }}
          >
            {isPublishing ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <CloudUpload className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {bi('Ghi đè Cloud bằng bản hiện tại', 'Overwrite Cloud anyway')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
