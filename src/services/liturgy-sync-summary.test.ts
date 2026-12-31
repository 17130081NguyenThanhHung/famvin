import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildIssueTitle,
  buildSyncSummaryMarkdown,
  formatSaigonDateTime,
  summarizeEntryDiff,
  writeSyncSummaryFiles,
} from '../../scripts/lib/liturgy-sync-summary.mjs';
import { parseCliArgs } from '../../scripts/sync-liturgy-all.mjs';

test('formatSaigonDateTime formats UTC instant accurately into Asia/Saigon (UTC+7)', () => {
  // 2026-12-30T18:15:00.000Z === 2026-12-31 01:15 in Asia/Saigon (UTC+7)
  const utcDate = new Date('2026-12-30T18:15:00.000Z');
  const formatted = formatSaigonDateTime(utcDate);

  assert.equal(formatted.dateISO, '2026-12-31');
  assert.equal(formatted.displayTime, '01:15 31/12/2026 (Asia/Saigon)');
  assert.equal(formatted.iso, '2026-12-30T18:15:00.000Z');
});

test('buildIssueTitle handles updated, unchanged, and error statuses', () => {
  assert.equal(
    buildIssueTitle({ status: 'updated', changedCount: 5, dateISO: '2026-12-30' }),
    '[Phụng Vụ Vinh Sơn] Đã cập nhật 5 mục (Thánh Lễ & Giờ Kinh) - 2026-12-30'
  );

  assert.equal(
    buildIssueTitle({ status: 'unchanged', changedCount: 0, dateISO: '2026-12-30' }),
    '[Phụng Vụ Vinh Sơn] Kiểm tra xong (không đổi) - 2026-12-30'
  );

  assert.equal(
    buildIssueTitle({ status: 'error', changedCount: 0, dateISO: '2026-12-30' }),
    '[Phụng Vụ Vinh Sơn] Lỗi đồng bộ - 2026-12-30'
  );

  // Error status takes precedence even if changedCount > 0
  assert.equal(
    buildIssueTitle({ status: 'error', changedCount: 3, dateISO: '2026-12-30' }),
    '[Phụng Vụ Vinh Sơn] Lỗi đồng bộ - 2026-12-30'
  );
});

test('summarizeEntryDiff produces concise Vietnamese summaries for new & updated Mass and Hour entries', () => {
  // 1. New Mass entry (nested parts shape)
  const newMassSummary = summarizeEntryDiff(
    null,
    {
      title: 'Ngày thứ sáu trong Tuần Bát Nhật Giáng Sinh',
      parts: {
        FIRST_READING: { paragraphs: ['1 Ga 2,12-17'] },
        RESPONSORIAL_PSALM: { paragraphs: ['Tv 95'] },
        GOSPEL_ACCLAMATION: { paragraphs: ['Halleluia'] },
        GOSPEL: { paragraphs: ['Lc 2,36-40'] },
      },
    },
    'mass'
  );
  assert.equal(
    newMassSummary,
    'Bổ sung Bài đọc I, Đáp ca, Tung hô Tin Mừng, Tin Mừng'
  );

  // 2. Updated Mass entry (Bài đọc I changed + Bài đọc II added)
  const updatedMassSummary = summarizeEntryDiff(
    {
      title: 'Lễ Thánh Gia',
      firstReading: 'Hc 3,2-6 (bản cũ)',
      gospel: 'Lc 2,41-52',
    },
    {
      title: 'Lễ Thánh Gia',
      firstReading: 'Hc 3,2-6.12-14 (bản mới)',
      secondReading: 'Cl 3,12-21',
      gospel: 'Lc 2,41-52',
    },
    'mass'
  );
  assert.match(updatedMassSummary, /Cập nhật Bài đọc I/);
  assert.match(updatedMassSummary, /bổ sung Bài đọc II/);

  // 3. New Hour entry (all core canonical sections)
  const newHourSummary = summarizeEntryDiff(
    null,
    {
      hymn: 'Chúa là ánh sáng',
      psalmody: ['Tv 62'],
      psalmPrayer: 'Lạy Chúa, xin khơi sáng tâm hồn chúng con.',
      readings: ['Is 52,7'],
      responsory: 'X. Chúa thương xót ta. Đ. Đến muôn đời.',
      intercessions: ['Xin Chúa đoái thương Hội Thánh.'],
      concludingPrayer: 'Lạy Chúa toàn năng hằng hữu...',
    },
    'hour'
  );
  assert.equal(
    newHourSummary,
    'Bổ sung Thánh thi, Ca vịnh, Psalm-prayer, Bài đọc, Xướng đáp, Lời cầu, Lời nguyện'
  );

  // 4. Updated Hour entry: Psalm-prayer added + Xướng đáp normalized
  const updatedHourSummary = summarizeEntryDiff(
    {
      title: 'Kinh Sáng',
      hymn: 'Ánh dương rạng chiếu',
      responsory: 'X: Lạy Chúa xin mở miệng con.\nĐáp: Để con cất tiếng ngợi khen Ngài.',
    },
    {
      title: 'Kinh Sáng',
      hymn: 'Ánh dương rạng chiếu',
      psalmPrayer: 'Lạy Chúa là nguồn ánh sáng thật...',
      responsory: 'X. Lạy Chúa xin mở miệng con.\nĐ. Để con cất tiếng ngợi khen Ngài.',
    },
    'hour'
  );
  assert.match(updatedHourSummary, /Bổ sung Psalm-prayer/);
  assert.match(updatedHourSummary, /chuẩn hóa Xướng đáp/);

  // 5. Metadata-only update fallback
  const metadataOnly = summarizeEntryDiff(
    { title: 'Ngày 30/12', firstReading: '1 Ga 2,12-17', lastSyncedAt: '2026-12-29T00:00:00Z' },
    { title: 'Ngày 30/12', firstReading: '1 Ga 2,12-17', lastSyncedAt: '2026-12-30T00:00:00Z' },
    'mass'
  );
  assert.equal(metadataOnly, 'Cập nhật siêu dữ liệu ngày lễ');
});

test('buildSyncSummaryMarkdown renders all 4 mobile-friendly sections including Audit OK & MISMATCH', () => {
  const md = buildSyncSummaryMarkdown({
    syncMeta: {
      ranAt: '2026-12-30T01:00:00.000Z',
      displayTime: '08:00 30/12/2026 (Asia/Saigon)',
      status: 'updated',
      addedCount: 1,
      updatedCount: 1,
      unchangedCount: 12,
      errorCount: 1,
      changes: [
        {
          dateISO: '2026-12-30',
          lang: 'VI',
          sectionLabel: 'Thánh Lễ',
          action: 'Cập nhật',
          detail: 'Cập nhật Bài đọc I, bổ sung Bài đọc II',
        },
        {
          dateISO: '2026-12-31',
          lang: 'EN',
          sectionLabel: 'Kinh Sáng',
          action: 'Thêm mới',
          detail: 'Bổ sung Thánh thi, Ca vịnh, Psalm-prayer',
        },
        {
          dateISO: '2027-01-01',
          lang: 'FR',
          sectionLabel: 'Kinh Chiều',
          action: 'Bỏ qua do lỗi nguồn',
          detail: 'HTTP 503 từ nguồn ngoài',
        },
      ],
    },
    auditMeta: {
      ranAt: '2026-12-30T01:01:00.000Z',
      total: 2,
      okCount: 1,
      mismatchCount: 1,
      entries: [
        {
          dateISO: '2026-12-30',
          lang: 'VI/EN',
          status: 'OK',
          note: 'Ngày thứ sáu trong Tuần Bát Nhật Giáng Sinh · B/I/W1',
        },
        {
          dateISO: '2027-01-01',
          lang: 'VI/EN',
          status: 'MISMATCH',
          appComputed: 'Mẹ Thiên Chúa [solemnity-mary-mother-of-god · B/I/W1]',
          sourceDisplayed: 'solemnity-mary-mother-of-god · A/I/W1',
        },
      ],
    },
    changedFiles: ['public/data/mass-readings/vi.json', 'public/data/liturgy-hours/en.json'],
  });

  // Top heading + 4 required sections
  assert.match(md, /^# Báo cáo Đồng bộ & Kiểm tra Phụng Vụ Vinh Sơn/m);
  assert.match(md, /## 1\. Tổng quan/);
  assert.match(md, /\*\*Thời gian chạy:\*\* 08:00 30\/12\/2026 \(Asia\/Saigon\)/);
  assert.match(md, /\*\*Trạng thái:\*\* Thành công \(Có cập nhật\)/);
  assert.match(md, /\*\*Số file JSON thay đổi:\*\* 2/);
  assert.match(
    md,
    /\*\*Thống kê mục:\*\* Thêm mới 1 · Cập nhật 1 · Giữ nguyên 12 · Lỗi \/ Bỏ qua 1/
  );

  // Section 2
  assert.match(md, /## 2\. Chi tiết thay đổi theo ngày & giờ kinh/);
  assert.match(
    md,
    /- \*\*2026-12-30\*\* · `VI` · \*\*Thánh Lễ\*\* · `Cập nhật` — Cập nhật Bài đọc I, bổ sung Bài đọc II/
  );
  assert.match(
    md,
    /- \*\*2026-12-31\*\* · `EN` · \*\*Kinh Sáng\*\* · `Thêm mới` — Bổ sung Thánh thi, Ca vịnh, Psalm-prayer/
  );
  assert.match(
    md,
    /- \*\*2027-01-01\*\* · `FR` · \*\*Kinh Chiều\*\* · `Bỏ qua do lỗi nguồn` — HTTP 503 từ nguồn ngoài/
  );

  // Section 3 (Audit OK + MISMATCH with App tính vs Nguồn hiển thị)
  assert.match(md, /## 3\. Kết quả kiểm tra chéo \(Audit\)/);
  assert.match(md, /Tổng số ngày kiểm tra: \*\*2\*\* · OK: \*\*1\*\* · Lệch \(MISMATCH\): \*\*1\*\*/);
  assert.match(
    md,
    /- ✅ \*\*2026-12-30\*\* \(`VI`\/`EN`\) — `OK` \(Ngày thứ sáu trong Tuần Bát Nhật Giáng Sinh · B\/I\/W1\)/
  );
  assert.match(
    md,
    /- ⚠️ \*\*2027-01-01\*\* \(`VI`\/`EN`\) — `MISMATCH` \| \*\*App tính:\*\* Mẹ Thiên Chúa \[solemnity-mary-mother-of-god · B\/I\/W1\] vs \*\*Nguồn hiển thị:\*\* solemnity-mary-mother-of-god · A\/I\/W1/
  );

  // Section 4
  assert.match(md, /## 4\. File dữ liệu đã cập nhật/);
  assert.match(md, /- `public\/data\/mass-readings\/vi\.json`/);
  assert.match(md, /- `public\/data\/liturgy-hours\/en\.json`/);

  // Must remain mobile-Gmail-friendly (no Markdown pipe tables)
  assert.equal(/\| --- \|/.test(md), false);
});

test('writeSyncSummaryFiles persists .tmp metadata and merges sync + audit into docs/liturgy-sync-summary.md', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'liturgy-sync-summary-'));
  try {
    // Step 1: Sync script writes syncMeta first
    writeSyncSummaryFiles({
      rootDir: tempRoot,
      syncMeta: {
        ranAt: '2026-12-30T01:00:00.000Z',
        dateISO: '2026-12-30',
        displayTime: '08:00 30/12/2026 (Asia/Saigon)',
        status: 'updated',
        addedCount: 1,
        updatedCount: 0,
        unchangedCount: 5,
        errorCount: 0,
        changedFiles: ['public/data/mass-readings/vi.json'],
        changes: [
          {
            dateISO: '2026-12-30',
            lang: 'VI',
            sectionLabel: 'Thánh Lễ',
            action: 'Thêm mới',
            detail: 'Bổ sung Bài đọc I, Đáp ca, Tin Mừng',
          },
        ],
      },
    });

    assert.equal(fs.existsSync(path.join(tempRoot, '.tmp/liturgy-sync-meta.json')), true);
    assert.equal(fs.existsSync(path.join(tempRoot, 'docs/liturgy-sync-summary.md')), true);

    // Step 2: Audit script writes auditMeta later — must automatically preserve & merge syncMeta
    const res = writeSyncSummaryFiles({
      rootDir: tempRoot,
      auditMeta: {
        ranAt: '2026-12-30T01:02:00.000Z',
        total: 1,
        okCount: 1,
        mismatchCount: 0,
        entries: [
          {
            dateISO: '2026-12-30',
            lang: 'VI/EN',
            status: 'OK',
            note: 'Tuần Bát Nhật Giáng Sinh · B/I/W1',
          },
        ],
      },
    });

    assert.equal(fs.existsSync(path.join(tempRoot, '.tmp/liturgy-audit-meta.json')), true);
    const mdOnDisk = fs.readFileSync(path.join(tempRoot, 'docs/liturgy-sync-summary.md'), 'utf8');
    assert.equal(mdOnDisk, res.markdown);
    assert.match(mdOnDisk, /Bổ sung Bài đọc I, Đáp ca, Tin Mừng/);
    assert.match(mdOnDisk, /Tổng số ngày kiểm tra: \*\*1\*\* · OK: \*\*1\*\* · Lệch \(MISMATCH\): \*\*0\*\*/);
    assert.match(mdOnDisk, /public\/data\/mass-readings\/vi\.json/);
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('parseCliArgs supports --days=<N> window around Asia/Saigon today while preserving existing flags', () => {
  const refInstant = new Date('2026-12-30T02:00:00.000Z'); // 09:00 2026-12-30 Asia/Saigon
  const parsed = parseCliArgs(['--days=14', '--only=mass', '--lang=vi', '--dry-run'], refInstant);

  assert.equal(parsed.only, 'mass');
  assert.equal(parsed.lang, 'vi');
  assert.equal(parsed.dryRun, true);
  assert.equal(parsed.days, 14);
  assert.equal(parsed.from, '2026-12-24');
  assert.equal(parsed.to, '2027-01-06');
});

test('docs/workflows/sync-liturgy-all.yml contains required automated GitHub Actions structure', () => {
  const workflowPath = path.resolve(process.cwd(), 'docs/workflows/sync-liturgy-all.yml');
  assert.equal(fs.existsSync(workflowPath), true, 'docs/workflows/sync-liturgy-all.yml must exist');

  // Guardrail: never create .github/workflows/sync-liturgy-all.yml
  const forbiddenWorkflowPath = path.resolve(process.cwd(), '.github/workflows/sync-liturgy-all.yml');
  assert.equal(fs.existsSync(forbiddenWorkflowPath), false, '.github/workflows must not be created');

  const yml = fs.readFileSync(workflowPath, 'utf8');

  assert.match(yml, /^name:\s*Auto Sync Liturgy Data & Calendar Audit/m);
  assert.match(yml, /cron:\s*['"]0 1 \* \* \*['"]/);
  assert.match(yml, /workflow_dispatch:/);
  assert.match(yml, /permissions:\s*\n\s+contents:\s*write\s*\n\s+issues:\s*write/);
  assert.match(yml, /concurrency:\s*\n\s+group:\s*sync-liturgy-all\s*\n\s+cancel-in-progress:\s*false/);
  assert.match(yml, /uses:\s*actions\/checkout@v4/);
  assert.match(yml, /uses:\s*actions\/setup-node@v4/);
  assert.match(yml, /node-version:\s*['"]20['"]/);
  assert.match(yml, /id:\s*sync/);
  assert.match(yml, /node scripts\/sync-liturgy-all\.mjs/);
  assert.match(yml, /id:\s*audit/);
  assert.match(yml, /npx tsx scripts\/audit-liturgy-calendar\.mjs/);
  assert.match(yml, /id:\s*commit_push/);
  assert.match(yml, /has_commit/);
  assert.match(yml, /commit_sha/);
  assert.match(yml, /has_json_changes/);
  assert.match(yml, /if:\s*always\(\)/);
  assert.match(yml, /uses:\s*actions\/github-script@v7/);
  assert.match(yml, /liturgy-sync/);
  assert.match(yml, /\.tmp\/liturgy-sync-meta\.json/);
  assert.match(yml, /docs\/liturgy-sync-summary\.md/);
  assert.match(yml, /state:\s*['"]closed['"]/);
  assert.match(yml, /state_reason:\s*['"]completed['"]/);
  assert.match(yml, /!failed && syncMeta\?\.status !== ['"]error['"]/);

  // Ensure no manual approval / confirmation gates exist in the workflow
  assert.equal(/environment:\s*approval|manual-approval|confirm/i.test(yml), false);
});
