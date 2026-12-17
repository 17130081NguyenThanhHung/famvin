import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
  ArrowDownUp,
  BookOpen,
  CloudUpload,
  FileEdit,
  Globe2,
  Languages,
  RefreshCw,
  Repeat,
  Search,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { DailyAnalyticsRecord } from '../../services/admin-analytics';
import {
  buildAnalyticsDateKeysForRange,
  buildEditorialActivitySeries,
  buildReaderTrafficSeries,
  computeCountryDistribution,
  computeGlobalKpis,
  computeLanguageDistribution,
  computeLoyaltySegments,
  filterAndSortVisitors,
  getCountryDisplayName,
  mergeAnonymizedVisitors,
  type AnalyticsRangeFilter,
  type EditorialActivityPoint,
  type GlobalAnalyticsBundle,
  type LocalVisitorProfile,
  type ReaderTrafficPoint,
  type VisitorSortField,
} from '../../services/global-visitor-analytics';
import type { AdminTabId } from '../../services/admin-auth';

interface AdminAnalyticsPanelProps {
  lang: string;
  cmsVersion: number;
  unsavedChangesCount: number;
  cloudSyncStatus: 'idle' | 'syncing' | 'saved' | 'error';
  localAnalyticsMap: Record<string, DailyAnalyticsRecord>;
  cloudAnalyticsRecords: DailyAnalyticsRecord[];
  globalAnalyticsBundle: GlobalAnalyticsBundle;
  localVisitorProfile: LocalVisitorProfile | null;
  analyticsLoading: boolean;
  analyticsLastSyncedAt: string | null;
  onRefreshAnalytics: (options?: { force?: boolean }) => Promise<void>;
  onPublishCloud: () => Promise<void>;
  onNavigateTab?: (tab: AdminTabId) => void;
}

type AnalyticsSubTab = 'READER_TRAFFIC' | 'EDITORIAL_LOG';

const RANGE_OPTIONS: readonly AnalyticsRangeFilter[] = [7, 14, 30, 'ALL'];

const LOYALTY_BAR_COLORS: Record<string, string> = {
  new_1: '#64748B',
  regular_2_5: 'var(--v-accent)',
  loyal_gt_5: '#16A34A',
};

interface GenericTooltipPayloadItem {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
  payload?: ReaderTrafficPoint | EditorialActivityPoint;
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: GenericTooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const dateKey = payload[0]?.payload?.dateKey ?? '';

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
        {dateKey}
      </div>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div
            key={String(entry.dataKey)}
            className="flex items-center justify-between gap-5"
          >
            <span
              className="inline-flex items-center gap-1.5"
              style={{ color: 'var(--v-text-muted)' }}
            >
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
      </div>
    </div>
  );
}

function formatVisitorTimestamp(ms: number, lang: string): string {
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  const locale =
    lang === 'vi' ? 'vi-VN' : lang === 'fr' ? 'fr-FR' : lang === 'es' ? 'es-ES' : 'en-US';
  try {
    return new Date(ms).toLocaleString(locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
  }
}

function formatRangeButtonLabel(range: AnalyticsRangeFilter, lang: string): string {
  if (range === 'ALL') {
    if (lang === 'vi') return 'Tất cả';
    if (lang === 'fr') return 'Tout';
    if (lang === 'es') return 'Todo';
    return 'All';
  }
  if (lang === 'vi') return `${range} ngày`;
  if (lang === 'fr') return `${range} j`;
  if (lang === 'es') return `${range} d`;
  return `${range}d`;
}

export function AdminAnalyticsPanel({
  lang,
  cmsVersion,
  unsavedChangesCount,
  cloudSyncStatus,
  localAnalyticsMap,
  cloudAnalyticsRecords,
  globalAnalyticsBundle,
  localVisitorProfile,
  analyticsLoading,
  analyticsLastSyncedAt,
  onRefreshAnalytics,
  onPublishCloud,
  onNavigateTab,
}: AdminAnalyticsPanelProps) {
  const tr = (vi: string, en: string, fr?: string, es?: string): string => {
    if (lang === 'vi') return vi;
    if (lang === 'fr') return fr ?? en;
    if (lang === 'es') return es ?? en;
    return en;
  };

  const [rangeFilter, setRangeFilter] = useState<AnalyticsRangeFilter>(14);
  const [activeChartTab, setActiveChartTab] = useState<AnalyticsSubTab>('READER_TRAFFIC');
  const [visitorSearch, setVisitorSearch] = useState('');
  const [visitorSortBy, setVisitorSortBy] = useState<VisitorSortField>('visits');
  const [visitorSortDir, setVisitorSortDir] = useState<'asc' | 'desc'>('desc');
  const [visibleVisitorsLimit, setVisibleVisitorsLimit] = useState(12);

  // Lazy Analytics: ONLY fetch Firestore summary/presence/visitors when Admin opens this panel
  useEffect(() => {
    if (!analyticsLastSyncedAt) {
      void onRefreshAnalytics({ force: false });
    }
  }, [analyticsLastSyncedAt, onRefreshAnalytics]);

  const dateKeys = useMemo(
    () =>
      buildAnalyticsDateKeysForRange(
        rangeFilter,
        localAnalyticsMap,
        cloudAnalyticsRecords,
        globalAnalyticsBundle.summary
      ),
    [rangeFilter, localAnalyticsMap, cloudAnalyticsRecords, globalAnalyticsBundle.summary]
  );

  // Chart 1: Independent Reader Traffic Series (Active Readers & Prayer Sessions)
  const readerSeries = useMemo(
    () =>
      buildReaderTrafficSeries(
        dateKeys,
        localAnalyticsMap,
        cloudAnalyticsRecords,
        globalAnalyticsBundle.summary,
        lang
      ),
    [dateKeys, localAnalyticsMap, cloudAnalyticsRecords, globalAnalyticsBundle.summary, lang]
  );

  // Chart 2: Independent Editorial & Cloud Publication Series
  const editorialSeries = useMemo(
    () =>
      buildEditorialActivitySeries(
        dateKeys,
        localAnalyticsMap,
        cloudAnalyticsRecords,
        lang
      ),
    [dateKeys, localAnalyticsMap, cloudAnalyticsRecords, lang]
  );

  // 5 Overview KPIs
  const kpis = useMemo(
    () =>
      computeGlobalKpis({
        bundle: globalAnalyticsBundle,
        localVisitor: localVisitorProfile,
        localAnalyticsMap,
        cloudAnalyticsRecords,
        lang,
      }),
    [
      globalAnalyticsBundle,
      localVisitorProfile,
      localAnalyticsMap,
      cloudAnalyticsRecords,
      lang,
    ]
  );

  const mergedVisitors = useMemo(
    () => mergeAnonymizedVisitors(globalAnalyticsBundle.visitors, localVisitorProfile),
    [globalAnalyticsBundle.visitors, localVisitorProfile]
  );

  const countryDistribution = useMemo(
    () => computeCountryDistribution(globalAnalyticsBundle.summary, mergedVisitors, lang),
    [globalAnalyticsBundle.summary, mergedVisitors, lang]
  );

  const languageDistribution = useMemo(
    () => computeLanguageDistribution(globalAnalyticsBundle.summary, mergedVisitors, lang),
    [globalAnalyticsBundle.summary, mergedVisitors, lang]
  );

  const loyaltySegments = useMemo(
    () => computeLoyaltySegments(mergedVisitors, lang),
    [mergedVisitors, lang]
  );

  const filteredVisitors = useMemo(
    () =>
      filterAndSortVisitors(mergedVisitors, {
        search: visitorSearch,
        sortBy: visitorSortBy,
        sortDir: visitorSortDir,
        lang,
      }),
    [mergedVisitors, visitorSearch, visitorSortBy, visitorSortDir, lang]
  );

  const editorialTotals = useMemo(() => {
    let totalDataEntries = 0;
    let totalPublications = 0;
    for (const pt of editorialSeries) {
      totalDataEntries += pt.dataEntries;
      totalPublications += pt.publications;
    }
    return { totalDataEntries, totalPublications };
  }, [editorialSeries]);

  const readerTotals = useMemo(() => {
    let totalReaders = 0;
    let totalSessions = 0;
    let activeDays = 0;
    for (const pt of readerSeries) {
      totalReaders += pt.activeUsers;
      totalSessions += pt.readerSessions;
      if (pt.activeUsers > 0 || pt.readerSessions > 0) activeDays += 1;
    }
    return { totalReaders, totalSessions, activeDays };
  }, [readerSeries]);

  const recentEditorialRows = useMemo(() => {
    const nonZero = editorialSeries.filter(
      (pt) => pt.dataEntries > 0 || pt.publications > 0
    );
    const chosen = nonZero.length > 0 ? nonZero : editorialSeries.slice(-5);
    return [...chosen].reverse().slice(0, 7);
  }, [editorialSeries]);

  const formattedSyncTime = useMemo(() => {
    if (!analyticsLastSyncedAt) return null;
    const locale =
      lang === 'vi' ? 'vi-VN' : lang === 'fr' ? 'fr-FR' : lang === 'es' ? 'es-ES' : 'en-US';
    try {
      return new Date(analyticsLastSyncedAt).toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return null;
    }
  }, [analyticsLastSyncedAt, lang]);

  const handleSortVisitors = (field: VisitorSortField) => {
    if (visitorSortBy === field) {
      setVisitorSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setVisitorSortBy(field);
      setVisitorSortDir(field === 'code' || field === 'country' || field === 'lang' ? 'asc' : 'desc');
    }
  };

  const returningPercent = useMemo(() => {
    if (mergedVisitors.length === 0) return 0;
    const returning = mergedVisitors.filter((v) => v.visits >= 2).length;
    return Math.round((returning / mergedVisitors.length) * 100);
  }, [mergedVisitors]);

  return (
    <section
      data-testid="admin-analytics-panel"
      className="space-y-6"
    >
      {/* MAIN ANALYTICS CARD: Header + 5 KPI Cards + Dual Separated Charts */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        {/* Top Bar */}
        <div
          className="p-4 sm:p-6 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          style={{ borderColor: 'var(--v-border)' }}
        >
          <div className="space-y-1 min-w-0">
            <div
              className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--v-accent)' }}
            >
              <TrendingUp className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {tr(
                  'Thống kê Cộng đoàn Toàn cầu & Quản trị',
                  'Global Community & Editorial Analytics',
                  'Statistiques Communautaires & Éditoriales',
                  'Analítica Comunitaria Global y Editorial'
                )}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-semibold leading-snug">
              {tr(
                'Hoạt động Đọc kinh Toàn cầu & Phân tích Người dùng',
                'Global Prayer Traffic & Community Analytics',
                'Activité de Prière Mondiale & Analyse des Lecteurs',
                'Actividad de Oración Global y Análisis de Lectores'
              )}
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--v-text-muted)' }}>
              {tr(
                'Tải lười chuẩn tối ưu Firestore (3 tài liệu tổng hợp gọn nhẹ), chỉ đồng bộ khi mở trang Quản trị.',
                'Lazy Firestore analytics (3 compact aggregate documents), loaded exclusively inside the Admin console.',
                'Analytique Firestore paresseuse (3 documents agrégés compacts), chargée uniquement dans l’administration.',
                'Analítica Firestore diferida (3 documentos agregados compactos), cargada solo en Administración.'
              )}
              {formattedSyncTime ? (
                <span className="tabular-nums">
                  {' '}· {tr('Cập nhật lúc', 'Synced at', 'Synchronisé à', 'Sincronizado a las')}{' '}
                  {formattedSyncTime}
                </span>
              ) : null}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void onRefreshAnalytics({ force: true })}
              disabled={analyticsLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[44px] disabled:opacity-60 whitespace-nowrap shrink-0"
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
              <span>{tr('Làm mới Cloud', 'Sync Stats', 'Actualiser', 'Actualizar')}</span>
            </button>
          </div>
        </div>

        {/* 5 OVERVIEW KPI CARDS (Single Flat Elevation, Tabular Numerals) */}
        <div
          data-testid="analytics-kpi-strip"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 border-b divide-y sm:divide-y-0 sm:divide-x"
          style={{ borderColor: 'var(--v-border)' }}
        >
          {/* KPI 1: Live Presence */}
          <div
            data-testid="kpi-live-presence"
            className="p-4 sm:p-5 space-y-1.5"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
              <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600" />
              </span>
              <span>
                {tr('Đang online hiện tại', 'Live Online Now', 'En ligne maintenant', 'En línea ahora')}
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-semibold tabular-nums flex items-baseline gap-1.5">
              <span>{kpis.liveOnlineCount.toLocaleString()}</span>
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {tr('người', 'active', 'actifs', 'activos')}
              </span>
            </div>
            <div className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
              {tr(
                'Trong 5 phút gần nhất · nhịp 2 phút',
                'Last 5 min · 2-min visible heartbeat',
                '5 dernières min · battement 2 min',
                'Últimos 5 min · latido cada 2 min'
              )}
            </div>
          </div>

          {/* KPI 2: All-time Unique Visitors */}
          <div
            data-testid="kpi-unique-visitors"
            className="p-4 sm:p-5 space-y-1.5"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
              <Users className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
              <span>
                {tr(
                  'Tổng người dùng tích lũy',
                  'All-time Unique Visitors',
                  'Visiteurs uniques cumulés',
                  'Usuarios únicos acumulados'
                )}
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-semibold tabular-nums">
              {kpis.allTimeUniqueVisitors.toLocaleString()}
            </div>
            <div className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
              {tr(
                'Thiết bị ẩn danh đã truy cập',
                'Distinct anonymous devices',
                'Appareils anonymes distincts',
                'Dispositivos anónimos únicos'
              )}
            </div>
          </div>

          {/* KPI 3: All-time Sessions (+ Today) */}
          <div
            data-testid="kpi-all-time-sessions"
            className="p-4 sm:p-5 space-y-1.5"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
              <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
              <span>
                {tr(
                  'Tổng phiên đọc kinh',
                  'All-time Sessions',
                  'Total des sessions',
                  'Total de sesiones'
                )}
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-semibold tabular-nums">
              {kpis.allTimeSessions.toLocaleString()}
            </div>
            <div className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
              {tr(
                `Hôm nay: ${kpis.todaySessions.toLocaleString()} phiên`,
                `Today: ${kpis.todaySessions.toLocaleString()} sessions`,
                `Aujourd’hui : ${kpis.todaySessions.toLocaleString()}`,
                `Hoy: ${kpis.todaySessions.toLocaleString()} sesiones`
              )}
            </div>
          </div>

          {/* KPI 4: Countries & Languages */}
          <div
            data-testid="kpi-countries"
            className="p-4 sm:p-5 space-y-1.5"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
              <Globe2 className="w-3.5 h-3.5 shrink-0" style={{ color: '#0284C7' }} aria-hidden="true" />
              <span>
                {tr(
                  'Quốc gia & Ngôn ngữ',
                  'Countries & Languages',
                  'Pays & Langues',
                  'Países e Idiomas'
                )}
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-semibold tabular-nums">
              {kpis.distinctCountriesCount.toLocaleString()}
            </div>
            <div className="text-xs truncate" style={{ color: 'var(--v-text-muted)' }}>
              {kpis.topCountryCode
                ? `${getCountryDisplayName(kpis.topCountryCode, lang)}${kpis.topLanguageCode ? ` · ${kpis.topLanguageCode.toUpperCase()}` : ''}`
                : tr('Theo múi giờ & ngôn ngữ', 'Timezone & locale inferred', 'Fuseau & langue', 'Zona horaria e idioma')}
            </div>
          </div>

          {/* KPI 5: Avg Visits / User */}
          <div
            data-testid="kpi-avg-visits"
            className="p-4 sm:p-5 space-y-1.5"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
              <Repeat className="w-3.5 h-3.5 shrink-0" style={{ color: '#B45309' }} aria-hidden="true" />
              <span>
                {tr(
                  'Trung bình quay lại',
                  'Avg. Visits / User',
                  'Visites moy. / lecteur',
                  'Promedio visitas / usuario'
                )}
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-semibold tabular-nums flex items-baseline gap-1">
              <span>{kpis.avgVisitsPerUser.toFixed(1)}</span>
              <span className="text-xs font-normal" style={{ color: 'var(--v-text-muted)' }}>
                {tr('lần/người', 'visits/user', 'vis./lecteur', 'vis./usuario')}
              </span>
            </div>
            <div className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
              {tr(
                `${returningPercent}% người đọc quay lại ≥2 lần`,
                `${returningPercent}% returning (2+ visits)`,
                `${returningPercent}% fidèles (≥2 visites)`,
                `${returningPercent}% recurrentes (≥2 visitas)`
              )}
            </div>
          </div>
        </div>

        {/* SEPARATED DUAL-CHART SUB-TAB BAR & TIMEFRAME FILTER */}
        <div
          className="px-4 sm:px-6 pt-4 pb-3 border-b flex flex-col md:flex-row md:items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
          }}
        >
          {/* Independent Chart Switcher */}
          <div
            className="inline-flex flex-wrap rounded-lg border p-0.5 gap-1"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
            role="tablist"
            aria-label={tr('Chọn biểu đồ thống kê', 'Select analytics chart')}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeChartTab === 'READER_TRAFFIC'}
              data-testid="tab-chart-readers"
              onClick={() => setActiveChartTab('READER_TRAFFIC')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold min-h-[40px] transition-colors whitespace-nowrap"
              style={{
                backgroundColor:
                  activeChartTab === 'READER_TRAFFIC' ? 'var(--v-accent)' : 'transparent',
                color:
                  activeChartTab === 'READER_TRAFFIC'
                    ? 'var(--v-accent-contrast)'
                    : 'var(--v-text-primary)',
              }}
            >
              <Activity className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {tr(
                  'Lưu lượng Đọc kinh',
                  'Reader Traffic',
                  'Trafic de Prière',
                  'Tráfico de Lectura'
                )}
              </span>
              <span className="tabular-nums opacity-85">
                ({readerTotals.totalSessions.toLocaleString()})
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeChartTab === 'EDITORIAL_LOG'}
              data-testid="tab-chart-editorial"
              onClick={() => setActiveChartTab('EDITORIAL_LOG')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-semibold min-h-[40px] transition-colors whitespace-nowrap"
              style={{
                backgroundColor:
                  activeChartTab === 'EDITORIAL_LOG' ? 'var(--v-accent)' : 'transparent',
                color:
                  activeChartTab === 'EDITORIAL_LOG'
                    ? 'var(--v-accent-contrast)'
                    : 'var(--v-text-primary)',
              }}
            >
              <CloudUpload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {tr(
                  'Nhật ký biên tập & Cloud',
                  'Editorial & Cloud Log',
                  'Journal Éditorial & Cloud',
                  'Registro Editorial y Cloud'
                )}
              </span>
              <span className="tabular-nums opacity-85">
                ({editorialTotals.totalPublications.toLocaleString()})
              </span>
            </button>
          </div>

          {/* Timeframe Selector: 7d / 14d / 30d / All */}
          <div
            className="inline-flex rounded-lg border p-0.5 self-start md:self-auto"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
            role="group"
            aria-label={tr('Khoảng thời gian biểu đồ', 'Chart timeframe')}
          >
            {RANGE_OPTIONS.map((range) => {
              const active = rangeFilter === range;
              return (
                <button
                  key={String(range)}
                  type="button"
                  data-testid={`range-btn-${String(range).toLowerCase()}`}
                  onClick={() => setRangeFilter(range)}
                  aria-pressed={active}
                  className="px-3 py-1.5 rounded-md text-xs font-semibold min-h-[38px] tabular-nums transition-colors whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--v-accent)' : 'transparent',
                    color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
                  }}
                >
                  {formatRangeButtonLabel(range, lang)}
                </button>
              );
            })}
          </div>
        </div>

        {/* CHART 1: READER TRAFFIC (Auto-Scaled Y-Axis Dedicated to Readers & Sessions) */}
        {activeChartTab === 'READER_TRAFFIC' && (
          <div className="p-4 sm:p-6 space-y-4" data-testid="panel-reader-traffic-chart">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold">
                  {tr(
                    'Biểu đồ Lưu lượng Đọc kinh (Người dùng & Phiên đọc)',
                    'Prayer Reader Traffic (Active Readers & Sessions)',
                    'Trafic de Prière (Lecteurs actifs & Sessions)',
                    'Tráfico de Oración (Lectores activos y Sesiones)'
                  )}
                </h3>
                <p className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                  {tr(
                    `Trục Y tự động co giãn theo số người đọc thực tế · ${readerTotals.activeDays}/${dateKeys.length} ngày có lượt truy cập`,
                    `Auto-scaled Y-axis dedicated to reader volume · ${readerTotals.activeDays}/${dateKeys.length} active days`,
                    `Axe Y calibré sur les lecteurs réels · ${readerTotals.activeDays}/${dateKeys.length} jours actifs`,
                    `Eje Y calibrado a lectores reales · ${readerTotals.activeDays}/${dateKeys.length} días activos`
                  )}
                </p>
              </div>
              <span className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                {dateKeys[0]} – {dateKeys[dateKeys.length - 1]}
              </span>
            </div>

            {analyticsLoading && readerTotals.totalSessions === 0 ? (
              <div
                className="h-[270px] sm:h-[320px] w-full rounded-xl border animate-pulse"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                }}
              />
            ) : (
              <div
                className="h-[270px] sm:h-[320px] w-full min-w-0"
                data-testid="chart-reader-traffic"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={readerSeries}
                    margin={{ top: 10, right: 16, left: -10, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id="readerSessionsFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0284C7" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#0284C7" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="activeUsersFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#16A34A" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#16A34A" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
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
                      minTickGap={20}
                    />
                    <YAxis
                      allowDecimals={false}
                      domain={[0, 'auto']}
                      tick={{ fill: 'var(--v-text-muted)', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      width={40}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend
                      wrapperStyle={{
                        fontSize: '12px',
                        paddingTop: '10px',
                        color: 'var(--v-text-muted)',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="readerSessions"
                      name={tr('Phiên đọc kinh', 'Prayer Sessions', 'Sessions de prière', 'Sesiones de oración')}
                      stroke="#0284C7"
                      fill="url(#readerSessionsFill)"
                      strokeWidth={2.25}
                      dot={{ r: 3, strokeWidth: 1.5, fill: 'var(--v-bg-elevated)' }}
                      activeDot={{ r: 5 }}
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="activeUsers"
                      name={tr('Người dùng hoạt động', 'Active Readers', 'Lecteurs actifs', 'Lectores activos')}
                      stroke="#16A34A"
                      fill="url(#activeUsersFill)"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, strokeWidth: 1.5, fill: 'var(--v-bg-elevated)' }}
                      activeDot={{ r: 5.5 }}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}

        {/* CHART 2: EDITORIAL & CLOUD PUBLICATIONS (Completely Separated Independent Y-Axis) */}
        {activeChartTab === 'EDITORIAL_LOG' && (
          <div className="p-4 sm:p-6 space-y-5" data-testid="panel-editorial-chart">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold">
                  {tr(
                    'Biểu đồ Quản trị Nội dung (Lượt nhập dữ liệu & Xuất bản Cloud)',
                    'CMS Editorial Activity (Data Entries & Cloud Publications)',
                    'Activité Éditoriale CMS (Saisies & Publications Cloud)',
                    'Actividad Editorial CMS (Ediciones y Publicaciones Cloud)'
                  )}
                </h3>
                <p className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                  {tr(
                    `Tách trục Y riêng biệt · Tổng kỳ chọn: ${editorialTotals.totalDataEntries.toLocaleString()} lượt nhập liệu · ${editorialTotals.totalPublications.toLocaleString()} xuất bản Cloud · v${cmsVersion}`,
                    `Dedicated independent Y-axis · Selected period: ${editorialTotals.totalDataEntries.toLocaleString()} entries · ${editorialTotals.totalPublications.toLocaleString()} Cloud publications · v${cmsVersion}`
                  )}
                </p>
              </div>
              {unsavedChangesCount > 0 ? (
                <button
                  type="button"
                  onClick={() => void onPublishCloud()}
                  disabled={cloudSyncStatus === 'syncing'}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold min-h-[40px] whitespace-nowrap shrink-0 disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--v-accent)',
                    color: 'var(--v-accent-contrast)',
                  }}
                >
                  <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {tr(
                      `Xuất bản ${unsavedChangesCount} thay đổi`,
                      `Publish ${unsavedChangesCount} pending`
                    )}
                  </span>
                </button>
              ) : onNavigateTab ? (
                <button
                  type="button"
                  onClick={() => onNavigateTab('LITURGY_EDITOR')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold min-h-[40px] whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tr('Mở Biên tập Giờ Kinh', 'Open Liturgy Editor')}</span>
                </button>
              ) : null}
            </div>

            <div
              className="h-[260px] sm:h-[300px] w-full min-w-0"
              data-testid="chart-editorial-activity"
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={editorialSeries}
                  margin={{ top: 10, right: 16, left: -10, bottom: 4 }}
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
                    minTickGap={20}
                  />
                  <YAxis
                    allowDecimals={false}
                    domain={[0, 'auto']}
                    tick={{ fill: 'var(--v-text-muted)', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend
                    wrapperStyle={{
                      fontSize: '12px',
                      paddingTop: '10px',
                      color: 'var(--v-text-muted)',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="dataEntries"
                    name={tr('Lượt nhập dữ liệu', 'Data Entries', 'Saisies CMS', 'Ediciones CMS')}
                    stroke="var(--v-rubric)"
                    strokeWidth={2.25}
                    dot={{ r: 3, strokeWidth: 1.5, fill: 'var(--v-bg-elevated)' }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="publications"
                    name={tr('Xuất bản Cloud', 'Cloud Publications', 'Publications Cloud', 'Publicaciones Cloud')}
                    stroke="#B45309"
                    strokeWidth={2.5}
                    strokeDasharray="5 3"
                    dot={{ r: 3.5, strokeWidth: 1.5, fill: 'var(--v-bg-elevated)' }}
                    activeDot={{ r: 5.5 }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Compact Editorial Daily Ledger */}
            <div className="rounded-xl border overflow-hidden" style={{ borderColor: 'var(--v-border)' }}>
              <div
                className="px-4 py-2.5 border-b flex items-center justify-between text-xs font-semibold uppercase tracking-wider"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-muted)',
                }}
              >
                <span>{tr('Nhật ký Biên tập Gần đây', 'Recent Editorial & Publish Log')}</span>
                <span className="tabular-nums">
                  {tr(`${recentEditorialRows.length} ngày`, `${recentEditorialRows.length} days`)}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr
                      className="border-b text-[11px] uppercase tracking-wider"
                      style={{ borderColor: 'var(--v-border)', color: 'var(--v-text-muted)' }}
                    >
                      <th className="text-left font-semibold px-4 py-2">{tr('Ngày', 'Date')}</th>
                      <th className="text-right font-semibold px-4 py-2">
                        {tr('Lượt nhập liệu', 'Data Entries')}
                      </th>
                      <th className="text-right font-semibold px-4 py-2">
                        {tr('Xuất bản Cloud', 'Cloud Publications')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--v-border)' }}>
                    {recentEditorialRows.map((row) => (
                      <tr key={row.dateKey} style={{ borderColor: 'var(--v-border)' }}>
                        <td className="px-4 py-2 font-mono tabular-nums">{row.dateKey}</td>
                        <td
                          className="px-4 py-2 text-right tabular-nums"
                          style={{
                            color: row.dataEntries > 0 ? 'var(--v-rubric)' : 'var(--v-text-muted)',
                          }}
                        >
                          {row.dataEntries.toLocaleString()}
                        </td>
                        <td
                          className="px-4 py-2 text-right tabular-nums font-semibold"
                          style={{
                            color: row.publications > 0 ? '#B45309' : 'var(--v-text-muted)',
                          }}
                        >
                          {row.publications.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* GLOBAL COMMUNITY ANALYTICS ROW: Countries/Languages (Left) + Loyalty & Anonymized Visitors (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* PANEL 1: Country & Language Distribution */}
        <div
          data-testid="panel-country-language-distribution"
          className="lg:col-span-5 rounded-2xl border overflow-hidden flex flex-col"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div
            className="px-4 sm:px-5 py-4 border-b flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Globe2 className="w-4 h-4 shrink-0" style={{ color: '#0284C7' }} aria-hidden="true" />
              <h3 className="text-sm font-semibold truncate">
                {tr(
                  'Phân bố theo Quốc gia & Ngôn ngữ',
                  'Distribution by Country & Language',
                  'Répartition par Pays & Langue',
                  'Distribución por País e Idioma'
                )}
              </h3>
            </div>
            <span className="text-xs tabular-nums shrink-0" style={{ color: 'var(--v-text-muted)' }}>
              {countryDistribution.length} {tr('khu vực', 'regions', 'régions', 'regiones')}
            </span>
          </div>

          {/* Countries Horizontal Progress Bars */}
          <div className="p-4 sm:p-5 space-y-3.5 flex-1">
            {countryDistribution.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--v-text-muted)' }}>
                {tr(
                  'Chưa có dữ liệu quốc gia nào được ghi nhận.',
                  'No regional visitor distribution recorded yet.'
                )}
              </p>
            ) : (
              <div className="space-y-3">
                {countryDistribution.slice(0, 8).map((item) => (
                  <div key={item.countryCode} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded border shrink-0"
                          style={{
                            backgroundColor: 'var(--v-bg-secondary)',
                            borderColor: 'var(--v-border)',
                            color: 'var(--v-text-primary)',
                          }}
                        >
                          {item.countryCode}
                        </span>
                        <span className="font-medium truncate">{item.countryName}</span>
                      </div>
                      <div className="flex items-center gap-2.5 tabular-nums shrink-0 text-xs">
                        <span className="font-semibold">{item.visitors.toLocaleString()}</span>
                        <span className="w-11 text-right" style={{ color: 'var(--v-text-muted)' }}>
                          {item.percent.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    <div
                      className="h-2 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--v-bg-secondary)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(3, Math.min(100, item.percent))}%`,
                          backgroundColor: '#0284C7',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Language Breakdown Sub-Section */}
          <div
            className="p-4 sm:p-5 border-t space-y-3"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
            }}
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
              <Languages className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {tr('Ngôn ngữ Cộng đoàn sử dụng', 'Community Languages', 'Langues de la Communauté', 'Idiomas de la Comunidad')}
              </span>
            </div>
            {languageDistribution.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--v-text-muted)' }}>—</p>
            ) : (
              <div className="space-y-2.5">
                {languageDistribution.map((item) => (
                  <div key={item.langCode} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{item.label}</span>
                      <span className="tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                        <strong style={{ color: 'var(--v-text-primary)' }}>
                          {item.visitors.toLocaleString()}
                        </strong>{' '}
                        ({item.percent.toFixed(1)}%)
                      </span>
                    </div>
                    <div
                      className="h-1.5 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--v-bg-elevated)' }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, Math.min(100, item.percent))}%`,
                          backgroundColor: 'var(--v-accent)',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* PANEL 2: Loyalty Frequency Chart + Anonymized Visitors Table */}
        <div
          data-testid="panel-visitor-loyalty"
          className="lg:col-span-7 rounded-2xl border overflow-hidden flex flex-col"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div
            className="px-4 sm:px-5 py-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <div className="flex items-center gap-2">
              <Repeat className="w-4 h-4 shrink-0" style={{ color: '#16A34A' }} aria-hidden="true" />
              <h3 className="text-sm font-semibold">
                {tr(
                  'Mức độ gắn bó & Phân nhóm Tần suất quay lại',
                  'Reader Loyalty & Visit Frequency',
                  'Fidélité & Fréquence de Visite',
                  'Fidelidad y Frecuencia de Visitas'
                )}
              </h3>
            </div>
            <span className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
              {tr(
                `${mergedVisitors.length} hồ sơ ẩn danh`,
                `${mergedVisitors.length} anonymized profiles`
              )}
            </span>
          </div>

          {/* Loyalty Segmentation Bar Chart + 3-Cohort Strip */}
          <div className="p-4 sm:p-5 border-b space-y-4" style={{ borderColor: 'var(--v-border)' }}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {loyaltySegments.map((seg) => (
                <div
                  key={seg.key}
                  className="rounded-xl border px-3.5 py-2.5 space-y-0.5"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                  }}
                >
                  <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--v-text-muted)' }}>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: LOYALTY_BAR_COLORS[seg.key] }}
                    />
                    <span className="truncate">{seg.label}</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 tabular-nums">
                    <span className="text-lg font-semibold">{seg.count.toLocaleString()}</span>
                    <span className="text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
                      {seg.percent.toFixed(1)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="h-[135px] w-full min-w-0" data-testid="chart-loyalty-segments">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={loyaltySegments}
                  layout="vertical"
                  margin={{ top: 2, right: 20, left: 4, bottom: 2 }}
                >
                  <CartesianGrid
                    stroke="var(--v-border)"
                    strokeDasharray="3 3"
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fill: 'var(--v-text-muted)', fontSize: 11 }}
                    axisLine={{ stroke: 'var(--v-border)' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={158}
                    tick={{ fill: 'var(--v-text-primary)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val: unknown) => [
                      `${Number(val ?? 0).toLocaleString()} ${tr('người', 'visitors')}`,
                      tr('Số lượng', 'Count'),
                    ]}
                    contentStyle={{
                      backgroundColor: 'var(--v-bg-elevated)',
                      borderColor: 'var(--v-border)',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={18} isAnimationActive={false}>
                    {loyaltySegments.map((seg) => (
                      <Cell key={seg.key} fill={LOYALTY_BAR_COLORS[seg.key]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Search & Sort Controls for Anonymized Visitors Table */}
          <div
            className="px-4 sm:px-5 py-3 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
            }}
          >
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--v-text-muted)' }}
                aria-hidden="true"
              />
              <input
                type="search"
                data-testid="visitors-search-input"
                value={visitorSearch}
                onChange={(e) => {
                  setVisitorSearch(e.target.value);
                  setVisibleVisitorsLimit(12);
                }}
                placeholder={tr(
                  'Tìm mã khách (#V-...), quốc gia, múi giờ, ngôn ngữ...',
                  'Search code (#V-...), country, timezone, language...',
                  'Rechercher code (#V-...), pays, fuseau, langue...',
                  'Buscar código (#V-...), país, zona horaria, idioma...'
                )}
                className="w-full pl-8 pr-3 py-2 rounded-lg border text-xs min-h-[38px]"
                style={{
                  backgroundColor: 'var(--v-bg-elevated)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              />
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleSortVisitors('visits')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium min-h-[38px] whitespace-nowrap"
                style={{
                  backgroundColor:
                    visitorSortBy === 'visits' ? 'var(--v-accent)' : 'var(--v-bg-elevated)',
                  borderColor:
                    visitorSortBy === 'visits' ? 'var(--v-accent)' : 'var(--v-border)',
                  color:
                    visitorSortBy === 'visits'
                      ? 'var(--v-accent-contrast)'
                      : 'var(--v-text-primary)',
                }}
              >
                <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                <span>{tr('Lượt vào', 'Visits')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSortVisitors('lastSeenMs')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium min-h-[38px] whitespace-nowrap"
                style={{
                  backgroundColor:
                    visitorSortBy === 'lastSeenMs' ? 'var(--v-accent)' : 'var(--v-bg-elevated)',
                  borderColor:
                    visitorSortBy === 'lastSeenMs' ? 'var(--v-accent)' : 'var(--v-border)',
                  color:
                    visitorSortBy === 'lastSeenMs'
                      ? 'var(--v-accent-contrast)'
                      : 'var(--v-text-primary)',
                }}
              >
                <ArrowDownUp className="w-3 h-3" aria-hidden="true" />
                <span>{tr('Gần nhất', 'Last Seen')}</span>
              </button>
            </div>
          </div>

          {/* Desktop & iPad Anonymized Visitors Table */}
          <div className="hidden md:block overflow-x-auto flex-1">
            <table className="w-full text-xs border-collapse" data-testid="visitors-table">
              <thead>
                <tr
                  className="border-b text-[11px] uppercase tracking-wider"
                  style={{ borderColor: 'var(--v-border)', color: 'var(--v-text-muted)' }}
                >
                  <th className="text-left font-semibold px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleSortVisitors('code')}
                      className="hover:underline"
                    >
                      {tr('Mã khách', 'Visitor')}
                    </button>
                  </th>
                  <th className="text-left font-semibold px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleSortVisitors('country')}
                      className="hover:underline"
                    >
                      {tr('Quốc gia / Múi giờ', 'Country / Timezone')}
                    </button>
                  </th>
                  <th className="text-left font-semibold px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleSortVisitors('lang')}
                      className="hover:underline"
                    >
                      {tr('Ngôn ngữ', 'Lang')}
                    </button>
                  </th>
                  <th className="text-right font-semibold px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleSortVisitors('visits')}
                      className="hover:underline"
                    >
                      {tr('Tổng lượt', 'Visits')}
                    </button>
                  </th>
                  <th className="text-right font-semibold px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleSortVisitors('firstSeenMs')}
                      className="hover:underline"
                    >
                      {tr('Lần đầu', 'First Visit')}
                    </button>
                  </th>
                  <th className="text-right font-semibold px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleSortVisitors('lastSeenMs')}
                      className="hover:underline"
                    >
                      {tr('Lần gần nhất', 'Last Visit')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--v-border)' }}>
                {filteredVisitors.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-xs"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {tr(
                        'Không tìm thấy mã khách truy cập phù hợp.',
                        'No matching anonymized visitors found.'
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredVisitors.slice(0, visibleVisitorsLimit).map((v) => {
                    const isCurrentDevice = localVisitorProfile?.visitorCode === v.code;
                    return (
                      <tr
                        key={v.code}
                        className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                        style={{ borderColor: 'var(--v-border)' }}
                      >
                        <td className="px-4 py-2.5 font-mono font-semibold whitespace-nowrap">
                          <span>#{v.code}</span>
                          {isCurrentDevice && (
                            <span
                              className="ml-1.5 text-[10px] font-sans font-medium"
                              style={{ color: 'var(--v-accent)' }}
                            >
                              · {tr('Bạn', 'You')}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium">
                            {getCountryDisplayName(v.country, lang)}
                          </div>
                          <div
                            className="text-[11px] font-mono truncate max-w-[170px]"
                            style={{ color: 'var(--v-text-muted)' }}
                          >
                            {v.tz}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono uppercase font-semibold">
                          {v.lang}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-semibold">
                          {v.visits.toLocaleString()}
                        </td>
                        <td
                          className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap"
                          style={{ color: 'var(--v-text-muted)' }}
                        >
                          {formatVisitorTimestamp(v.firstSeenMs, lang)}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">
                          {formatVisitorTimestamp(v.lastSeenMs, lang)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Visitor Rows */}
          <div className="md:hidden divide-y" style={{ borderColor: 'var(--v-border)' }}>
            {filteredVisitors.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs" style={{ color: 'var(--v-text-muted)' }}>
                {tr('Không tìm thấy mã khách truy cập phù hợp.', 'No matching visitors found.')}
              </div>
            ) : (
              filteredVisitors.slice(0, visibleVisitorsLimit).map((v) => {
                const isCurrentDevice = localVisitorProfile?.visitorCode === v.code;
                return (
                  <div key={v.code} className="px-4 py-3 space-y-1.5" style={{ borderColor: 'var(--v-border)' }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold">
                        #{v.code}
                        {isCurrentDevice ? ` · ${tr('Bạn', 'You')}` : ''}
                      </span>
                      <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--v-accent)' }}>
                        {v.visits.toLocaleString()} {tr('lượt', 'visits')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs" style={{ color: 'var(--v-text-muted)' }}>
                      <span>
                        {getCountryDisplayName(v.country, lang)} ({v.tz})
                      </span>
                      <span className="font-mono uppercase font-semibold">{v.lang}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                      <span>
                        {tr('Đầu:', 'First:')} {formatVisitorTimestamp(v.firstSeenMs, lang)}
                      </span>
                      <span>
                        {tr('Gần nhất:', 'Last:')} {formatVisitorTimestamp(v.lastSeenMs, lang)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Show More Footer */}
          {filteredVisitors.length > visibleVisitorsLimit && (
            <div
              className="px-4 py-2.5 border-t text-center"
              style={{ borderColor: 'var(--v-border)' }}
            >
              <button
                type="button"
                onClick={() => setVisibleVisitorsLimit((n) => n + 20)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg border min-h-[36px]"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              >
                {tr(
                  `Xem thêm (${filteredVisitors.length - visibleVisitorsLimit} hồ sơ còn lại)`,
                  `Show more (${filteredVisitors.length - visibleVisitorsLimit} remaining)`
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
