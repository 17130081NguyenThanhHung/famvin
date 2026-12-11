import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  FolderCog,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { PrayerCategoryRecord, VincentianPrayerItem } from '../../types/heritage';
import {
  buildUniquePrayerCategorySlug,
  countPrayersInCategory,
  getDynamicPrayerCategoryLabel,
  sortPrayerCategories,
  type UpsertPrayerCategoryInput,
} from '../../services/prayer-categories';
import { toSlug } from '../../lib/slug';

interface PrayerCategoriesManagerModalProps {
  open: boolean;
  lang: string;
  categories: readonly PrayerCategoryRecord[];
  prayers: readonly VincentianPrayerItem[];
  onClose: () => void;
  onUpsertCategory: (input: UpsertPrayerCategoryInput) => void;
  onReorderCategory: (categoryId: string, direction: 'UP' | 'DOWN') => void;
  onDeleteCategory: (categoryId: string) => Promise<void>;
}

const EXTRA_LANG_FIELDS: { code: string; label: string; placeholder: string }[] = [
  { code: 'en', label: 'English', placeholder: 'e.g. Vincentian Spirituality' },
  { code: 'fr', label: 'Français', placeholder: 'ex. Spiritualité Vincentienne' },
  { code: 'es', label: 'Español', placeholder: 'ej. Espiritualidad Vicenciana' },
  { code: 'it', label: 'Italiano', placeholder: 'es. Spiritualità Vincenziana' },
  { code: 'la', label: 'Latin', placeholder: 'ex. Preces Vincentianae' },
];

export function PrayerCategoriesManagerModal({
  open,
  lang,
  categories,
  prayers,
  onClose,
  onUpsertCategory,
  onReorderCategory,
  onDeleteCategory,
}: PrayerCategoriesManagerModalProps) {
  const isVi = lang === 'vi';
  const bi = (vi: string, en: string) => (isVi ? vi : en);

  const sortedCategories = useMemo(() => sortPrayerCategories(categories), [categories]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameByLang, setNameByLang] = useState<Record<string, string>>({ vi: '', en: '' });
  const [slugInput, setSlugInput] = useState<string>('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState<boolean>(false);
  const [sortOrderInput, setSortOrderInput] = useState<number>(sortedCategories.length + 1);
  const [showMultilang, setShowMultilang] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [pendingDelete, setPendingDelete] = useState<{
    category: PrayerCategoryRecord;
    prayerCount: number;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const resetFormForCreate = () => {
    setEditingId(null);
    setNameByLang({ vi: '', en: '', fr: '', es: '', it: '', la: '' });
    setSlugInput('');
    setSlugManuallyEdited(false);
    setSortOrderInput(
      sortedCategories.reduce((max, c) => Math.max(max, c.sortOrder || 0), 0) + 1
    );
    setFormError(null);
  };

  useEffect(() => {
    if (!open) return;
    resetFormForCreate();
    setPendingDelete(null);
    setShowMultilang(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingDelete) {
          setPendingDelete(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, pendingDelete, onClose]);

  if (!open) return null;

  const previewSlug = buildUniquePrayerCategorySlug(
    slugInput.trim() || nameByLang.vi || nameByLang.en || 'danh-muc-moi',
    sortedCategories,
    editingId
  );

  const handleStartEdit = (cat: PrayerCategoryRecord) => {
    setEditingId(cat.id);
    setNameByLang({
      vi: cat.translations.vi?.name ?? '',
      en: cat.translations.en?.name ?? '',
      fr: cat.translations.fr?.name ?? '',
      es: cat.translations.es?.name ?? '',
      it: cat.translations.it?.name ?? '',
      la: cat.translations.la?.name ?? '',
    });
    setSlugInput(cat.slug);
    setSlugManuallyEdited(true);
    setSortOrderInput(cat.sortOrder);
    setFormError(null);
    const hasExtra = EXTRA_LANG_FIELDS.some((f) => Boolean(cat.translations[f.code]?.name?.trim()));
    if (hasExtra) setShowMultilang(true);
  };

  const handleViNameChange = (val: string) => {
    setNameByLang((prev) => ({ ...prev, vi: val }));
    setFormError(null);
    if (!slugManuallyEdited) {
      setSlugInput(toSlug(val));
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const viTrim = (nameByLang.vi ?? '').trim();
    const enTrim = (nameByLang.en ?? '').trim();
    if (!viTrim && !enTrim) {
      setFormError(
        bi(
          'Vui lòng nhập tên danh mục (tiếng Việt hoặc tiếng Anh).',
          'Please enter a category name (Vietnamese or English).'
        )
      );
      return;
    }

    onUpsertCategory({
      id: editingId,
      nameByLang,
      slug: slugInput.trim() || toSlug(viTrim || enTrim),
      sortOrder: Math.max(1, Number(sortOrderInput) || sortedCategories.length + 1),
    });
    resetFormForCreate();
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      await onDeleteCategory(pendingDelete.category.id);
      if (editingId === pendingDelete.category.id) {
        resetFormForCreate();
      }
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prayer-categories-modal-title"
      data-testid="prayer-categories-manager-modal"
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
          color: 'var(--v-text-primary)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
          style={{
            borderColor: 'var(--v-border)',
            backgroundColor: 'var(--v-bg-secondary)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <FolderCog className="w-5 h-5 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
            <div className="min-w-0">
              <h3 id="prayer-categories-modal-title" className="text-base font-semibold truncate">
                {bi('Quản lý danh mục Kho Kinh Nguyện', 'Manage Prayer Categories')}
              </h3>
              <p className="text-xs truncate" style={{ color: 'var(--v-text-muted)' }}>
                {bi(
                  'Thêm, đổi tên, sắp xếp thứ tự hoặc xóa danh mục mà vẫn bảo toàn 100% bài kinh.',
                  'Add, rename, reorder, or safely delete categories while preserving 100% of prayers.'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={bi('Đóng quản lý danh mục', 'Close category manager')}
            className="p-2 rounded-lg border min-h-[36px] min-w-[36px] flex items-center justify-center hover:opacity-80"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-elevated)',
            }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* Safe Uncategorized Delete Confirmation Banner */}
          {pendingDelete && (
            <div
              role="alertdialog"
              aria-labelledby="confirm-delete-cat-title"
              data-testid="delete-category-confirm-box"
              className="rounded-xl border-2 p-4 space-y-3"
              style={{
                borderColor: 'var(--v-rubric)',
                backgroundColor: 'color-mix(in srgb, var(--v-rubric) 8%, var(--v-bg-elevated))',
              }}
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="w-5 h-5 shrink-0 mt-0.5"
                  style={{ color: 'var(--v-rubric)' }}
                  aria-hidden="true"
                />
                <div className="space-y-1 min-w-0">
                  <h4
                    id="confirm-delete-cat-title"
                    className="text-sm font-semibold"
                    style={{ color: 'var(--v-rubric)' }}
                  >
                    {bi(
                      `Xác nhận xóa danh mục “${getDynamicPrayerCategoryLabel(pendingDelete.category.id, sortedCategories, lang, 'ADMIN')}”`,
                      `Confirm deleting category “${getDynamicPrayerCategoryLabel(pendingDelete.category.id, sortedCategories, lang, 'ADMIN')}”`
                    )}
                  </h4>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-primary)' }}>
                    {pendingDelete.prayerCount > 0
                      ? bi(
                          `Danh mục này đang có ${pendingDelete.prayerCount} bài kinh. Khi xóa danh mục, các bài kinh này KHÔNG bị xóa mà sẽ chuyển sang mục 'Chưa phân loại'. Bạn có chắc chắn muốn xóa?`,
                          `This category currently contains ${pendingDelete.prayerCount} prayer(s). Deleting it will NOT delete the prayers — they will move to 'Uncategorized'. Are you sure you want to delete?`
                        )
                      : bi(
                          'Danh mục này hiện chưa có bài kinh nào. Bạn có chắc chắn muốn xóa danh mục này?',
                          'This category has no prayers. Are you sure you want to delete it?'
                        )}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingDelete(null)}
                  disabled={isDeleting}
                  className="px-3.5 py-2 rounded-lg border text-xs font-medium min-h-[36px]"
                  style={{
                    borderColor: 'var(--v-border)',
                    backgroundColor: 'var(--v-bg-elevated)',
                  }}
                >
                  {bi('Hủy', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmDelete()}
                  disabled={isDeleting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white min-h-[36px] disabled:opacity-60"
                  style={{ backgroundColor: 'var(--v-rubric)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {isDeleting
                      ? bi('Đang xóa...', 'Deleting...')
                      : bi('Xác nhận xóa danh mục', 'Confirm Delete Category')}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Add / Edit Category Form */}
          <form
            onSubmit={handleSubmitForm}
            className="rounded-xl border p-4 space-y-3.5"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: editingId ? 'var(--v-accent)' : 'var(--v-border)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-accent)' }}>
                {editingId
                  ? bi('Chỉnh sửa danh mục', 'Edit Category')
                  : bi('Thêm danh mục mới', 'Add New Category')}
              </h4>
              {editingId && (
                <button
                  type="button"
                  onClick={resetFormForCreate}
                  className="text-xs font-medium underline underline-offset-2"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {bi('Hủy sửa · Thêm mới', 'Cancel Edit')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6">
                <label
                  htmlFor="cat-name-vi"
                  className="text-[11px] font-semibold block mb-1"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {bi('Tên danh mục (Tiếng Việt) *', 'Category Name (Vietnamese) *')}
                </label>
                <input
                  id="cat-name-vi"
                  type="text"
                  value={nameByLang.vi ?? ''}
                  onChange={(e) => handleViNameChange(e.target.value)}
                  placeholder={bi('Vd: Kinh Linh Đạo Vinh Sơn', 'e.g. Vincentian Spirituality')}
                  className="w-full rounded-lg border px-3 py-2 text-sm min-h-[40px]"
                  style={{
                    backgroundColor: 'var(--v-bg-elevated)',
                    borderColor: 'var(--v-border)',
                  }}
                />
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="cat-slug-input"
                  className="text-[11px] font-semibold block mb-1"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {bi('Đường dẫn URL (Slug không dấu)', 'URL Slug')}
                </label>
                <input
                  id="cat-slug-input"
                  type="text"
                  value={slugInput}
                  onChange={(e) => {
                    setSlugManuallyEdited(true);
                    setSlugInput(e.target.value);
                  }}
                  placeholder="kinh-linh-dao-vinh-son"
                  className="w-full rounded-lg border px-3 py-2 text-xs font-mono min-h-[40px]"
                  style={{
                    backgroundColor: 'var(--v-bg-elevated)',
                    borderColor: 'var(--v-border)',
                  }}
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="cat-sort-order"
                  className="text-[11px] font-semibold block mb-1"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {bi('Thứ tự', 'Order')}
                </label>
                <input
                  id="cat-sort-order"
                  type="number"
                  min={1}
                  max={999}
                  value={sortOrderInput}
                  onChange={(e) => setSortOrderInput(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums min-h-[40px]"
                  style={{
                    backgroundColor: 'var(--v-bg-elevated)',
                    borderColor: 'var(--v-border)',
                  }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-mono truncate" style={{ color: 'var(--v-text-muted)' }}>
                URL: <strong style={{ color: 'var(--v-text-primary)' }}>/kinh-nguyen/{previewSlug}</strong>
              </span>
              <button
                type="button"
                onClick={() => setShowMultilang((prev) => !prev)}
                className="font-semibold underline underline-offset-2"
                style={{ color: 'var(--v-accent)' }}
              >
                {showMultilang
                  ? bi('Ẩn tên đa ngôn ngữ (EN/FR/ES/IT/LA)', 'Hide multilingual names')
                  : bi('+ Thêm tên đa ngôn ngữ (EN/FR/ES/IT/LA)', '+ Multilingual names (EN/FR/ES/IT/LA)')}
              </button>
            </div>

            {showMultilang && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                {EXTRA_LANG_FIELDS.map((field) => (
                  <div key={field.code}>
                    <label
                      htmlFor={`cat-name-${field.code}`}
                      className="text-[11px] font-medium block mb-1"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {field.label}
                    </label>
                    <input
                      id={`cat-name-${field.code}`}
                      type="text"
                      value={nameByLang[field.code] ?? ''}
                      onChange={(e) =>
                        setNameByLang((prev) => ({ ...prev, [field.code]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs min-h-[36px]"
                      style={{
                        backgroundColor: 'var(--v-bg-elevated)',
                        borderColor: 'var(--v-border)',
                      }}
                    />
                  </div>
                ))}
              </div>
            )}

            {formError && (
              <p className="text-xs font-medium" style={{ color: 'var(--v-rubric)' }}>
                {formError}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold min-h-[38px]"
                style={{
                  backgroundColor: 'var(--v-accent)',
                  color: 'var(--v-accent-contrast)',
                }}
              >
                {editingId ? (
                  <>
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{bi('Lưu thay đổi danh mục', 'Save Category Changes')}</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{bi('Thêm danh mục', 'Add Category')}</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Existing Categories List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
                {bi(`Danh sách danh mục hiện có (${sortedCategories.length})`, `Active Categories (${sortedCategories.length})`)}
              </h4>
              <span className="text-[11px]" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Liên kết cố định bằng categoryId', 'Linked via stable categoryId')}
              </span>
            </div>

            {sortedCategories.length === 0 ? (
              <div
                className="rounded-xl border p-6 text-center text-xs"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                  color: 'var(--v-text-muted)',
                }}
              >
                {bi(
                  'Chưa có danh mục nào. Hãy thêm danh mục mới ở biểu mẫu phía trên.',
                  'No categories yet. Add a new category using the form above.'
                )}
              </div>
            ) : (
              <div
                className="rounded-xl border divide-y overflow-hidden"
                style={{ borderColor: 'var(--v-border)' }}
              >
                {sortedCategories.map((cat, idx) => {
                  const prayerCount = countPrayersInCategory(prayers, cat.id, sortedCategories);
                  const displayName = getDynamicPrayerCategoryLabel(
                    cat.id,
                    sortedCategories,
                    lang,
                    'ADMIN'
                  );
                  const isEditingThis = editingId === cat.id;

                  return (
                    <div
                      key={cat.id}
                      className="px-3.5 py-3 flex flex-wrap items-center justify-between gap-3"
                      style={{
                        backgroundColor: isEditingThis
                          ? 'var(--v-accent-soft)'
                          : 'var(--v-bg-elevated)',
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span
                          className="text-xs font-mono font-semibold tabular-nums px-2 py-0.5 rounded border shrink-0"
                          style={{
                            borderColor: 'var(--v-border)',
                            backgroundColor: 'var(--v-bg-secondary)',
                            color: 'var(--v-text-muted)',
                          }}
                        >
                          #{cat.sortOrder}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{displayName}</div>
                          <div
                            className="text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5"
                            style={{ color: 'var(--v-text-muted)' }}
                          >
                            <span className="font-mono">/kinh-nguyen/{cat.slug}</span>
                            <span>·</span>
                            <span className="tabular-nums font-medium">
                              {prayerCount} {bi('bài kinh', 'prayers')}
                            </span>
                            {cat.translations.en?.name && isVi && (
                              <>
                                <span>·</span>
                                <span className="truncate">{cat.translations.en.name}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onReorderCategory(cat.id, 'UP')}
                          disabled={idx === 0}
                          aria-label={bi(`Đưa "${displayName}" lên trên`, `Move "${displayName}" up`)}
                          className="p-2 rounded-lg border min-h-[34px] min-w-[34px] flex items-center justify-center disabled:opacity-35"
                          style={{
                            borderColor: 'var(--v-border)',
                            backgroundColor: 'var(--v-bg-secondary)',
                          }}
                        >
                          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onReorderCategory(cat.id, 'DOWN')}
                          disabled={idx === sortedCategories.length - 1}
                          aria-label={bi(`Đưa "${displayName}" xuống dưới`, `Move "${displayName}" down`)}
                          className="p-2 rounded-lg border min-h-[34px] min-w-[34px] flex items-center justify-center disabled:opacity-35"
                          style={{
                            borderColor: 'var(--v-border)',
                            backgroundColor: 'var(--v-bg-secondary)',
                          }}
                        >
                          <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(cat)}
                          aria-label={bi(`Sửa danh mục "${displayName}"`, `Edit category "${displayName}"`)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium min-h-[34px]"
                          style={{
                            borderColor: isEditingThis ? 'var(--v-accent)' : 'var(--v-border)',
                            backgroundColor: 'var(--v-bg-secondary)',
                            color: isEditingThis ? 'var(--v-accent)' : 'var(--v-text-primary)',
                          }}
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{bi('Sửa', 'Edit')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              category: cat,
                              prayerCount,
                            })
                          }
                          aria-label={bi(`Xóa danh mục "${displayName}"`, `Delete category "${displayName}"`)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium min-h-[34px]"
                          style={{
                            borderColor: 'var(--v-border)',
                            backgroundColor: 'var(--v-bg-secondary)',
                            color: 'var(--v-rubric)',
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{bi('Xóa', 'Delete')}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
