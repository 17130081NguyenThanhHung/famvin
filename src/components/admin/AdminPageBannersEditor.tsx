import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CloudUpload,
  Image as ImageIcon,
  Link2,
  Loader2,
  RotateCcw,
  Save,
  Upload,
} from 'lucide-react';
import type { LanguageItem } from '../../types/liturgy';
import {
  DEFAULT_PAGE_BANNERS,
  PAGE_BANNER_IDS,
  interpolateBannerTemplate,
  isPageBannerCustomized,
  resolvePageBanner,
  type BannerImagePosition,
  type PageBannerId,
  type PageBannersBundle,
} from '../../services/page-banners';
import {
  estimateDataUrlBytes,
  optimizeBannerImageFile,
  validateBannerImageUrl,
} from '../../services/portrait-image-optimizer';
import { CompactEditorialBanner } from '../common/CompactEditorialBanner';

export interface AdminPageBannersEditorProps {
  pageBanners: PageBannersBundle;
  uiTranslations: Record<string, Record<string, string>>;
  languages: LanguageItem[];
  activeUiLang: string;
  saintsCount: number;
  prayersCount: number;
  isCloudSyncing?: boolean;
  onSaveBanner: (
    bannerId: PageBannerId,
    input: {
      lang: string;
      subtitle: string;
      title: string;
      description: string;
      imageUrl: string;
      imagePosition: BannerImagePosition;
    }
  ) => void;
  onResetBanner: (bannerId: PageBannerId) => void;
  onPublishCloud?: () => Promise<void>;
  onNotify?: (msg: string) => void;
}

export function AdminPageBannersEditor({
  pageBanners,
  uiTranslations,
  languages,
  activeUiLang,
  saintsCount,
  prayersCount,
  isCloudSyncing = false,
  onSaveBanner,
  onResetBanner,
  onPublishCloud,
  onNotify,
}: AdminPageBannersEditorProps) {
  const bi = (vi: string, en: string) => (activeUiLang === 'vi' ? vi : en);

  const [selectedBannerId, setSelectedBannerId] = useState<PageBannerId>('heritage');
  const [editLang, setEditLang] = useState<string>('vi');

  const resolvedSaved = useMemo(
    () =>
      resolvePageBanner(selectedBannerId, editLang, pageBanners, uiTranslations, {
        totalSaints: saintsCount,
        totalPrayers: prayersCount,
      }),
    [selectedBannerId, editLang, pageBanners, uiTranslations, saintsCount, prayersCount]
  );

  const [subtitleDraft, setSubtitleDraft] = useState(resolvedSaved.rawSubtitle);
  const [titleDraft, setTitleDraft] = useState(resolvedSaved.rawTitle);
  const [descriptionDraft, setDescriptionDraft] = useState(resolvedSaved.rawDescription);
  const [imageUrlDraft, setImageUrlDraft] = useState(resolvedSaved.imageUrl);
  const [imagePosDraft, setImagePosDraft] = useState<BannerImagePosition>(
    resolvedSaved.imagePosition
  );

  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadMeta, setUploadMeta] = useState<string | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync draft form whenever Admin switches banner tab, language, or resets banner
  useEffect(() => {
    setSubtitleDraft(resolvedSaved.rawSubtitle);
    setTitleDraft(resolvedSaved.rawTitle);
    setDescriptionDraft(resolvedSaved.rawDescription);
    setImageUrlDraft(resolvedSaved.imageUrl);
    setImagePosDraft(resolvedSaved.imagePosition);
    setUrlError(null);
    setUploadMeta(null);
    setJustSaved(false);
  }, [
    selectedBannerId,
    editLang,
    resolvedSaved.rawSubtitle,
    resolvedSaved.rawTitle,
    resolvedSaved.rawDescription,
    resolvedSaved.imageUrl,
    resolvedSaved.imagePosition,
  ]);

  const activeDef = DEFAULT_PAGE_BANNERS[selectedBannerId];

  const isDirty =
    subtitleDraft.trim() !== resolvedSaved.rawSubtitle.trim() ||
    titleDraft.trim() !== resolvedSaved.rawTitle.trim() ||
    descriptionDraft.trim() !== resolvedSaved.rawDescription.trim() ||
    imageUrlDraft.trim() !== resolvedSaved.imageUrl.trim() ||
    imagePosDraft !== resolvedSaved.imagePosition;

  const previewVars = useMemo(
    () => ({
      totalSaints: saintsCount,
      totalPrayers: prayersCount,
    }),
    [saintsCount, prayersCount]
  );

  const previewSubtitle = useMemo(
    () => interpolateBannerTemplate(subtitleDraft, previewVars),
    [subtitleDraft, previewVars]
  );
  const previewTitle = useMemo(
    () => interpolateBannerTemplate(titleDraft, previewVars),
    [titleDraft, previewVars]
  );
  const previewDescription = useMemo(
    () => interpolateBannerTemplate(descriptionDraft, previewVars),
    [descriptionDraft, previewVars]
  );

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadBusy(true);
    setUrlError(null);
    try {
      const optimized = await optimizeBannerImageFile(file);
      const kb = Math.max(1, Math.round(optimized.bytes / 1024));
      const fmt = optimized.mimeType === 'image/webp' ? 'WebP' : 'JPEG';
      setImageUrlDraft(optimized.dataUrl);
      setUploadMeta(
        bi(
          `Đã tối ưu ảnh banner: ${optimized.width}×${optimized.height}px · ${kb} KB (${fmt})`,
          `Optimized banner image: ${optimized.width}×${optimized.height}px · ${kb} KB (${fmt})`
        )
      );
      setJustSaved(false);
    } catch (err) {
      setUrlError(
        err instanceof Error
          ? err.message
          : bi('Không thể xử lý tệp ảnh này.', 'Unable to process this image file.')
      );
    } finally {
      setUploadBusy(false);
    }
  };

  const handleImageUrlInputChange = (val: string) => {
    setImageUrlDraft(val);
    setUploadMeta(null);
    setJustSaved(false);
    const check = validateBannerImageUrl(val);
    setUrlError(check.valid ? null : check.reason ?? null);
  };

  const commitDraftToLocal = (): boolean => {
    const check = validateBannerImageUrl(imageUrlDraft);
    if (!check.valid) {
      setUrlError(check.reason ?? bi('Đường dẫn ảnh không hợp lệ.', 'Invalid image URL.'));
      return false;
    }

    onSaveBanner(selectedBannerId, {
      lang: editLang,
      subtitle: subtitleDraft,
      title: titleDraft,
      description: descriptionDraft,
      imageUrl: imageUrlDraft.trim() || activeDef.defaultImageUrl,
      imagePosition: imagePosDraft,
    });
    setJustSaved(true);
    return true;
  };

  const handleSaveLocal = () => {
    if (!commitDraftToLocal()) return;
    onNotify?.(
      bi(
        `Đã lưu thay đổi cho ${activeDef.label.vi} vào bộ nhớ cục bộ (IndexedDB).`,
        `Saved ${activeDef.label.en} changes to local storage (IndexedDB).`
      )
    );
  };

  const handleSaveAndSyncCloud = async () => {
    if (!commitDraftToLocal()) return;
    if (!onPublishCloud) return;
    setSyncingNow(true);
    try {
      await onPublishCloud();
      onNotify?.(
        bi(
          `Đã lưu và đồng bộ ${activeDef.label.vi} lên Firestore Cloud thành công.`,
          `Saved and synced ${activeDef.label.en} to Firestore Cloud.`
        )
      );
    } finally {
      setSyncingNow(false);
    }
  };

  const handleRestoreDefault = () => {
    onResetBanner(selectedBannerId);
    setUploadMeta(null);
    setUrlError(null);
    setJustSaved(false);
    onNotify?.(
      bi(
        `Đã khôi phục mặc định nội dung & hình ảnh của ${activeDef.label.vi}.`,
        `Restored default text & artwork for ${activeDef.label.en}.`
      )
    );
  };

  const currentImageIsDataUrl = imageUrlDraft.trim().startsWith('data:image/');
  const currentDataKb = currentImageIsDataUrl
    ? Math.max(1, Math.round(estimateDataUrlBytes(imageUrlDraft.trim()) / 1024))
    : null;

  return (
    <div className="space-y-5" data-testid="admin-page-banners-editor">
      {/* Banner Selector & Language Bar */}
      <div
        className="rounded-xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        style={{
          backgroundColor: 'var(--v-bg-secondary)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {PAGE_BANNER_IDS.map((bannerId) => {
            const def = DEFAULT_PAGE_BANNERS[bannerId];
            const active = selectedBannerId === bannerId;
            const customized = isPageBannerCustomized(bannerId, pageBanners);
            return (
              <button
                key={bannerId}
                type="button"
                data-testid={`admin-banner-tab-${bannerId}`}
                onClick={() => setSelectedBannerId(bannerId)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs sm:text-sm font-semibold transition-colors min-h-[40px]"
                style={{
                  backgroundColor: active ? 'var(--v-accent-soft)' : 'var(--v-bg-elevated)',
                  borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                  color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                }}
              >
                <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{bi(def.label.vi, def.label.en)}</span>
                {customized && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--v-accent)' }}
                    title={bi('Đã tùy chỉnh', 'Customized')}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label
            htmlFor="admin-banner-lang-select"
            className="text-xs font-medium whitespace-nowrap"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {bi('Ngôn ngữ nội dung:', 'Copy language:')}
          </label>
          <select
            id="admin-banner-lang-select"
            value={editLang}
            onChange={(e) => setEditLang(e.target.value)}
            className="rounded-lg border px-2.5 py-1.5 text-xs sm:text-sm font-medium min-h-[38px]"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            {languages.map((item) => (
              <option key={item.code} value={item.code}>
                {item.nativeName} ({item.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Live Preview */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {bi('Xem trước trực tiếp (Live Preview)', 'Live Preview')}
          </p>
          <span className="text-[11px]" style={{ color: 'var(--v-text-muted)' }}>
            {selectedBannerId === 'heritage'
              ? bi(
                  `Tự động thay {{totalSaints}} hoặc {n} → ${saintsCount}`,
                  `Auto-replaces {{totalSaints}} or {n} → ${saintsCount}`
                )
              : bi(
                  `Tổng số bài kinh hiện có: ${prayersCount}`,
                  `Current prayers count: ${prayersCount}`
                )}
          </span>
        </div>

        <CompactEditorialBanner
          testId="admin-banner-live-preview"
          headingLevel="h2"
          eyebrow={previewSubtitle}
          title={previewTitle}
          description={previewDescription}
          imageUrl={imageUrlDraft.trim() || activeDef.defaultImageUrl}
          imageAlt={resolvedSaved.imageAlt}
          imagePosition={imagePosDraft}
        />
      </div>

      {/* Form Fields */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Text Fields */}
        <div className="lg:col-span-7 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="banner-subtitle-input"
              className="block text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--v-text-secondary)' }}
            >
              {bi('Nhãn phụ (Subtitle / Eyebrow)', 'Subtitle / Eyebrow')}
            </label>
            <input
              id="banner-subtitle-input"
              data-testid="admin-banner-subtitle-input"
              type="text"
              value={subtitleDraft}
              onChange={(e) => {
                setSubtitleDraft(e.target.value);
                setJustSaved(false);
              }}
              placeholder={bi('VD: DI SẢN GIA ĐÌNH VINH SƠN', 'e.g. VINCENTIAN FAMILY HERITAGE')}
              className="w-full rounded-lg border px-3.5 py-2.5 text-sm"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="banner-title-input"
              className="block text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--v-text-secondary)' }}
            >
              {bi('Tiêu đề chính (Title)', 'Main Title')}
            </label>
            <input
              id="banner-title-input"
              data-testid="admin-banner-title-input"
              type="text"
              value={titleDraft}
              onChange={(e) => {
                setTitleDraft(e.target.value);
                setJustSaved(false);
              }}
              placeholder={
                selectedBannerId === 'heritage'
                  ? '{{totalSaints}} Thánh & Chân phước Gia đình Vinh Sơn'
                  : bi('Kinh Nguyện Truyền Thống Vinh Sơn', 'Traditional Vincentian Prayers')
              }
              className="w-full rounded-lg border px-3.5 py-2.5 text-sm font-medium"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            />
            {selectedBannerId === 'heritage' && (
              <p className="text-[11px]" style={{ color: 'var(--v-text-muted)' }}>
                {bi(
                  `Mẹo: Giữ {n} hoặc {{totalSaints}} để tự động hiển thị con số thực tế (${saintsCount}) khi bạn thêm/xóa hồ sơ.`,
                  `Tip: Use {n} or {{totalSaints}} to automatically display the live record count (${saintsCount}).`
                )}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="banner-desc-input"
              className="block text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--v-text-secondary)' }}
            >
              {bi('Mô tả ngắn (Description · tối đa 2 dòng)', 'Short Description (up to 2 lines)')}
            </label>
            <textarea
              id="banner-desc-input"
              data-testid="admin-banner-desc-input"
              rows={2}
              value={descriptionDraft}
              onChange={(e) => {
                setDescriptionDraft(e.target.value);
                setJustSaved(false);
              }}
              className="w-full rounded-lg border px-3.5 py-2.5 text-sm leading-relaxed resize-y"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            />
          </div>
        </div>

        {/* Image Upload & URL Controls */}
        <div
          className="lg:col-span-5 rounded-xl border p-4 space-y-3.5 flex flex-col justify-between"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--v-text-secondary)' }}
              >
                {bi('Hình ảnh Banner', 'Banner Artwork')}
              </span>
              {currentDataKb !== null && (
                <span className="text-[11px] font-mono" style={{ color: 'var(--v-accent)' }}>
                  {currentDataKb} KB
                </span>
              )}
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageFileSelect}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadBusy}
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm font-semibold transition-opacity hover:opacity-85 disabled:opacity-60 min-h-[42px]"
                style={{
                  backgroundColor: 'var(--v-bg-elevated)',
                  borderColor: 'var(--v-accent)',
                  color: 'var(--v-accent)',
                }}
              >
                {uploadBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {uploadBusy
                    ? bi('Đang nén ảnh (< 250KB)...', 'Compressing image (< 250KB)...')
                    : bi('Tải ảnh từ máy tính (tự nén < 250KB)', 'Upload from computer (auto < 250KB)')}
                </span>
              </button>
              {uploadMeta && (
                <p className="text-[11px] mt-1.5" style={{ color: 'var(--v-accent)' }}>
                  {uploadMeta}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="banner-image-url-input"
                className="flex items-center gap-1.5 text-xs font-medium"
                style={{ color: 'var(--v-text-muted)' }}
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{bi('Hoặc dán đường dẫn ảnh (URL)', 'Or paste an image URL')}</span>
              </label>
              <input
                id="banner-image-url-input"
                data-testid="admin-banner-url-input"
                type="text"
                value={currentImageIsDataUrl ? '' : imageUrlDraft}
                onChange={(e) => handleImageUrlInputChange(e.target.value)}
                placeholder={
                  currentImageIsDataUrl
                    ? bi('(Đang dùng ảnh tải lên từ máy — dán URL mới để thay)', '(Using uploaded image — paste URL to replace)')
                    : 'https://... hoặc /src/assets/images/...'
                }
                className="w-full rounded-lg border px-3 py-2 text-xs sm:text-sm"
                style={{
                  backgroundColor: 'var(--v-bg-elevated)',
                  borderColor: urlError ? '#dc2626' : 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              />
              {urlError && <p className="text-[11px] text-red-600 dark:text-red-400">{urlError}</p>}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="banner-image-pos-select"
                className="block text-xs font-medium"
                style={{ color: 'var(--v-text-muted)' }}
              >
                {bi('Vị trí lấy khung hình', 'Image Framing')}
              </label>
              <select
                id="banner-image-pos-select"
                value={imagePosDraft}
                onChange={(e) => {
                  setImagePosDraft(e.target.value as BannerImagePosition);
                  setJustSaved(false);
                }}
                className="w-full rounded-lg border px-3 py-2 text-xs sm:text-sm"
                style={{
                  backgroundColor: 'var(--v-bg-elevated)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              >
                <option value="top">{bi('Ưu tiên phần trên (phù hợp ảnh chân dung Thánh)', 'Focus Top (best for portraits)')}</option>
                <option value="center">{bi('Căn giữa khung hình', 'Center')}</option>
                <option value="bottom">{bi('Ưu tiên phần dưới', 'Focus Bottom')}</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div
        className="pt-3 border-t flex flex-wrap items-center justify-between gap-3"
        style={{ borderColor: 'var(--v-border)' }}
      >
        <button
          type="button"
          data-testid="admin-banner-reset-btn"
          onClick={handleRestoreDefault}
          disabled={!resolvedSaved.isCustomized && !isDirty}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs sm:text-sm font-medium transition-opacity hover:opacity-85 disabled:opacity-45 min-h-[40px]"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
            color: 'var(--v-text-secondary)',
          }}
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>{bi('Khôi phục mặc định', 'Restore Default')}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="admin-banner-save-local-btn"
            onClick={handleSaveLocal}
            disabled={Boolean(urlError) || uploadBusy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs sm:text-sm font-semibold transition-opacity hover:opacity-85 disabled:opacity-50 min-h-[40px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            {justSaved ? (
              <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <Save className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{bi('Lưu thay đổi', 'Save Changes')}</span>
          </button>

          {onPublishCloud && (
            <button
              type="button"
              data-testid="admin-banner-save-cloud-btn"
              onClick={handleSaveAndSyncCloud}
              disabled={Boolean(urlError) || uploadBusy || syncingNow || isCloudSyncing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 min-h-[40px]"
              style={{
                backgroundColor: 'var(--v-accent)',
              }}
            >
              {syncingNow || isCloudSyncing ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <CloudUpload className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{bi('Lưu & Đồng bộ Cloud', 'Save & Sync Cloud')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
