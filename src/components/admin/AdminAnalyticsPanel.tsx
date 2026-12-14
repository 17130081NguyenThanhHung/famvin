import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  CloudUpload,
  FileEdit,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  buildRecentDateKeys,
  mergeDailyAnalyticsSeries,
  summarizeAnalyticsSeries,
  type AnalyticsChartPoint,
  type AnalyticsRangeDays,
  type DailyAnalyticsRecord,
} from '../../services/admin-analytics';
import type { AdminTabId } from '../../services/admin-auth';

interface AdminAnalyticsPanelProps {
  lang: string;
  cmsVersion: number;
  unsavedChangesCount: number;
  cloudSyncStatus: 'idle' | 'syncing' | 'saved' | 'error';
  localAnalyticsMap: Record<string, DailyAnalyticsRecord>;
  cloudAnalyticsRecords: DailyAnalyticsRecord[];
  analyticsLoading: boolean;
  analyticsLastSyncedAt: string | null;
  onRefreshAnalytics: (options?: { force?: boolean }) => Promise<void>;
  onPublishCloud: () => Promise<void>;
  onNavigateTab?: (tab: AdminTabId) => void;
}

interface CustomTooltipPayloadItem {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
  payload?: AnalyticsChartPoint;
}

interface CustomAnalyticsTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
  lang: string;
}

function CustomAnalyticsTooltip({
  active,
  payload,
  lang,
}: CustomAnalyticsTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  const isVi = lang === 'vi';

  return (
    <div
      className="rounded-xl border px-3.5 py-2.5 text-xs shadow-sm space-y-1.5"
      style={{
        backgroundColor: 'var(--v-bg-elevated)',
        borderColor: 'var(--v-border)',
        color: 'var(--v-text-primary)',
      }}
    >
      <div
        className="font-semibold pb-1 border-b tabular-nums"
        style={{ borderColor: 'var(--v-border)' }}
      >
        {point?.dateKey ?? ''}
      </div>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div
            key={String(entry.dataKey)}
            className="flex items-center justify-between gap-5"
          >
            <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--v-text-muted)' }}>
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: entry.color ?? 'var(--v-accent)' }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-semibold tabular-nums">
              {Number(entry.value ?? 0).toLocaleString()}
            </span>
          </div>
        ))}
        {point && (
          <div
            className="flex items-center justify-between gap-5 pt-1 border-t text-[11px]"
            style={{
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-muted)',
            }}
          >
            <span>{isVi ? 'Phiên đọc kinh' : 'Reader sessions'}</span>
            <span className="font-medium tabular-nums">
              {point.readerSessions.toLocaleString()}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

const RANGE_OPTIONS: readonly AnalyticsRangeDays[] = [7, 14, 30];

export function AdminAnalyticsPanel({
  lang,
  cmsVersion,
  unsavedChangesCount,
  cloudSyncStatus,
  localAnalyticsMap,
  cloudAnalyticsRecords,
  analyticsLoading,
  analyticsLastSyncedAt,
  onRefreshAnalytics,
  onPublishCloud,
  onNavigateTab,
}: AdminAnalyticsPanelProps) {
  const isVi = lang === 'vi';
  const bi = (vi: string, en: string) => (isVi ? vi : en);

  const [rangeDays, setRangeDays] = useState<AnalyticsRangeDays>(14);
  const [visibleSeries, setVisibleSeries] = useState({
    activeUsers: true,
    dataEntries: true,
    publications: true,
  });

  // Lazily fetch cloud analytics only when an authorized Admin opens this tab
  useEffect(() => {
    if (!analyticsLastSyncedAt) {
      void onRefreshAnalytics({ force: false });
    }
  }, [analyticsLastSyncedAt, onRefreshAnalytics]);

  const dateKeys = useMemo(() => buildRecentDateKeys(rangeDays), [rangeDays]);

  const series = useMemo(
    () => mergeDailyAnalyticsSeries(dateKeys, localAnalyticsMap, cloudAnalyticsRecords, lang),
    [dateKeys, localAnalyticsMap, cloudAnalyticsRecords, lang]
  );

  const summary = useMemo(() => summarizeAnalyticsSeries(series), [series]);

  const recentLedgerRows = useMemo(() => {
    const activeRows = series.filter(
      (pt) =>
        pt.activeUsers > 0 ||
        pt.readerSessions > 0 ||
        pt.dataEntries > 0 ||
        pt.publications > 0
    );
    const chosen = activeRows.length > 0 ? activeRows : series.slice(-5);
    return [...chosen].reverse().slice(0, 7);
  }, [series]);

  const toggleSeries = (key: keyof typeof visibleSeries) => {
    setVisibleSeries((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // Always keep at least one series active so the chart remains meaningful
      if (!next.activeUsers && !next.dataEntries && !next.publications) {
        return prev;
      }
      return next;
    });
  };

  const formattedSyncTime = useMemo(() => {
    if (!analyticsLastSyncedAt) return null;
    try {
      return new Date(analyticsLastSyncedAt).toLocaleTimeString(
        isVi ? 'vi-VN' : 'en-US',
        { hour: '2-digit', minute: '2-digit' }
      );
    } catch {
      return null;
    }
  }, [analyticsLastSyncedAt, isVi]);

  const seriesConfig = [
    {
      key: 'activeUsers' as const,
      label: bi('Hoạt động người dùng / ngày', 'Daily User Activity'),
      color: 'var(--v-accent)',
    },
    {
      key: 'dataEntries' as const,
      label: bi('Lượt nhập & sửa dữ liệu', 'Data Entries Edited'),
      color: 'var(--v-rubric)',
    },
    {
      key: 'publications' as const,
      label: bi('Xuất bản Cloud', 'Cloud Publications'),
      color: '#B45309',
    },
  ];

  return (
    <section
      data-testid="admin-analytics-panel"
      className="rounded-2xl border overflow-hidden"
      style={{
        backgroundColor: 'var(--v-bg-elevated)',
        borderColor: 'var(--v-border)',
      }}
    >
      {/* Panel Top Bar */}
      <div
        className="p-4 sm:p-6 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{ borderColor: 'var(--v-border)' }}
      >
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-accent)' }}>
            <TrendingUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{bi('Phân tích Hoạt động & Xuất bản', 'Activity & Publication Analytics')}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-semibold leading-snug">
            {bi(
              'Biểu đồ Hoạt động Hằng ngày & Xu hướng Xuất bản Gần đây',
              'Daily User Activity & Recent Publication Trends'
            )}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--v-text-muted)' }}>
            {bi(
              'Theo dõi số người dùng hoạt động, lượt biên tập nội dung phụng vụ và nhịp độ xuất bản lên Firestore Cloud.',
              'Track daily active readers, CMS data entries edited, and recent Firestore Cloud publication cadence.'
            )}
            {formattedSyncTime ? (
              <span className="tabular-nums">
                {' '}· {bi('Cập nhật lúc', 'Synced at')} {formattedSyncTime}
              </span>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Segmented Timeframe Switcher */}
          <div
            className="inline-flex rounded-lg border p-0.5"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
            }}
            role="group"
            aria-label={bi('Khoảng thời gian thống kê', 'Analytics timeframe')}
          >
            {RANGE_OPTIONS.map((days) => {
              const active = rangeDays === days;
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => setRangeDays(days)}
                  aria-pressed={active}
                  className="px-3 py-2 rounded-md text-xs font-semibold min-h-[40px] tabular-nums transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--v-accent)' : 'transparent',
                    color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
                  }}
                >
                  {isVi ? `${days} ngày` : `${days}d`}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void onRefreshAnalytics({ force: true })}
            disabled={analyticsLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[44px] disabled:opacity-60 whitespace-nowrap"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${analyticsLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{bi('Làm mới Cloud', 'Sync Stats')}</span>
          </button>
        </div>
      </div>

      {/* 4-Column Flat KPI Summary Strip (Single Elevation, Tabular Numerals) */}
      <div
        className="grid grid-cols-2 lg:grid-cols-4 border-b divide-y lg:divide-y-0 divide-x"
        style={{ borderColor: 'var(--v-border)' }}
      >
        <div className="p-4 sm:p-5 space-y-1" style={{ borderColor: 'var(--v-border)' }}>
          <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
            <Users className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
            <span>{bi('Người dùng hoạt động', 'Active Users')}</span>
          </div>
          <div className="text-2xl sm:text-3xl font-semibold tabular-nums">
            {summary.totalActiveUsers.toLocaleString()}
          </div>
          <div className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
            {bi(
              `TB ${summary.avgDailyActiveUsers}/ngày`,
              `Avg ${summary.avgDailyActiveUsers}/day`
            )}
            {summary.activityDeltaPercent !== null && (
              <span
                className="font-semibold ml-1.5"
                style={{
                  color:
                    summary.activityDeltaPercent >= 0
                      ? 'var(--v-accent)'
                      : 'var(--v-rubric)',
                }}
              >
                {summary.activityDeltaPercent >= 0
                  ? `+${summary.activityDeltaPercent}%`
                  : `${summary.activityDeltaPercent}%`}
              </span>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1" style={{ borderColor: 'var(--v-border)' }}>
          <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
            <Activity className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
            <span>{bi('Phiên đọc kinh', 'Reader Sessions')}</span>
          </div>
          <div className="text-2xl sm:text-3xl font-semibold tabular-nums">
            {summary.totalReaderSessions.toLocaleString()}
          </div>
          <div className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
            {bi(
              `${summary.activeDaysCount}/${rangeDays} ngày có ghi nhận`,
              `${summary.activeDaysCount}/${rangeDays} active days`
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1" style={{ borderColor: 'var(--v-border)' }}>
          <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
            <FileEdit className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--v-rubric)' }} aria-hidden="true" />
            <span>{bi('Lượt nhập dữ liệu', 'Data Entries')}</span>
          </div>
          <div className="text-2xl sm:text-3xl font-semibold tabular-nums">
            {summary.totalDataEntries.toLocaleString()}
          </div>
          <div className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
            {unsavedChangesCount > 0
              ? bi(`${unsavedChangesCount} bản nháp chờ xuất bản`, `${unsavedChangesCount} pending publish`)
              : bi('Tất cả chỉnh sửa đã đồng bộ', 'All edits synced')}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1" style={{ borderColor: 'var(--v-border)' }}>
          <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
            <CloudUpload className="w-3.5 h-3.5 shrink-0" style={{ color: '#B45309' }} aria-hidden="true" />
            <span>{bi('Xuất bản Cloud', 'Cloud Publications')}</span>
          </div>
          <div className="text-2xl sm:text-3xl font-semibold tabular-nums">
            {summary.totalPublications.toLocaleString()}
          </div>
          <div className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
            {summary.peakPublicationDay
              ? bi(
                  `Cao nhất ${summary.peakPublicationDay.dateKey.slice(5)} (${summary.peakPublicationDay.count}) · v${cmsVersion}`,
                  `Peak ${summary.peakPublicationDay.dateKey.slice(5)} (${summary.peakPublicationDay.count}) · v${cmsVersion}`
                )
              : bi(`Phiên bản hiện tại: v${cmsVersion}`, `Current bundle: v${cmsVersion}`)}
          </div>
        </div>
      </div>

      {/* Series Filter Bar + Recharts LineChart */}
      <div className="p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {seriesConfig.map((item) => {
              const active = visibleSeries[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleSeries(item.key)}
                  aria-pressed={active}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium min-h-[40px] transition-opacity"
                  style={{
                    backgroundColor: active ? 'var(--v-bg-secondary)' : 'transparent',
                    borderColor: active ? item.color : 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                    opacity: active ? 1 : 0.5,
                  }}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
          <span className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
            {series[0]?.dateKey} – {series[series.length - 1]?.dateKey}
          </span>
        </div>

        {/* Chart Viewport */}
        {analyticsLoading && summary.activeDaysCount === 0 ? (
          <div
            className="h-[280px] sm:h-[340px] w-full rounded-xl border animate-pulse"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
            }}
            aria-label={bi('Đang tải biểu đồ thống kê...', 'Loading analytics chart...')}
          />
        ) : (
          <div
            className="h-[280px] sm:h-[340px] w-full min-w-0"
            data-testid="admin-analytics-line-chart"
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={series}
                margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
              >
                <CartesianGrid
                  stroke="var(--v-border)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: 'var(--v-text-muted)', fontSize: 12 }}
                  axisLine={{ stroke: 'var(--v-border)' }}
                  tickLine={false}
                  minTickGap={18}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--v-text-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={38}
                />
                <Tooltip content={<CustomAnalyticsTooltip lang={lang} />} />
                <Legend
                  wrapperStyle={{
                    fontSize: '12px',
                    paddingTop: '10px',
                    color: 'var(--v-text-muted)',
                  }}
                />
                {visibleSeries.activeUsers && (
                  <Line
                    type="monotone"
                    dataKey="activeUsers"
                    name={bi('Hoạt động người dùng', 'Daily User Activity')}
                    stroke="var(--v-accent)"
                    strokeWidth={2.5}
                    dot={{ r: 3, strokeWidth: 1.5, fill: 'var(--v-bg-elevated)' }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                )}
                {visibleSeries.dataEntries && (
                  <Line
                    type="monotone"
                    dataKey="dataEntries"
                    name={bi('Lượt nhập dữ liệu', 'Data Entries')}
                    stroke="var(--v-rubric)"
                    strokeWidth={2}
                    dot={{ r: 3, strokeWidth: 1.5, fill: 'var(--v-bg-elevated)' }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                )}
                {visibleSeries.publications && (
                  <Line
                    type="monotone"
                    dataKey="publications"
                    name={bi('Xuất bản Cloud', 'Cloud Publications')}
                    stroke="#B45309"
                    strokeWidth={2.25}
                    strokeDasharray="5 3"
                    dot={{ r: 3.5, strokeWidth: 1.5, fill: 'var(--v-bg-elevated)' }}
                    activeDot={{ r: 5.5 }}
                    isAnimationActive={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Contextual First-Publication Action Prompt (State Completeness) */}
        {summary.totalPublications === 0 && (
          <div
            className="rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
            }}
          >
            <p style={{ color: 'var(--v-text-muted)' }}>
              {bi(
                'Chưa có lượt xuất bản Cloud nào được ghi nhận trong khoảng thời gian này. Mỗi lần biên tập dữ liệu và nhấn Xuất bản Cloud sẽ cập nhật ngay biểu đồ xu hướng.',
                'No Cloud publications have been recorded in this timeframe yet. Each CMS edit and Cloud Publish immediately plots onto this trend line.'
              )}
            </p>
            {unsavedChangesCount > 0 ? (
              <button
                type="button"
                onClick={() => void onPublishCloud()}
                disabled={cloudSyncStatus === 'syncing'}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold min-h-[44px] whitespace-nowrap shrink-0 disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--v-accent)',
                  color: 'var(--v-accent-contrast)',
                }}
              >
                <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{bi('Xuất bản Cloud ngay', 'Publish to Cloud')}</span>
              </button>
            ) : onNavigateTab ? (
              <button
                type="button"
                onClick={() => onNavigateTab('LITURGY_EDITOR')}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[44px] whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'var(--v-bg-elevated)',
                  borderColor: 'var(--v-accent)',
                  color: 'var(--v-accent)',
                }}
              >
                <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{bi('Mở Biên tập Giờ Kinh', 'Open Liturgy Editor')}</span>
              </button>
            ) : null}
          </div>
        )}
      </div>

      {/* Recent Daily Activity & Publication Ledger */}
      <div className="border-t" style={{ borderColor: 'var(--v-border)' }}>
        <div
          className="px-4 sm:px-6 py-3 flex items-center justify-between border-b"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
          }}
        >
          <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
            {bi('Nhật ký Hoạt động & Xuất bản Gần đây', 'Recent Daily Activity & Publication Log')}
          </h3>
          <span className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
            {bi(`${recentLedgerRows.length} ngày gần nhất`, `Latest ${recentLedgerRows.length} days`)}
          </span>
        </div>

        {/* Desktop & iPad Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr
                className="border-b text-xs uppercase tracking-wider"
                style={{
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-muted)',
                }}
              >
                <th className="text-left font-semibold px-6 py-2.5">{bi('Ngày', 'Date')}</th>
                <th className="text-right font-semibold px-4 py-2.5">{bi('Người dùng', 'Active Users')}</th>
                <th className="text-right font-semibold px-4 py-2.5">{bi('Phiên đọc', 'Sessions')}</th>
                <th className="text-right font-semibold px-4 py-2.5">{bi('Nhập dữ liệu', 'Data Entries')}</th>
                <th className="text-right font-semibold px-6 py-2.5">{bi('Xuất bản Cloud', 'Publications')}</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--v-border)' }}>
              {recentLedgerRows.map((row) => (
                <tr key={row.dateKey} className="hover:opacity-90" style={{ borderColor: 'var(--v-border)' }}>
                  <td className="px-6 py-2.5 font-medium tabular-nums">
                    {row.dateKey}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-medium">
                    {row.activeUsers.toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                    {row.readerSessions.toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums" style={{ color: row.dataEntries > 0 ? 'var(--v-rubric)' : 'var(--v-text-muted)' }}>
                    {row.dataEntries.toLocaleString()}
                  </td>
                  <td className="px-6 py-2.5 text-right tabular-nums font-semibold" style={{ color: row.publications > 0 ? '#B45309' : 'var(--v-text-muted)' }}>
                    {row.publications.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Rows */}
        <div className="md:hidden divide-y" style={{ borderColor: 'var(--v-border)' }}>
          {recentLedgerRows.map((row) => (
            <div key={row.dateKey} className="px-4 py-3 space-y-1.5" style={{ borderColor: 'var(--v-border)' }}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold tabular-nums">{row.dateKey}</span>
                <span className="text-xs font-semibold tabular-nums" style={{ color: '#B45309' }}>
                  {bi(`${row.publications} xuất bản`, `${row.publications} published`)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                <div>
                  {bi('Người dùng:', 'Users:')}{' '}
                  <strong style={{ color: 'var(--v-text-primary)' }}>{row.activeUsers}</strong>
                </div>
                <div>
                  {bi('Phiên:', 'Sessions:')}{' '}
                  <strong style={{ color: 'var(--v-text-primary)' }}>{row.readerSessions}</strong>
                </div>
                <div className="text-right">
                  {bi('Nhập liệu:', 'Entries:')}{' '}
                  <strong style={{ color: row.dataEntries > 0 ? 'var(--v-rubric)' : 'var(--v-text-primary)' }}>
                    {row.dataEntries}
                  </strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
