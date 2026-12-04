import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, Plus, Save, Trash2, Upload, UserCheck } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { formatRomanNumeral, getSuperiorInitials } from '../../services/superiors-profile';
import type { SuperiorGeneralProfile } from '../../types/heritage';
import { TwoStepDeleteModal } from './TwoStepDeleteModal';

interface AdminSuperiorsEditorProps {
  lang: string;
  onNotify: (msg: string) => void;
}

/** Resize an uploaded image file cleanly to a compact JPEG data URL (<= 360px wide) for lean Firestore storage. */
function compressPortraitFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxWidth = 360;
        const maxHeight = 450;
        let { width, height } = img;
        const scale = Math.min(1, maxWidth / width, maxHeight / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result ?? ''));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result ?? '');
    };
    reader.readAsDataURL(file);
  });
}

export function AdminSuperiorsEditor({ lang, onNotify }: AdminSuperiorsEditorProps) {
  const { cms, updateCms, deleteCmsEntity } = useAppData();
  const isVi = lang === 'vi';
  const bi = (viText: string, enText: string) => (isVi ? viText : enText);

  const sorted = useMemo(
    () => [...cms.superiors].sort((a, b) => a.orderNumber - b.orderNumber),
    [cms.superiors]
  );

  const [selectedId, setSelectedId] = useState<string>(
    sorted[sorted.length - 1]?.id ?? sorted[0]?.id ?? ''
  );
  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);
  const [editLang, setEditLang] = useState<'vi' | 'en'>('vi');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selected = useMemo(
    () => sorted.find((s) => s.id === selectedId) ?? sorted[0] ?? null,
    [sorted, selectedId]
  );

  // Local controlled form state synced when selectedId or editLang changes
  const [fullName, setFullName] = useState('');
  const [portraitUrl, setPortraitUrl] = useState('');
  const [termStartYear, setTermStartYear] = useState('');
  const [termEndYear, setTermEndYear] = useState('');
  const [isCurrent, setIsCurrent] = useState(false);
  const [nationalityCode, setNationalityCode] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [deathDate, setDeathDate] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [perpetualVowsDate, setPerpetualVowsDate] = useState('');
  const [ordinationDate, setOrdinationDate] = useState('');
  const [education, setEducation] = useState('');
  const [summaryBio, setSummaryBio] = useState('');

  useEffect(() => {
    if (!selected) return;
    const loc = selected.translations[editLang] ?? selected.translations.vi ?? {
      fullName: '',
      birthPlace: '',
      education: '',
      summaryBio: '',
      pastoralLetters: [],
    };
    setFullName(loc.fullName ?? '');
    setPortraitUrl(selected.portraitUrl ?? '');
    setTermStartYear(String(selected.termStartYear ?? ''));
    setTermEndYear(selected.termEndYear ? String(selected.termEndYear) : '');
    setIsCurrent(Boolean(selected.isCurrent || selected.termEndYear === null));
    setNationalityCode(selected.nationalityCode ?? '');
    setBirthDate(selected.birthDate ?? (selected.birthYear ? String(selected.birthYear) : ''));
    setDeathDate(selected.deathDate ?? (selected.deathYear ? String(selected.deathYear) : ''));
    setBirthPlace(loc.birthPlace ?? '');
    setPerpetualVowsDate(selected.perpetualVowsDate ?? '');
    setOrdinationDate(selected.ordinationDate ?? '');
    setEducation(loc.education ?? '');
    setSummaryBio(loc.summaryBio ?? '');
  }, [selected, editLang]);

  const handleUploadPortrait = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressPortraitFile(file);
      setPortraitUrl(dataUrl);
      onNotify(bi('Đã tải ảnh chân dung lên bộ nhớ tạm — nhấn “Lưu hồ sơ” để áp dụng.', 'Portrait loaded — click “Save Profile” to apply.'));
    } catch {
      onNotify(bi('Không thể đọc tệp ảnh. Vui lòng chọn ảnh JPG/PNG hợp lệ.', 'Unable to read image file. Please select a valid JPG/PNG.'));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;

    const parsedStart = Number(termStartYear) || selected.termStartYear;
    const parsedEnd = termEndYear.trim() ? Number(termEndYear) || null : null;
    const birthYearMatch = birthDate.match(/(\d{4})/);
    const deathYearMatch = deathDate.match(/(\d{4})/);

    updateCms((prev) => ({
      ...prev,
      superiors: prev.superiors.map((sup) => {
        if (sup.id !== selected.id) {
          // If marking this Superior as incumbent, clear isCurrent on others
          return isCurrent ? { ...sup, isCurrent: false } : sup;
        }
        const existingLang = sup.translations[editLang] ?? {
          fullName: '',
          summaryBio: '',
          pastoralLetters: [],
        };
        return {
          ...sup,
          portraitUrl: portraitUrl.trim() || undefined,
          termStartYear: parsedStart,
          termEndYear: isCurrent ? null : parsedEnd,
          isCurrent,
          nationalityCode: nationalityCode.trim() || sup.nationalityCode,
          birthDate: birthDate.trim() || undefined,
          birthYear: birthYearMatch ? Number(birthYearMatch[1]) : sup.birthYear,
          deathDate: deathDate.trim() || undefined,
          deathYear: deathDate.trim()
            ? deathYearMatch
              ? Number(deathYearMatch[1])
              : sup.deathYear
            : undefined,
          perpetualVowsDate: perpetualVowsDate.trim() || undefined,
          ordinationDate: ordinationDate.trim() || undefined,
          translations: {
            ...sup.translations,
            [editLang]: {
              ...existingLang,
              fullName: fullName.trim() || existingLang.fullName,
              birthPlace: birthPlace.trim() || undefined,
              education: education.trim() || undefined,
              summaryBio: summaryBio.trim(),
            },
          },
        };
      }),
    }));

    onNotify(
      bi(
        `Đã lưu hồ sơ Bề Trên Tổng Quyền #${selected.orderNumber} (${fullName.trim()}).`,
        `Saved Superior General #${selected.orderNumber} (${fullName.trim()}).`
      )
    );
  };

  const handleAddNewSuperior = () => {
    const nextOrder = (sorted[sorted.length - 1]?.orderNumber ?? 0) + 1;
    const newId = `sg-${String(nextOrder).padStart(2, '0')}`;
    const newEntry: SuperiorGeneralProfile = {
      id: newId,
      orderNumber: nextOrder,
      termStartYear: new Date().getFullYear(),
      termEndYear: null,
      isCurrent: false,
      nationalityCode: 'INT',
      generalAssemblies: [],
      translations: {
        vi: {
          fullName: `Cha Bề Trên Tổng Quyền thứ ${nextOrder}`,
          birthPlace: '',
          education: '',
          summaryBio: '',
          pastoralLetters: [],
        },
        en: {
          fullName: `Superior General #${nextOrder}`,
          birthPlace: '',
          education: '',
          summaryBio: '',
          pastoralLetters: [],
        },
      },
    };

    updateCms((prev) => ({
      ...prev,
      superiors: [...prev.superiors, newEntry],
    }));
    setSelectedId(newId);
    onNotify(
      bi(
        `Đã tạo hồ sơ mới cho Bề Trên Tổng Quyền đời thứ ${nextOrder}.`,
        `Created profile for Superior General #${nextOrder}.`
      )
    );
  };

  const handleConfirmDeleteSuperior = async () => {
    if (!selected) return;
    const removedId = selected.id;
    const removedName = selected.translations.vi?.fullName || selected.translations.en?.fullName || removedId;
    const remaining = sorted.filter((s) => s.id !== removedId);
    const result = await deleteCmsEntity('superiors', removedId);
    setSelectedId(remaining[0]?.id ?? '');
    onNotify(
      result.cloudSynced
        ? bi(
            `Đã xóa vĩnh viễn hồ sơ "${removedName}" khỏi IndexedDB & Firestore Cloud.`,
            `Permanently deleted "${removedName}" locally and on Firestore Cloud.`
          )
        : bi(
            `Đã xóa hồ sơ "${removedName}" khỏi IndexedDB. Nhấn "Xuất bản Cloud" khi trực tuyến.`,
            `Deleted "${removedName}" in IndexedDB. Publish to Cloud when online.`
          )
    );
  };

  if (!selected) return null;

  return (
    <section
      className="rounded-2xl border p-5 sm:p-6 space-y-5"
      style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--v-border)' }}>
        <div>
          <h3 className="text-lg sm:text-xl font-semibold">
            {bi(
              `Quản trị Tiểu sử & Ảnh Chân dung Các Đời Bề Trên Tổng Quyền (${sorted.length})`,
              `Manage Superiors General Biographies & Portraits (${sorted.length})`
            )}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
            {bi(
              'Cập nhật ảnh chân dung, năm sinh/mất, nơi sinh, ngày khấn trọn, ngày chịu chức, học vấn và tiểu sử. Nhấn “Xuất bản Cloud” để đồng bộ.',
              'Edit portraits, birth/death dates, birthplace, perpetual vows, ordination, education, and biography. Click “Publish Cloud” to sync.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleAddNewSuperior}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-accent)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{bi('Thêm vị kế nhiệm mới', 'Add New Superior General')}</span>
          </button>
          <button
            type="button"
            onClick={() => setDeleteModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-rubric)',
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{bi('Xóa hồ sơ này', 'Delete Profile')}</span>
          </button>
        </div>
      </div>

      {/* Selector & Language Toggle */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-9">
          <label
            htmlFor="admin-superior-select"
            className="block text-xs font-semibold uppercase tracking-wider mb-1.5"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {bi('Chọn Bề Trên Tổng Quyền cần chỉnh sửa', 'Select Superior General to Edit')}
          </label>
          <select
            id="admin-superior-select"
            value={selected.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full rounded-lg border px-3 py-2.5 text-sm font-medium min-h-[42px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            {sorted.map((s) => (
              <option key={s.id} value={s.id}>
                #{String(s.orderNumber).padStart(2, '0')} ({formatRomanNumeral(s.orderNumber)}) ·{' '}
                {s.translations.vi?.fullName ?? s.id} ({s.termStartYear} – {s.termEndYear ?? 'Hiện nay'})
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3 flex gap-1.5">
          {(['vi', 'en'] as const).map((lc) => (
            <button
              key={lc}
              type="button"
              onClick={() => setEditLang(lc)}
              className="flex-1 py-2 rounded-lg border text-xs font-semibold min-h-[42px]"
              style={{
                backgroundColor: editLang === lc ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                borderColor: editLang === lc ? 'var(--v-accent)' : 'var(--v-border)',
                color: editLang === lc ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
              }}
            >
              {lc === 'vi' ? 'Tiếng Việt' : 'English'}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Portrait Slot Editor */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-start gap-4">
            <div
              className="w-28 aspect-[4/5] rounded-xl overflow-hidden border shrink-0 flex items-center justify-center"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            >
              {portraitUrl.trim() ? (
                <img
                  src={portraitUrl}
                  alt={fullName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="text-center px-2">
                  <ImagePlus className="w-5 h-5 mx-auto mb-1" style={{ color: 'var(--v-text-muted)' }} />
                  <span className="text-xs font-serif font-semibold" style={{ color: 'var(--v-text-muted)' }}>
                    {getSuperiorInitials(fullName)}
                  </span>
                </div>
              )}
            </div>

            <div className="flex-1 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Ảnh chân dung', 'Portrait Photo')}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadPortrait}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold min-h-[38px]"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? bi('Đang xử lý...', 'Processing...') : bi('Tải ảnh lên', 'Upload Photo')}</span>
              </button>

              {portraitUrl.trim() && (
                <button
                  type="button"
                  onClick={() => setPortraitUrl('')}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs min-h-[34px]"
                  style={{
                    backgroundColor: 'transparent',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-muted)',
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{bi('Xóa ảnh', 'Remove')}</span>
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
              {bi('Hoặc dán đường dẫn URL ảnh', 'Or paste Portrait URL')}
            </label>
            <input
              type="text"
              value={portraitUrl}
              onChange={(e) => setPortraitUrl(e.target.value)}
              placeholder="/assets/superiors/superior-25.jpg"
              className="w-full rounded-lg border px-3 py-2 text-xs"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={isCurrent}
              onChange={(e) => setIsCurrent(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <UserCheck className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} />
            <span>{bi('Đánh dấu là Đương kim Bề Trên Tổng Quyền', 'Mark as Incumbent Superior General')}</span>
          </label>
        </div>

        {/* Biographical Fields */}
        <div className="lg:col-span-8 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Họ và tên', 'Full Name')} ({editLang.toUpperCase()})
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Năm bắt đầu nhiệm kỳ', 'Term Start Year')}
              </label>
              <input
                type="number"
                value={termStartYear}
                onChange={(e) => setTermStartYear(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Năm kết thúc (để trống nếu đương nhiệm)', 'Term End Year (blank if current)')}
              </label>
              <input
                type="number"
                disabled={isCurrent}
                value={isCurrent ? '' : termEndYear}
                onChange={(e) => setTermEndYear(e.target.value)}
                placeholder={bi('Hiện nay', 'Present')}
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums disabled:opacity-50"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Ngày / Năm sinh', 'Date / Year of Birth')}
              </label>
              <input
                type="text"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                placeholder="09/05/1959"
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Ngày / Năm mất (trống nếu còn sống)', 'Date / Year of Death (blank if living)')}
              </label>
              <input
                type="text"
                value={deathDate}
                onChange={(e) => setDeathDate(e.target.value)}
                placeholder="27/09/1660"
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Ngày khấn trọn / Nhập Tu Hội', 'Perpetual Vows Date')}
              </label>
              <input
                type="text"
                value={perpetualVowsDate}
                onChange={(e) => setPerpetualVowsDate(e.target.value)}
                placeholder="08/04/1982"
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Ngày chịu chức Linh mục', 'Priestly Ordination Date')}
              </label>
              <input
                type="text"
                value={ordinationDate}
                onChange={(e) => setOrdinationDate(e.target.value)}
                placeholder="29/06/1983"
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Nơi sinh', 'Birthplace')} ({editLang.toUpperCase()})
              </label>
              <input
                type="text"
                value={birthPlace}
                onChange={(e) => setBirthPlace(e.target.value)}
                placeholder="Buenos Aires, Argentina"
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Mã quốc tịch', 'Nationality Code')}
              </label>
              <input
                type="text"
                value={nationalityCode}
                onChange={(e) => setNationalityCode(e.target.value)}
                placeholder="SI / AR"
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Trình độ học vấn', 'Education & Academic Background')} ({editLang.toUpperCase()})
              </label>
              <input
                type="text"
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                placeholder={bi('Chủng viện, học vị Thần học / Giáo luật...', 'Seminary, Theology / Canon Law degrees...')}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Tiểu sử & Dấu ấn Sứ vụ', 'Biography & Legacy')} ({editLang.toUpperCase()})
              </label>
              <textarea
                rows={4}
                value={summaryBio}
                onChange={(e) => setSummaryBio(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm leading-relaxed"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold min-h-[42px]"
              style={{
                backgroundColor: 'var(--v-accent)',
                color: 'var(--v-accent-contrast)',
              }}
            >
              <Save className="w-4 h-4" />
              <span>{bi('Lưu hồ sơ Bề Trên Tổng Quyền', 'Save Superior General Profile')}</span>
            </button>
          </div>
        </div>
      </form>

      <TwoStepDeleteModal
        open={deleteModalOpen}
        itemLabel={selected.translations.vi?.fullName || selected.translations.en?.fullName || selected.id}
        description={bi(
          'Xóa vĩnh viễn hồ sơ Bề Trên Tổng Quyền này khỏi IndexedDB và Firestore Cloud.',
          'Permanently delete this Superior General profile from IndexedDB and Firestore Cloud.'
        )}
        lang={lang}
        onCancel={() => setDeleteModalOpen(false)}
        onConfirmDelete={() => void handleConfirmDeleteSuperior()}
      />
    </section>
  );
}
