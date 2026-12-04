import React, { useEffect, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

interface TwoStepDeleteModalProps {
  open: boolean;
  itemLabel: string;
  description: string;
  lang: string;
  onCancel: () => void;
  onConfirmDelete: () => void;
}

export function TwoStepDeleteModal({
  open,
  itemLabel,
  description,
  lang,
  onCancel,
  onConfirmDelete,
}: TwoStepDeleteModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    if (open) {
      setStep(1);
      setAcknowledged(false);
    }
  }, [open]);

  if (!open) return null;

  const isVi = lang === 'vi';
  const bi = (vi: string, en: string) => (isVi ? vi : en);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="two-step-delete-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-xl"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-rubric)',
          color: 'var(--v-text-primary)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--v-accent-soft)',
                color: 'var(--v-rubric)',
              }}
            >
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p
                className="text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--v-rubric)' }}
              >
                {bi(`Xác nhận bước ${step}/2`, `Confirmation Step ${step}/2`)}
              </p>
              <h3 id="two-step-delete-title" className="text-lg font-semibold leading-tight">
                {bi('Xác nhận xóa dữ liệu', 'Confirm Deletion')}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={bi('Đóng', 'Close')}
            className="p-1.5 rounded-lg hover:opacity-75"
            style={{ color: 'var(--v-text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className="rounded-xl border px-3.5 py-2.5 text-sm"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
          }}
        >
          <p className="font-semibold">{itemLabel}</p>
          <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
            {description}
          </p>
        </div>

        {step === 1 ? (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
              }}
            >
              {bi('Hủy bỏ', 'Cancel')}
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2 rounded-lg text-xs font-semibold min-h-[40px]"
              style={{
                backgroundColor: 'var(--v-rubric)',
                color: '#FFFFFF',
              }}
            >
              {bi('Tiếp tục sang bước 2', 'Continue to Step 2')}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <label className="flex items-start gap-2.5 text-xs leading-relaxed cursor-pointer">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                {bi(
                  'Tôi hiểu rằng mục này sẽ bị xóa vĩnh viễn khỏi IndexedDB và Firestore Cloud (không tự hồi sinh khi tải lại trang).',
                  'I understand this item will be permanently removed from IndexedDB and Firestore Cloud (and will not reappear on reload).'
                )}
              </span>
            </label>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                }}
              >
                {bi('Giữ lại', 'Keep It')}
              </button>
              <button
                type="button"
                disabled={!acknowledged}
                onClick={() => {
                  onConfirmDelete();
                  onCancel();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold min-h-[40px] disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--v-rubric)',
                  color: '#FFFFFF',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{bi('Xóa vĩnh viễn', 'Delete Permanently')}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
