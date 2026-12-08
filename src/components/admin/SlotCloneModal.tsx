import React, { useMemo, useState } from 'react';
import { Check, Copy, Search, X } from 'lucide-react';
import type {
  CelebrationRecord,
  HourSlotOverridesBundle,
  LiturgicalHourType,
  LiturgicalSlotId,
} from '../../types/liturgy';
import {
  COMMON_OF_SAINTS_OPTIONS,
  getApplicableSlotsForHour,
  getSlotDisplayLabel,
  makeCommonLayerKey,
  makeFeastLayerKey,
  makeSeasonLayerKey,
  makeVincentianLayerKey,
  SEASON_LAYER_OPTIONS,
} from '../../services/liturgical-slot-inheritance';

export interface CloneSourceCandidate {
  layerKey: string;
  groupLabel: string;
  title: string;
  subtitle?: string;
  availableSlotIds: LiturgicalSlotId[];
}

interface SlotCloneModalProps {
  open: boolean;
  onClose: () => void;
  targetLayerKey: string;
  targetLabel: string;
  hourType: LiturgicalHourType;
  hourLabel: string;
  lang: string;
  bundle: HourSlotOverridesBundle;
  celebrations: CelebrationRecord[];
  onConfirmClone: (sourceLayerKey: string, selectedSlotIds: LiturgicalSlotId[]) => void;
}

export function SlotCloneModal({
  open,
  onClose,
  targetLayerKey,
  targetLabel,
  hourType,
  hourLabel,
  lang,
  bundle,
  celebrations,
  onConfirmClone,
}: SlotCloneModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSourceKey, setSelectedSourceKey] = useState<string>('');
  const [selectedSlots, setSelectedSlots] = useState<Set<LiturgicalSlotId>>(new Set());

  const applicableSlots = useMemo(() => getApplicableSlotsForHour(hourType), [hourType]);
  const applicableIdSet = useMemo(
    () => new Set<LiturgicalSlotId>(applicableSlots.map((s) => s.id)),
    [applicableSlots]
  );

  const candidates: CloneSourceCandidate[] = useMemo(() => {
    const list: CloneSourceCandidate[] = [];

    const countHourSlots = (layerKey: string): LiturgicalSlotId[] => {
      const hourMap = bundle[layerKey]?.[hourType];
      if (!hourMap) return [];
      return (Object.keys(hourMap) as LiturgicalSlotId[]).filter((id) => applicableIdSet.has(id));
    };

    // Vincentian celebrations
    for (const cel of celebrations) {
      if (cel.calendarScope === 'VINCENTIAN_FAMILY' || cel.calendarScope === 'BRANCH_SPECIFIC') {
        const key = makeVincentianLayerKey(cel.slug);
        if (key === targetLayerKey) continue;
        const slots = countHourSlots(key);
        const dateNote =
          cel.fixedDay && cel.fixedMonth ? `${cel.fixedDay}/${cel.fixedMonth}` : undefined;
        list.push({
          layerKey: key,
          groupLabel: 'Lễ Gia Đình Vinh Sơn',
          title: cel.translations?.vi?.title ?? cel.slug,
          subtitle: dateNote,
          availableSlotIds: slots,
        });
      }
    }

    // General Church celebrations
    for (const cel of celebrations) {
      if (cel.calendarScope === 'GENERAL_ROMAN' || cel.calendarScope === 'LOCAL') {
        const key = makeFeastLayerKey(cel.slug);
        if (key === targetLayerKey) continue;
        const slots = countHourSlots(key);
        const dateNote =
          cel.fixedDay && cel.fixedMonth ? `${cel.fixedDay}/${cel.fixedMonth}` : undefined;
        list.push({
          layerKey: key,
          groupLabel: 'Lễ Chung Giáo Hội',
          title: cel.translations?.vi?.title ?? cel.slug,
          subtitle: dateNote,
          availableSlotIds: slots,
        });
      }
    }

    // Common of Saints
    for (const common of COMMON_OF_SAINTS_OPTIONS) {
      const key = makeCommonLayerKey(common.code);
      if (key === targetLayerKey) continue;
      list.push({
        layerKey: key,
        groupLabel: 'Bộ Chung Các Thánh',
        title: common.labelVi,
        subtitle: common.shortHintVi,
        availableSlotIds: countHourSlots(key),
      });
    }

    // Seasons
    for (const season of SEASON_LAYER_OPTIONS) {
      const key = makeSeasonLayerKey(season.code);
      if (key === targetLayerKey) continue;
      list.push({
        layerKey: key,
        groupLabel: 'Phần Riêng Theo Mùa',
        title: season.labelVi,
        availableSlotIds: countHourSlots(key),
      });
    }

    // Sort: items that actually have saved custom slots in this hour first, then alphabetical
    return list.sort((a, b) => {
      if (b.availableSlotIds.length !== a.availableSlotIds.length) {
        return b.availableSlotIds.length - a.availableSlotIds.length;
      }
      return a.title.localeCompare(b.title, 'vi');
    });
  }, [bundle, celebrations, hourType, applicableIdSet, targetLayerKey]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.groupLabel.toLowerCase().includes(q) ||
        (c.subtitle && c.subtitle.toLowerCase().includes(q))
    );
  }, [candidates, searchQuery]);

  const activeSource = useMemo(
    () => candidates.find((c) => c.layerKey === selectedSourceKey) ?? null,
    [candidates, selectedSourceKey]
  );

  if (!open) return null;

  const handleSelectSource = (candidate: CloneSourceCandidate) => {
    setSelectedSourceKey(candidate.layerKey);
    setSelectedSlots(new Set(candidate.availableSlotIds));
  };

  const toggleSlot = (slotId: LiturgicalSlotId) => {
    setSelectedSlots((prev) => {
      const next = new Set(prev);
      if (next.has(slotId)) {
        next.delete(slotId);
      } else {
        next.add(slotId);
      }
      return next;
    });
  };

  const handleConfirm = () => {
    if (!activeSource || selectedSlots.size === 0) return;
    onConfirmClone(activeSource.layerKey, Array.from(selectedSlots));
    setSearchQuery('');
    setSelectedSourceKey('');
    setSelectedSlots(new Set());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="slot-clone-modal-title"
    >
      <div
        className="w-full max-w-3xl max-h-[86vh] flex flex-col rounded-xl border shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-4 px-5 py-4 border-b"
          style={{ borderColor: 'var(--v-border)' }}
        >
          <div className="min-w-0">
            <h3
              id="slot-clone-modal-title"
              className="text-base font-semibold tracking-tight"
              style={{ color: 'var(--v-text-primary)' }}
            >
              Lấy mẫu từ một lễ khác
            </h3>
            <p className="text-xs mt-1" style={{ color: 'var(--v-text-muted)' }}>
              Sao chép nhanh các phần riêng của <strong>{hourLabel}</strong> vào{' '}
              <strong>{targetLabel}</strong>, sau đó chỉ cần sửa tên Thánh hoặc câu đặc thù.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại lấy mẫu"
            className="p-2 rounded-lg transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
            style={{ color: 'var(--v-text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: 2 columns on desktop */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x overflow-hidden" style={{ borderColor: 'var(--v-border)' }}>
          {/* Left: Searchable source picker */}
          <div className="flex flex-col min-h-0 p-4 space-y-3" style={{ borderColor: 'var(--v-border)' }}>
            <label className="relative block">
              <span className="sr-only">Tìm lễ nguồn để sao chép</span>
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--v-text-muted)' }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên lễ, Chung Các Thánh, mùa..."
                className="w-full rounded-lg border pl-9 pr-3 py-2 text-sm min-h-[40px]"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              />
            </label>

            <div className="flex-1 overflow-y-auto divide-y pr-1" style={{ borderColor: 'var(--v-border)' }}>
              {filteredCandidates.map((cand) => {
                const isSelected = cand.layerKey === selectedSourceKey;
                const count = cand.availableSlotIds.length;
                return (
                  <button
                    key={cand.layerKey}
                    type="button"
                    onClick={() => handleSelectSource(cand)}
                    className="w-full text-left px-3 py-2.5 transition-colors flex items-start justify-between gap-2"
                    style={{
                      backgroundColor: isSelected
                        ? 'color-mix(in srgb, var(--v-accent) 10%, transparent)'
                        : 'transparent',
                    }}
                  >
                    <div className="min-w-0">
                      <div
                        className="text-sm font-medium truncate"
                        style={{ color: 'var(--v-text-primary)' }}
                      >
                        {cand.title}
                      </div>
                      <div className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--v-text-muted)' }}>
                        {cand.groupLabel}
                        {cand.subtitle ? ` · ${cand.subtitle}` : ''}
                      </div>
                    </div>
                    <span
                      className="text-xs font-mono tabular-nums shrink-0 mt-0.5"
                      style={{
                        color: count > 0 ? 'var(--v-accent)' : 'var(--v-text-muted)',
                      }}
                    >
                      {count > 0 ? `${count} phần` : 'Trống'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Slot checkboxes */}
          <div className="flex flex-col min-h-0 p-4 space-y-3" style={{ borderColor: 'var(--v-border)' }}>
            {!activeSource ? (
              <div className="flex-1 flex items-center justify-center text-center px-4">
                <p className="text-sm" style={{ color: 'var(--v-text-muted)' }}>
                  Chọn một lễ, bộ Chung Các Thánh hoặc mùa phụng vụ ở cột bên trái để xem các phần
                  riêng có thể sao chép.
                </p>
              </div>
            ) : activeSource.availableSlotIds.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-center px-4">
                <p className="text-sm" style={{ color: 'var(--v-text-muted)' }}>
                  <strong>{activeSource.title}</strong> hiện chưa có phần riêng nào được lưu cho{' '}
                  <strong>{hourLabel}</strong>. Hãy chọn nguồn có số phần &gt; 0.
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    Chọn các phần muốn chép ({selectedSlots.size}/{activeSource.availableSlotIds.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedSlots(
                        selectedSlots.size === activeSource.availableSlotIds.length
                          ? new Set()
                          : new Set(activeSource.availableSlotIds)
                      )
                    }
                    className="text-xs font-medium underline underline-offset-2"
                    style={{ color: 'var(--v-accent)' }}
                  >
                    {selectedSlots.size === activeSource.availableSlotIds.length
                      ? 'Bỏ chọn tất cả'
                      : 'Chọn tất cả'}
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto divide-y" style={{ borderColor: 'var(--v-border)' }}>
                  {activeSource.availableSlotIds.map((slotId) => {
                    const checked = selectedSlots.has(slotId);
                    const rawOverride = bundle[activeSource.layerKey]?.[hourType]?.[slotId];
                    const previewLine =
                      slotId === 'slot_te_deum'
                        ? rawOverride?.teDeumEnabled
                          ? 'Bật Thánh thi Te Deum'
                          : 'Tắt Thánh thi Te Deum'
                        : (rawOverride?.textByLang?.[lang] ?? rawOverride?.textByLang?.vi ?? '')
                            .split('\n')[0]
                            ?.slice(0, 90) ?? '';
                    return (
                      <label
                        key={slotId}
                        className="flex items-start gap-3 py-2.5 px-2 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSlot(slotId)}
                          className="mt-1 h-4 w-4 rounded accent-[var(--v-accent)] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div
                            className="text-sm font-medium"
                            style={{ color: 'var(--v-text-primary)' }}
                          >
                            {getSlotDisplayLabel(slotId, hourType, lang)}
                          </div>
                          {previewLine && (
                            <p
                              className="text-xs truncate mt-0.5"
                              style={{ color: 'var(--v-text-muted)' }}
                            >
                              {previewLine}
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between gap-3 px-5 py-3.5 border-t"
          style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}
        >
          <span className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
            Chỉ ghi đè các mục bạn tick chọn; các mục khác vẫn kế thừa bình thường.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border text-sm font-medium min-h-[40px] whitespace-nowrap"
              style={{
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
                backgroundColor: 'var(--v-bg-elevated)',
              }}
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={!activeSource || selectedSlots.size === 0}
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white min-h-[40px] whitespace-nowrap disabled:opacity-40"
              style={{ backgroundColor: 'var(--v-accent)' }}
            >
              {selectedSlots.size > 0 ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>Áp dụng ({selectedSlots.size} mục)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
