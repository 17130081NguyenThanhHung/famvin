import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  PenLine,
  RotateCcw,
  Table2,
} from 'lucide-react';
import type {
  CommonOfSaintsCode,
  LiturgicalHourType,
  LiturgicalSlotId,
} from '../../types/liturgy';
import {
  COMMON_OF_SAINTS_LABEL_MAP,
  COMMON_OF_SAINTS_OPTIONS,
  getApplicableSlotsForHour,
} from '../../services/liturgical-slot-inheritance';
import {
  getCompactSlotHeaderVi,
  type CelebrationHourStatusRow,
} from '../../services/admin-liturgy-bulk';
import { getCelebrationRankLabelVi } from '../../services/admin-advanced-filter';

interface CelebrationHoursStatusTableProps {
  rows: CelebrationHourStatusRow[];
  totalCount?: number;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  hourType: LiturgicalHourType;
  hourLabel: string;
  activeCelebrationSlug: string;
  selectedSlugs: string[];
  onChangeSelectedSlugs: (slugs: string[]) => void;
  onSelectCelebrationToEdit: (slug: string, focusSlotId?: LiturgicalSlotId) => void;
  onBulkAssignCommon: (slugs: string[], commonCode: CommonOfSaintsCode | 'AUTO') => void;
  onOpenBulkCloneModal: (slugs: string[]) => void;
  onBulkClearHourOverrides: (slugs: string[]) => void;
  onBulkSetTeDeum: (slugs: string[], mode: 'ENABLE' | 'DISABLE' | 'INHERIT') => void;
}

export function CelebrationHoursStatusTable({
  rows,
  totalCount,
  hasActiveFilters = false,
  onResetFilters,
  hourType,
  hourLabel,
  activeCelebrationSlug,
  selectedSlugs,
  onChangeSelectedSlugs,
  onSelectCelebrationToEdit,
  onBulkAssignCommon,
  onOpenBulkCloneModal,
  onBulkClearHourOverrides,
  onBulkSetTeDeum,
}: CelebrationHoursStatusTableProps) {
  const [expanded, setExpanded] = useState(true);
  const [bulkCommonChoice, setBulkCommonChoice] = useState<CommonOfSaintsCode | 'AUTO'>(
    'THANH_MUC_TU'
  );
  const [confirmClearArmed, setConfirmClearArmed] = useState(false);

  const applicableSlots = useMemo(() => getApplicableSlotsForHour(hourType), [hourType]);
  const selectedSet = useMemo(() => new Set(selectedSlugs), [selectedSlugs]);

  const visibleSlugs = useMemo(() => rows.map((r) => r.celebration.slug), [rows]);
  const selectedInVisibleCount = useMemo(
    () => visibleSlugs.filter((s) => selectedSet.has(s)).length,
    [visibleSlugs, selectedSet]
  );
  const allVisibleSelected =
    visibleSlugs.length > 0 && selectedInVisibleCount === visibleSlugs.length;
  const someVisibleSelected =
    selectedInVisibleCount > 0 && selectedInVisibleCount < visibleSlugs.length;

  const selectAllCheckboxRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (selectAllCheckboxRef.current) {
      selectAllCheckboxRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  // Disarm 2-step clear confirmation whenever selection or hour changes
  useEffect(() => {
    setConfirmClearArmed(false);
  }, [selectedSlugs, hourType]);

  const handleToggleAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleSlugs);
      onChangeSelectedSlugs(selectedSlugs.filter((s) => !visibleSet.has(s)));
    } else {
      const merged = Array.from(new Set([...selectedSlugs, ...visibleSlugs]));
      onChangeSelectedSlugs(merged);
    }
  };

  const handleToggleOne = (slug: string) => {
    if (selectedSet.has(slug)) {
      onChangeSelectedSlugs(selectedSlugs.filter((s) => s !== slug));
    } else {
      onChangeSelectedSlugs([...selectedSlugs, slug]);
    }
  };

  const totalCustomRows = useMemo(
    () => rows.filter((r) => r.customCount > 0).length,
    [rows]
  );

  return (
    <section
      className="rounded-xl border overflow-hidden"
      style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
      aria-label="Bảng trạng thái các mục giờ kinh và thao tác hàng loạt"
    >
      {/* Table Header Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b"
        style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}
      >
        <div className="min-w-0 flex items-center gap-2.5">
          <Table2 className="w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h3
                className="text-sm font-semibold"
                style={{ color: 'var(--v-text-primary)' }}
              >
                Trạng thái từng mục ({hourLabel})
              </h3>
              <span
                className="text-xs font-mono tabular-nums"
                style={{ color: 'var(--v-text-muted)' }}
              >
                {typeof totalCount === 'number' && totalCount !== rows.length
                  ? `${rows.length}/${totalCount} ngày lễ`
                  : `${rows.length} ngày lễ`}{' '}
                · {totalCustomRows} lễ có phần riêng
              </span>
            </div>
            <div
              className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] mt-0.5"
              style={{ color: 'var(--v-text-muted)' }}
            >
              <span>
                <span style={{ color: 'var(--v-accent)' }}>●</span> Đã có dữ liệu riêng
              </span>
              <span>
                <span>○</span> Đang kế thừa tự động
              </span>
              <span>· Bấm vào bất kỳ ô nào để mở biên tập nhanh</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[36px] whitespace-nowrap"
          style={{
            borderColor: 'var(--v-border)',
            backgroundColor: 'var(--v-bg-elevated)',
            color: 'var(--v-text-primary)',
          }}
        >
          {expanded ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Thu gọn bảng</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Mở bảng trạng thái</span>
            </>
          )}
        </button>
      </div>

      {/* BULK ACTION BAR (shown whenever >= 1 celebration is checked) */}
      {selectedSlugs.length > 0 && (
        <div
          className="px-5 py-3 border-b flex flex-wrap items-center justify-between gap-3"
          style={{
            borderColor: 'var(--v-border)',
            backgroundColor: 'color-mix(in srgb, var(--v-accent) 7%, var(--v-bg-elevated))',
          }}
        >
          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className="text-xs font-semibold tabular-nums"
              style={{ color: 'var(--v-accent)' }}
            >
              Đã chọn {selectedSlugs.length} ngày lễ
            </span>
            <button
              type="button"
              onClick={() => onChangeSelectedSlugs([])}
              className="text-xs font-medium underline underline-offset-2"
              style={{ color: 'var(--v-text-muted)' }}
            >
              Bỏ chọn
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Bulk 1: Assign Common of Saints */}
            <div className="inline-flex items-center gap-1.5">
              <label htmlFor="bulk-common-select" className="sr-only">
                Chọn bộ Chung Các Thánh gán hàng loạt
              </label>
              <select
                id="bulk-common-select"
                value={bulkCommonChoice}
                onChange={(e) =>
                  setBulkCommonChoice(e.target.value as CommonOfSaintsCode | 'AUTO')
                }
                className="rounded-lg border px-2.5 py-1.5 text-xs min-h-[36px]"
                style={{
                  backgroundColor: 'var(--v-bg-elevated)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              >
                <option value="AUTO">Chung Các Thánh: Tự động</option>
                {COMMON_OF_SAINTS_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.labelVi}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onBulkAssignCommon(selectedSlugs, bulkCommonChoice)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[36px] whitespace-nowrap"
                style={{
                  borderColor: 'var(--v-accent)',
                  color: 'var(--v-accent)',
                  backgroundColor: 'var(--v-bg-elevated)',
                }}
              >
                <Check className="w-3.5 h-3.5" />
                <span>Gán Chung</span>
              </button>
            </div>

            {/* Bulk 2: Clone from template into all selected */}
            <button
              type="button"
              onClick={() => onOpenBulkCloneModal(selectedSlugs)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[36px] whitespace-nowrap"
              style={{
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
                backgroundColor: 'var(--v-bg-elevated)',
              }}
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Chép mẫu vào {selectedSlugs.length} lễ</span>
            </button>

            {/* Bulk 3: Office of Readings Te Deum batch toggle */}
            {hourType === 'OFFICE_OF_READINGS' && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onBulkSetTeDeum(selectedSlugs, 'ENABLE')}
                  className="px-2.5 py-1.5 rounded-lg border text-xs font-medium min-h-[36px] whitespace-nowrap"
                  style={{
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                    backgroundColor: 'var(--v-bg-elevated)',
                  }}
                >
                  Bật Te Deum
                </button>
                <button
                  type="button"
                  onClick={() => onBulkSetTeDeum(selectedSlugs, 'DISABLE')}
                  className="px-2.5 py-1.5 rounded-lg border text-xs font-medium min-h-[36px] whitespace-nowrap"
                  style={{
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                    backgroundColor: 'var(--v-bg-elevated)',
                  }}
                >
                  Tắt Te Deum
                </button>
              </div>
            )}

            {/* Bulk 4: Clear overrides back to inherited defaults (2-click safe confirm) */}
            {!confirmClearArmed ? (
              <button
                type="button"
                onClick={() => setConfirmClearArmed(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[36px] whitespace-nowrap"
                style={{
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                  backgroundColor: 'var(--v-bg-elevated)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Xóa phần riêng về kế thừa</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onBulkClearHourOverrides(selectedSlugs);
                    setConfirmClearArmed(false);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white min-h-[36px] whitespace-nowrap"
                  style={{ backgroundColor: '#b91c1c' }}
                >
                  <span>Xác nhận xóa ({selectedSlugs.length} lễ)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearArmed(false)}
                  className="px-2.5 py-1.5 rounded-lg border text-xs font-medium min-h-[36px]"
                  style={{
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-muted)',
                    backgroundColor: 'var(--v-bg-elevated)',
                  }}
                >
                  Hủy
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MATRIX TABLE */}
      {expanded && (
        <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
          {rows.length === 0 ? (
            <div className="p-6 text-center space-y-2.5">
              <p className="text-xs font-medium" style={{ color: 'var(--v-text-primary)' }}>
                Không có ngày lễ nào phù hợp với từ khóa và bộ lọc hiện tại.
              </p>
              {hasActiveFilters && onResetFilters && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[34px]"
                  style={{
                    borderColor: 'var(--v-accent)',
                    color: 'var(--v-accent)',
                    backgroundColor: 'var(--v-bg-secondary)',
                  }}
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Đặt lại toàn bộ bộ lọc</span>
                </button>
              )}
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead
                className="sticky top-0 z-10 border-b"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                }}
              >
                <tr>
                  <th className="py-2.5 pl-4 pr-2 w-10">
                    <input
                      ref={selectAllCheckboxRef}
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={handleToggleAllVisible}
                      aria-label="Chọn tất cả ngày lễ đang hiển thị"
                      className="h-4 w-4 rounded accent-[var(--v-accent)] cursor-pointer"
                    />
                  </th>
                  <th
                    className="py-2.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider min-w-[220px]"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    Ngày lễ
                  </th>
                  <th
                    className="py-2.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-center whitespace-nowrap"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    Tỷ lệ
                  </th>
                  {applicableSlots.map((def) => (
                    <th
                      key={def.id}
                      className="py-2.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-center whitespace-nowrap"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {getCompactSlotHeaderVi(def.id, hourType)}
                    </th>
                  ))}
                  <th
                    className="py-2.5 pl-2 pr-4 text-[11px] font-semibold uppercase tracking-wider text-right whitespace-nowrap"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    Mở sửa
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--v-border)' }}>
                {rows.map((row) => {
                  const slug = row.celebration.slug;
                  const isActive = slug === activeCelebrationSlug;
                  const isChecked = selectedSet.has(slug);
                  const dateLabel =
                    row.celebration.fixedDay && row.celebration.fixedMonth
                      ? `${String(row.celebration.fixedDay).padStart(2, '0')}/${String(
                          row.celebration.fixedMonth
                        ).padStart(2, '0')}`
                      : 'Di động';
                  const title = row.celebration.translations?.vi?.title ?? slug;
                  const rankLabel = getCelebrationRankLabelVi(row.celebration.baseRankCode);

                  return (
                    <tr
                      key={slug}
                      className="transition-colors"
                      style={{
                        backgroundColor: isActive
                          ? 'color-mix(in srgb, var(--v-accent) 8%, var(--v-bg-elevated))'
                          : isChecked
                            ? 'color-mix(in srgb, var(--v-accent) 4%, var(--v-bg-elevated))'
                            : 'transparent',
                      }}
                    >
                      <td className="py-2.5 pl-4 pr-2 align-middle">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleOne(slug)}
                          aria-label={`Chọn lễ ${title}`}
                          className="h-4 w-4 rounded accent-[var(--v-accent)] cursor-pointer"
                        />
                      </td>

                      <td className="py-2.5 px-2.5 align-middle">
                        <button
                          type="button"
                          onClick={() => onSelectCelebrationToEdit(slug)}
                          className="text-left group block max-w-[300px]"
                        >
                          <div className="flex items-baseline gap-1.5">
                            <span
                              className="text-[11px] font-mono tabular-nums shrink-0"
                              style={{ color: 'var(--v-text-muted)' }}
                            >
                              {dateLabel}
                            </span>
                            <span
                              className="text-xs font-semibold truncate group-hover:underline"
                              style={{
                                color: isActive ? 'var(--v-accent)' : 'var(--v-text-primary)',
                              }}
                            >
                              {title}
                            </span>
                          </div>
                          <div
                            className="text-[11px] truncate mt-0.5"
                            style={{ color: 'var(--v-text-muted)' }}
                          >
                            <span>{rankLabel}</span>
                            {row.effectiveCommon && (
                              <span> · {COMMON_OF_SAINTS_LABEL_MAP[row.effectiveCommon]}</span>
                            )}
                          </div>
                        </button>
                      </td>

                      <td className="py-2.5 px-2 text-center align-middle">
                        <span
                          className="text-xs font-mono tabular-nums font-semibold"
                          style={{
                            color:
                              row.customCount > 0 ? 'var(--v-accent)' : 'var(--v-text-muted)',
                          }}
                        >
                          {row.customCount}/{row.totalSlots}
                        </span>
                      </td>

                      {applicableSlots.map((def) => {
                        const cell = row.cells[def.id];
                        const isCustom = cell?.status === 'CUSTOM';
                        return (
                          <td key={def.id} className="py-2 px-1.5 text-center align-middle">
                            <button
                              type="button"
                              onClick={() => onSelectCelebrationToEdit(slug, def.id)}
                              title={`${title} · ${getCompactSlotHeaderVi(def.id, hourType)}: ${cell?.tooltipVi ?? ''}`}
                              className="w-full px-1.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors min-h-[30px]"
                              style={{
                                backgroundColor: isCustom
                                  ? 'color-mix(in srgb, var(--v-accent) 12%, transparent)'
                                  : 'transparent',
                                color: isCustom ? 'var(--v-accent)' : 'var(--v-text-muted)',
                              }}
                            >
                              {isCustom ? `● ${cell.shortLabelVi}` : '○ Kế thừa'}
                            </button>
                          </td>
                        );
                      })}

                      <td className="py-2.5 pl-2 pr-4 text-right align-middle">
                        <button
                          type="button"
                          onClick={() => onSelectCelebrationToEdit(slug)}
                          aria-label={`Biên tập lễ ${title}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap min-h-[30px]"
                          style={{
                            borderColor: isActive ? 'var(--v-accent)' : 'var(--v-border)',
                            color: isActive ? 'var(--v-accent)' : 'var(--v-text-primary)',
                            backgroundColor: 'var(--v-bg-secondary)',
                          }}
                        >
                          <PenLine className="w-3 h-3" />
                          <span>{isActive ? 'Đang mở' : 'Sửa'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
}
