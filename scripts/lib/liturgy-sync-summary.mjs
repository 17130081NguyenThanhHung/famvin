import fs from 'node:fs';
import path from 'node:path';

export const SAIGON_TIMEZONE = 'Asia/Saigon';

export const SECTION_LABELS = {
  mass: 'Thánh Lễ',
  office_of_readings: 'Kinh Sách',
  lauds: 'Kinh Sáng',
  morning_prayer: 'Kinh Sáng',
  terce: 'Giờ Ba',
  midday_terce: 'Giờ Ba',
  sext: 'Giờ Sáu',
  midday_sext: 'Giờ Sáu',
  none: 'Giờ Chín',
  midday_none: 'Giờ Chín',
  vespers: 'Kinh Chiều',
  evening_prayer: 'Kinh Chiều',
  compline: 'Kinh Tối',
  night_prayer: 'Kinh Tối',
};

const ACTION_LABELS = {
  added: 'Thêm mới',
  add: 'Thêm mới',
  'Thêm mới': 'Thêm mới',
  updated: 'Cập nhật',
  update: 'Cập nhật',
  'Cập nhật': 'Cập nhật',
  error: 'Bỏ qua do lỗi nguồn',
  skipped: 'Bỏ qua do lỗi nguồn',
  'Bỏ qua do lỗi nguồn': 'Bỏ qua do lỗi nguồn',
};

/**
 * Formats a Date in Asia/Saigon timezone.
 * Returns { dateISO: 'YYYY-MM-DD', displayTime: 'HH:mm DD/MM/YYYY (Asia/Saigon)', iso: string }.
 */
export function formatSaigonDateTime(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;

  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: SAIGON_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const partsMap = {};
  for (const part of formatter.formatToParts(safeDate)) {
    if (part.type !== 'literal') {
      partsMap[part.type] = part.value;
    }
  }

  const year = partsMap.year || '1970';
  const month = partsMap.month || '01';
  const day = partsMap.day || '01';
  const hour = partsMap.hour === '24' ? '00' : partsMap.hour || '00';
  const minute = partsMap.minute || '00';

  return {
    dateISO: `${year}-${month}-${day}`,
    displayTime: `${hour}:${minute} ${day}/${month}/${year} (Asia/Saigon)`,
    iso: safeDate.toISOString(),
  };
}

function hasContent(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'number' || typeof value === 'boolean') return true;
  if (Array.isArray(value)) return value.some((item) => hasContent(item));
  if (typeof value === 'object') {
    return Object.values(value).some((v) => hasContent(v));
  }
  return false;
}

function stableStringify(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

function extractTextForNormCheck(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(extractTextForNormCheck).join('\n');
  if (value && typeof value === 'object') {
    return Object.values(value).map(extractTextForNormCheck).join('\n');
  }
  return '';
}

function normalizeForComparison(text) {
  return String(text || '')
    .replace(/(?:^|\n)\s*Đáp\s*:\s*/gi, ' ')
    .replace(/(?:^|\n)\s*[X✕ĐD]\s*[.:–—-]?\s+/gi, ' ')
    .replace(/[\s.,;:!?–—\-()'"“”‘’]+/g, '')
    .toLowerCase();
}

function isFormattingOnlyChange(beforeVal, afterVal) {
  const beforeText = extractTextForNormCheck(beforeVal);
  const afterText = extractTextForNormCheck(afterVal);
  if (!beforeText.trim() || !afterText.trim()) return false;
  return normalizeForComparison(beforeText) === normalizeForComparison(afterText);
}

function pickField(entry, candidates) {
  if (!entry || typeof entry !== 'object') return undefined;
  for (const getter of candidates) {
    const val = typeof getter === 'function' ? getter(entry) : entry[getter];
    if (val !== undefined) return val;
  }
  return undefined;
}

const MASS_FIELDS = [
  {
    key: 'firstReading',
    label: 'Bài đọc I',
    getters: ['firstReading', (e) => e.parts?.FIRST_READING],
  },
  {
    key: 'responsorialPsalm',
    label: 'Đáp ca',
    getters: ['responsorialPsalm', (e) => e.parts?.RESPONSORIAL_PSALM],
  },
  {
    key: 'secondReading',
    label: 'Bài đọc II',
    getters: ['secondReading', (e) => e.parts?.SECOND_READING],
  },
  {
    key: 'gospelAcclamation',
    label: 'Tung hô Tin Mừng',
    getters: ['gospelAcclamation', (e) => e.parts?.GOSPEL_ACCLAMATION],
  },
  {
    key: 'gospel',
    label: 'Tin Mừng',
    getters: ['gospel', (e) => e.parts?.GOSPEL],
  },
];

const HOUR_FIELDS = [
  {
    key: 'hymn',
    label: 'Thánh thi',
    getters: ['hymn', (e) => e.parts?.HYMN],
  },
  {
    key: 'psalmody',
    label: 'Ca vịnh',
    getters: ['psalmody', 'psalms', (e) => e.parts?.PSALMODY],
  },
  {
    key: 'psalmPrayer',
    label: 'Psalm-prayer',
    getters: ['psalmPrayer', 'psalm_prayer', 'psalmPrayers', (e) => e.parts?.PSALM_PRAYER],
  },
  {
    key: 'readings',
    label: 'Bài đọc',
    getters: [
      'readings',
      'reading',
      'shortReading',
      'scriptureReading',
      'firstReading',
      (e) => e.parts?.READING,
      (e) => e.parts?.READINGS,
    ],
  },
  {
    key: 'responsory',
    label: 'Xướng đáp',
    getters: ['responsory', 'shortResponsory', (e) => e.parts?.RESPONSORY],
  },
  {
    key: 'canticle',
    label: 'Thánh ca',
    getters: ['canticle', 'gospelCanticle', (e) => e.parts?.CANTICLE],
  },
  {
    key: 'intercessions',
    label: 'Lời cầu',
    getters: ['intercessions', (e) => e.parts?.INTERCESSIONS],
  },
  {
    key: 'concludingPrayer',
    label: 'Lời nguyện',
    getters: ['concludingPrayer', 'prayer', 'closingPrayer', (e) => e.parts?.CONCLUDING_PRAYER],
  },
];

function capitalizeFirst(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Summarizes the diff between beforeEntry and afterEntry in concise Vietnamese.
 * @param {object|null|undefined} beforeEntry
 * @param {object|null|undefined} afterEntry
 * @param {'mass'|'hour'} kind
 */
export function summarizeEntryDiff(beforeEntry, afterEntry, kind = 'mass') {
  const fields = kind === 'hour' ? HOUR_FIELDS : MASS_FIELDS;

  if (!afterEntry) {
    return 'Gỡ bỏ mục dữ liệu';
  }

  if (!beforeEntry) {
    const populated = [];
    for (const field of fields) {
      const val = pickField(afterEntry, field.getters);
      if (hasContent(val)) {
        populated.push(field.label);
      }
    }
    if (populated.length > 0) {
      return `Bổ sung ${populated.join(', ')}`;
    }
    if (hasContent(afterEntry.title)) {
      return 'Bổ sung tiêu đề và siêu dữ liệu ngày lễ';
    }
    return 'Bổ sung mục dữ liệu mới';
  }

  const phrases = [];

  if (
    hasContent(beforeEntry.title) !== hasContent(afterEntry.title) ||
    stableStringify(beforeEntry.title ?? null) !== stableStringify(afterEntry.title ?? null)
  ) {
    phrases.push(!hasContent(beforeEntry.title) ? 'bổ sung tiêu đề' : 'cập nhật tiêu đề');
  }

  for (const field of fields) {
    const beforeVal = pickField(beforeEntry, field.getters);
    const afterVal = pickField(afterEntry, field.getters);
    const hadBefore = hasContent(beforeVal);
    const hasAfter = hasContent(afterVal);

    if (!hadBefore && !hasAfter) continue;
    if (!hadBefore && hasAfter) {
      phrases.push(`bổ sung ${field.label}`);
      continue;
    }
    if (hadBefore && !hasAfter) {
      phrases.push(`gỡ ${field.label}`);
      continue;
    }
    if (stableStringify(beforeVal) !== stableStringify(afterVal)) {
      if (field.key === 'responsory' && isFormattingOnlyChange(beforeVal, afterVal)) {
        phrases.push(`chuẩn hóa ${field.label}`);
      } else {
        phrases.push(`cập nhật ${field.label}`);
      }
    }
  }

  if (phrases.length === 0) {
    return 'Cập nhật siêu dữ liệu ngày lễ';
  }

  return capitalizeFirst(phrases.join(', '));
}

/**
 * Builds the exact Vietnamese GitHub Issue title for the automated sync report.
 * @param {{ status?: string, changedCount?: number, dateISO?: string }} [options]
 */
export function buildIssueTitle({ status, changedCount = 0, dateISO } = {}) {
  const effectiveDateISO = dateISO || formatSaigonDateTime().dateISO;
  if (status === 'error') {
    return `[Phụng Vụ Vinh Sơn] Lỗi đồng bộ - ${effectiveDateISO}`;
  }
  const numericChanged = Number.isFinite(Number(changedCount)) ? Number(changedCount) : 0;
  if (numericChanged > 0) {
    return `[Phụng Vụ Vinh Sơn] Đã cập nhật ${numericChanged} mục (Thánh Lễ & Giờ Kinh) - ${effectiveDateISO}`;
  }
  return `[Phụng Vụ Vinh Sơn] Kiểm tra xong (không đổi) - ${effectiveDateISO}`;
}

export function formatSectionLabel(section) {
  if (!section) return 'Thánh Lễ';
  const normalized = String(section).trim();
  const lower = normalized.toLowerCase();
  return SECTION_LABELS[lower] || normalized;
}

function formatActionLabel(action) {
  if (!action) return 'Cập nhật';
  const key = String(action).trim();
  return ACTION_LABELS[key] || ACTION_LABELS[key.toLowerCase()] || key;
}

function formatLangBadge(lang) {
  const raw = String(lang || 'VI').trim();
  if (!raw) return '`VI`';
  return raw
    .split('/')
    .map((code) => `\`${code.trim().toUpperCase()}\``)
    .join('/');
}

/**
 * Builds clean, mobile-Gmail-friendly Markdown (compact bullet lists, no wide multi-column tables)
 * for `docs/liturgy-sync-summary.md`.
 * @param {{ syncMeta?: any, auditMeta?: any, changedFiles?: string[] }} [options]
 */
export function buildSyncSummaryMarkdown({ syncMeta, auditMeta, changedFiles } = {}) {
  const ranAtSource = syncMeta?.ranAt || auditMeta?.ranAt || new Date();
  const formattedTime =
    syncMeta?.displayTime || formatSaigonDateTime(ranAtSource).displayTime;

  const filesList = Array.isArray(changedFiles)
    ? changedFiles
    : Array.isArray(syncMeta?.changedFiles)
      ? syncMeta.changedFiles
      : [];

  const added = Number(syncMeta?.addedCount ?? 0);
  const updated = Number(syncMeta?.updatedCount ?? 0);
  const unchanged = Number(syncMeta?.unchangedCount ?? 0);
  const errors = Number(syncMeta?.errorCount ?? 0);
  const changedCount = added + updated;

  const isError =
    syncMeta?.status === 'error' ||
    (auditMeta && Number(auditMeta.mismatchCount ?? 0) > 0 && syncMeta?.status === 'error');

  let statusLabel = 'Thành công (Không đổi)';
  if (isError) {
    statusLabel = 'Có lỗi';
  } else if (changedCount > 0 || filesList.length > 0) {
    statusLabel = 'Thành công (Có cập nhật)';
  }

  const lines = [
    '# Báo cáo Đồng bộ & Kiểm tra Phụng Vụ Vinh Sơn',
    '',
    '## 1. Tổng quan',
    '',
    `- **Thời gian chạy:** ${formattedTime}`,
    `- **Trạng thái:** ${statusLabel}`,
    `- **Số file JSON thay đổi:** ${filesList.length}`,
    `- **Thống kê mục:** Thêm mới ${added} · Cập nhật ${updated} · Giữ nguyên ${unchanged} · Lỗi / Bỏ qua ${errors}`,
    '',
    '## 2. Chi tiết thay đổi theo ngày & giờ kinh',
    '',
  ];

  const changes = Array.isArray(syncMeta?.changes) ? syncMeta.changes : [];
  if (changes.length === 0) {
    lines.push('_Không có mục nào thay đổi trong lần chạy này._');
  } else {
    for (const item of changes) {
      const dateStr = item.dateISO || '—';
      const langStr = String(item.lang || 'VI').trim().toUpperCase();
      const sectionStr = formatSectionLabel(item.sectionLabel || item.section);
      const actionStr = formatActionLabel(item.action);
      const detailStr = item.detail || 'Cập nhật dữ liệu phụng vụ';
      lines.push(
        `- **${dateStr}** · \`${langStr}\` · **${sectionStr}** · \`${actionStr}\` — ${detailStr}`
      );
    }
  }

  lines.push('', '## 3. Kết quả kiểm tra chéo (Audit)', '');

  if (auditMeta && Array.isArray(auditMeta.entries)) {
    const total = Number(auditMeta.total ?? auditMeta.entries.length);
    const okCount = Number(
      auditMeta.okCount ?? auditMeta.entries.filter((e) => e.status === 'OK').length
    );
    const mismatchCount = Number(
      auditMeta.mismatchCount ?? auditMeta.entries.filter((e) => e.status !== 'OK').length
    );

    lines.push(
      `Tổng số ngày kiểm tra: **${total}** · OK: **${okCount}** · Lệch (MISMATCH): **${mismatchCount}**`,
      ''
    );

    if (auditMeta.entries.length === 0) {
      lines.push('_Không có ngày nào trong danh sách kiểm tra._');
    } else {
      for (const entry of auditMeta.entries) {
        const langBadge = formatLangBadge(entry.lang || 'VI/EN');
        if (entry.status === 'OK') {
          const noteText = entry.note || entry.appComputed || 'Đã đối chiếu';
          lines.push(`- ✅ **${entry.dateISO}** (${langBadge}) — \`OK\` (${noteText})`);
        } else {
          const appComputed = entry.appComputed || 'Không xác định';
          const sourceDisplayed = entry.sourceDisplayed || 'Không xác định';
          lines.push(
            `- ⚠️ **${entry.dateISO}** (${langBadge}) — \`MISMATCH\` | **App tính:** ${appComputed} vs **Nguồn hiển thị:** ${sourceDisplayed}`
          );
        }
      }
    }
  } else {
    lines.push('_Chưa có kết quả kiểm tra chéo (Audit) trong lần chạy này._');
  }

  lines.push('', '## 4. File dữ liệu đã cập nhật', '');

  if (filesList.length === 0) {
    lines.push('_Không có file dữ liệu nào thay đổi._');
  } else {
    for (const filePath of filesList) {
      lines.push(`- \`${filePath}\``);
    }
  }

  lines.push('');
  return lines.join('\n');
}

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Persists `.tmp/liturgy-sync-meta.json` and/or `.tmp/liturgy-audit-meta.json`,
 * merges both, and writes `docs/liturgy-sync-summary.md`.
 * @param {{ rootDir?: string, syncMeta?: any, auditMeta?: any }} [options]
 */
export function writeSyncSummaryFiles({ rootDir = process.cwd(), syncMeta, auditMeta } = {}) {
  const tmpDir = path.join(rootDir, '.tmp');
  const docsDir = path.join(rootDir, 'docs');
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.mkdirSync(docsDir, { recursive: true });

  const syncMetaPath = path.join(tmpDir, 'liturgy-sync-meta.json');
  const auditMetaPath = path.join(tmpDir, 'liturgy-audit-meta.json');
  const summaryMdPath = path.join(docsDir, 'liturgy-sync-summary.md');

  let mergedSyncMeta = syncMeta ?? null;
  if (syncMeta !== undefined && syncMeta !== null) {
    fs.writeFileSync(syncMetaPath, `${JSON.stringify(syncMeta, null, 2)}\n`, 'utf8');
  } else {
    mergedSyncMeta = readJsonIfExists(syncMetaPath);
  }

  let mergedAuditMeta = auditMeta ?? null;
  if (auditMeta !== undefined && auditMeta !== null) {
    fs.writeFileSync(auditMetaPath, `${JSON.stringify(auditMeta, null, 2)}\n`, 'utf8');
  } else {
    mergedAuditMeta = readJsonIfExists(auditMetaPath);
  }

  const changedFiles = Array.isArray(mergedSyncMeta?.changedFiles)
    ? mergedSyncMeta.changedFiles
    : [];

  const markdown = buildSyncSummaryMarkdown({
    syncMeta: mergedSyncMeta,
    auditMeta: mergedAuditMeta,
    changedFiles,
  });

  fs.writeFileSync(summaryMdPath, markdown, 'utf8');

  return {
    syncMeta: mergedSyncMeta,
    auditMeta: mergedAuditMeta,
    markdown,
    syncMetaPath,
    auditMetaPath,
    summaryMdPath,
  };
}
