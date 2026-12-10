import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '../services/api';
import {
  Users,
  TrendingUp,
  TrendingDown,
  Calendar,
  Globe,
  Smartphone,
  Monitor,
  Tablet,
  ShieldCheck,
  RefreshCw,
  Clock,
  Layers,
  ArrowUpRight,
  X,
  Search,
  Zap,
  ToggleLeft,
  Activity,
  BarChart3,
  CheckCircle2,
  Compass,
  Filter,
} from 'lucide-react';

const TIMEFRAME_OPTIONS = [
  { key: '1h', label: '1h' },
  { key: '6h', label: '6h' },
  { key: '12h', label: '12h' },
  { key: '24h', label: '24h' },
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
  { key: 'custom', label: 'Custom' },
];

const SITE_OPTIONS = [
  { key: 'all', label: 'All Sites' },
  { key: 'crm', label: 'SaaS CRM' },
  { key: 'portfolio', label: 'Portfolio' },
];

/* ── Unicode Flag Helper from 2-letter ISO Country Code ────────────────────── */
function getFlagEmoji(countryCode) {
  if (!countryCode || countryCode === 'Unknown' || countryCode.length !== 2) return '🌐';
  try {
    const codePoints = countryCode
      .toUpperCase()
      .split('')
      .map((char) => 127397 + char.charCodeAt(0));
    return String.fromCodePoint(...codePoints);
  } catch {
    return '🌐';
  }
}

/* ── Reusable Light-Theme Tabbed Telemetry Card ────────────────────────────── */
function TelemetryRankCard({
  title,
  tabs = [],
  activeTab,
  onTabChange,
  metricLabel = 'Visitors',
  secondaryMetricLabel = null,
  items = [],
  emptyIcon: EmptyIcon = Activity,
  emptyMessage = 'No data recorded for this timeframe yet.',
  loading = false,
  renderLabel,
  onItemClick,
  isItemSelected,
  getValue = (item) => item.visitors ?? item.views ?? item.count ?? item.percentage ?? 0,
  formatPrimary = (item) => item.visitors ?? item.views ?? item.count ?? 0,
  formatSecondary = null,
  valueKeyForBar = 'raw', // 'raw' | 'percentage'
}) {
  const displayItems = (items || []).slice(0, 6);
  const maxVal = useMemo(() => {
    if (valueKeyForBar === 'percentage') return 100;
    return Math.max(...displayItems.map((it) => Number(getValue(it)) || 0), 1);
  }, [displayItems, getValue, valueKeyForBar]);

  return (
    <div className="card-enterprise flex flex-col justify-between min-h-[255px] overflow-hidden">
      <div>
        {/* Card Header & Tabs */}
        <div className="px-5 pt-4 pb-0 border-b border-slate-100 flex items-center justify-between gap-3">
          {tabs.length > 0 ? (
            <div className="flex items-center gap-5">
              {tabs.map((t) => {
                const isActive = activeTab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => onTabChange?.(t.key)}
                    className={`pb-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'border-indigo-600 text-indigo-600'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <h3 className="pb-3 text-xs font-bold text-slate-800 uppercase tracking-wider">
              {title}
            </h3>
          )}

          <div className="pb-3 flex items-center gap-6 text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
            {secondaryMetricLabel && <span>{secondaryMetricLabel}</span>}
            <span>{metricLabel}</span>
          </div>
        </div>

        {/* Rows / Skeleton / Empty */}
        <div className="p-3.5 space-y-1.5">
          {loading ? (
            <div className="space-y-2.5 p-1.5">
              {[...Array(4)].map((_, idx) => (
                <div key={idx} className="h-8 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : displayItems.length === 0 ? (
            <div className="py-10 flex flex-col items-center justify-center text-center text-slate-400 gap-2">
              <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
                <EmptyIcon className="w-4 h-4" />
              </div>
              <span className="text-xs font-medium text-slate-500">{emptyMessage}</span>
            </div>
          ) : (
            displayItems.map((item, idx) => {
              const barPct = Math.min(100, Math.max(4, ((Number(getValue(item)) || 0) / maxVal) * 100));
              const selected = isItemSelected ? isItemSelected(item) : false;

              return (
                <div
                  key={idx}
                  onClick={onItemClick ? () => onItemClick(item) : undefined}
                  className={`relative rounded-lg px-3 py-2 flex items-center justify-between gap-3 text-xs transition-colors overflow-hidden ${
                    onItemClick ? 'cursor-pointer' : ''
                  } ${
                    selected
                      ? 'bg-indigo-50 border border-indigo-200'
                      : 'hover:bg-slate-50 border border-transparent'
                  }`}
                >
                  {/* Subtle relative proportion bar */}
                  <div
                    className={`absolute inset-y-0 left-0 pointer-events-none transition-all duration-300 ${
                      selected ? 'bg-indigo-200/35' : 'bg-indigo-50/80'
                    }`}
                    style={{ width: `${barPct}%` }}
                  />

                  <div className="relative z-10 min-w-0 flex-1 font-medium text-slate-700 truncate">
                    {renderLabel(item)}
                  </div>

                  <div className="relative z-10 flex items-center gap-6 font-mono tabular-nums shrink-0">
                    {formatSecondary && (
                      <span className="text-slate-500 font-semibold">{formatSecondary(item)}</span>
                    )}
                    <span className="text-slate-900 font-bold">{formatPrimary(item)}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Interactive Enterprise Trend Chart (Hourly or Daily) ─────────────────── */
function VisitorTrendChart({ data = [], isHourly = false, loading = false }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (loading) {
    return (
      <div className="h-64 flex items-end gap-3 pt-8 pb-2">
        {[40, 65, 50, 85, 60, 75, 95].map((h, i) => (
          <div key={i} className="flex-1 bg-slate-100 rounded-t-md animate-pulse" style={{ height: `${h}%` }} />
        ))}
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="py-14 flex flex-col items-center justify-center text-slate-400 text-sm gap-2">
        <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
          <BarChart3 className="w-5 h-5" />
        </div>
        <span className="text-xs font-medium text-slate-500">
          No visitor trajectory data recorded in this timeframe yet.
        </span>
      </div>
    );
  }

  const maxMetric = Math.max(...data.map((d) => Math.max(d.pageviews || 0, d.visitors || 0)), 10);
  const activeBucket = hoveredIdx !== null ? data[hoveredIdx] : data[data.length - 1];

  return (
    <div className="space-y-4">
      {/* Top Legend + Active Point Inspector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="inline-flex items-center gap-2 text-slate-500 font-medium">
          <span className="badge badge-indigo">
            {isHourly ? 'Hourly (IST UTC+5:30)' : 'Daily Breakdown'}
          </span>
          {activeBucket && (
            <span className="text-xs text-slate-600 font-mono">
              <strong className="text-slate-900">{activeBucket.label}</strong>
              {activeBucket.date ? ` (${activeBucket.date})` : ''}
              {' · '}
              <span className="text-indigo-600 font-semibold">{activeBucket.visitors ?? 0} visitors</span>
              {' · '}
              <span className="text-cyan-700 font-semibold">{activeBucket.pageviews ?? 0} views</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs font-semibold">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600 inline-block" />
            <span className="text-slate-600">Unique Visitors</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-cyan-500 inline-block" />
            <span className="text-slate-600">Pageviews</span>
          </div>
        </div>
      </div>

      {/* Chart Canvas with Horizontal Reference Gridlines */}
      <div className="relative h-60 pt-4 pb-1 flex flex-col justify-end">
        {/* Background Gridlines */}
        <div className="absolute inset-x-0 top-4 bottom-7 flex flex-col justify-between pointer-events-none">
          {[100, 75, 50, 25, 0].map((tick) => {
            const val = Math.round((maxMetric * tick) / 100);
            return (
              <div key={tick} className="w-full flex items-center gap-2">
                <span className="w-8 text-right text-[10px] font-mono text-slate-400 tabular-nums shrink-0">
                  {val}
                </span>
                <div className="flex-1 border-b border-dashed border-slate-200/80" />
              </div>
            );
          })}
        </div>

        {/* Columns */}
        <div className="relative z-10 pl-10 flex items-end gap-1.5 md:gap-2.5 h-full overflow-x-auto pb-1">
          {data.map((bucket, idx) => {
            const visitorHeight = Math.max(4, ((bucket.visitors || 0) / maxMetric) * 100);
            const viewsHeight = Math.max(4, ((bucket.pageviews || 0) / maxMetric) * 100);
            const isHighlighted = hoveredIdx === idx || (hoveredIdx === null && idx === data.length - 1);

            return (
              <div
                key={bucket.date || bucket.label || idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="flex-1 min-w-[26px] flex flex-col items-center h-full justify-end cursor-pointer group"
              >
                <div
                  className={`w-full flex items-end justify-center gap-1 h-[calc(100%-24px)] px-0.5 rounded-t-md transition-colors ${
                    isHighlighted ? 'bg-indigo-50/70' : ''
                  }`}
                >
                  {/* Visitors Bar */}
                  <div
                    className={`w-full max-w-[14px] rounded-t-sm transition-all duration-300 ${
                      isHighlighted
                        ? 'bg-gradient-to-t from-indigo-600 to-indigo-400 shadow-xs'
                        : 'bg-indigo-500/85 group-hover:bg-indigo-600'
                    }`}
                    style={{ height: `${visitorHeight}%` }}
                  />
                  {/* Pageviews Bar */}
                  <div
                    className={`w-full max-w-[14px] rounded-t-sm transition-all duration-300 ${
                      isHighlighted
                        ? 'bg-gradient-to-t from-cyan-500 to-teal-300'
                        : 'bg-cyan-400/75 group-hover:bg-cyan-500'
                    }`}
                    style={{ height: `${viewsHeight}%` }}
                  />
                </div>

                <span
                  className={`text-[10px] mt-1.5 font-mono truncate w-full text-center ${
                    isHighlighted ? 'text-indigo-600 font-bold' : 'text-slate-500'
                  }`}
                >
                  {bucket.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function VisitorAnalytics() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Filters State
  const [selectedChannel, setSelectedChannel] = useState('all');
  const [selectedTimeframe, setSelectedTimeframe] = useState('7d');
  const [selectedCountry, setSelectedCountry] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [countrySearch, setCountrySearch] = useState('');
  const [hideUnknown, setHideUnknown] = useState(false);

  // Tab selections for modular telemetry panes
  const [pagesTab, setPagesTab] = useState('pages');
  const [sourcesTab, setSourcesTab] = useState('referrers');
  const [devicesTab, setDevicesTab] = useState('devices');

  const [data, setData] = useState({
    timeframe: { key: '7d', label: 'Last 7 Days', isHourly: false },
    summary: {
      active: { visitors: 0, pageviews: 0 },
      today: { visitors: 0, pageviews: 0, date: '' },
      yesterday: { visitors: 0, pageviews: 0, date: '' },
      growth: { visitorsPercent: 0, pageviewsPercent: 0, isVisitorPositive: true, isPageviewPositive: true },
      totalAllTimePageviews: 0,
      consentRate: 100,
    },
    trend: [],
    topCountries: [],
    topPages: [],
    topReferrers: [],
    deviceBreakdown: [],
    pages: [],
    routes: [],
    hostnames: [],
    referrers: [],
    utmParameters: [],
    devices: [],
    browsers: [],
    operatingSystems: [],
    events: [],
    flags: [],
  });

  const loadData = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    setError(null);
    try {
      const params = {
        channel: selectedChannel,
        timeframe: selectedTimeframe,
        country: selectedCountry,
      };

      if (selectedTimeframe === 'custom' && startDate && endDate) {
        params.startDate = startDate;
        params.endDate = endDate;
      }

      const res = await api.getVisitorAnalytics(params);
      if (res) {
        setData(res);
      }
    } catch (err) {
      console.error('Failed to load visitor analytics:', err);
      setError(err.message || 'Failed to load visitor analytics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedChannel, selectedTimeframe, selectedCountry, startDate, endDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const summary = data.summary || {};
  const active = summary.active || { visitors: 0, pageviews: 0 };
  const today = summary.today || {};
  const yesterday = summary.yesterday || {};
  const growth = summary.growth || {};

  const filteredCountries = useMemo(() => {
    return (data.topCountries || []).filter((c) => {
      if (hideUnknown && (c.countryCode === 'Unknown' || c.country === 'Unknown')) return false;
      if (!countrySearch) return true;
      const s = countrySearch.toLowerCase();
      return (c.country || '').toLowerCase().includes(s) || (c.countryCode || '').toLowerCase().includes(s);
    });
  }, [data.topCountries, hideUnknown, countrySearch]);

  const activePagesItems =
    pagesTab === 'pages'
      ? data.pages || data.topPages || []
      : pagesTab === 'routes'
      ? data.routes || []
      : data.hostnames || [];

  const activeSourcesItems =
    sourcesTab === 'referrers'
      ? data.referrers || data.topReferrers || []
      : data.utmParameters || [];

  const activeDeviceItems =
    devicesTab === 'devices'
      ? data.devices || []
      : data.browsers || [];

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* ── Clean Single-Row Enterprise Page Header ─────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200/80 text-indigo-600 flex items-center justify-center shrink-0">
                <Activity className="w-5 h-5" />
              </span>
              <span>Visitor Traffic &amp; Geography Analytics</span>
            </h1>
            <span className="badge badge-emerald">
              <ShieldCheck className="w-3 h-3" />
              DPDP &amp; GDPR Cookieless
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Audience telemetry, regional traffic breakdown, acquisition sources, and pageview performance across properties.
          </p>
        </div>

        {/* Site Switcher + Refresh Action Bar */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1 shadow-2xs">
            {SITE_OPTIONS.map((site) => (
              <button
                key={site.key}
                type="button"
                onClick={() => setSelectedChannel(site.key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  selectedChannel === site.key
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {site.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setRefreshing(true);
              loadData(true);
            }}
            disabled={refreshing}
            className="btn-secondary text-xs whitespace-nowrap"
            title="Refresh Visitor Stats"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* ── Unified Timeframe & Filter Toolbar ─────────────────────────────── */}
      <div className="card-enterprise p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider shrink-0">
            <Clock className="w-4 h-4 text-indigo-600" />
            <span>Timeframe</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {TIMEFRAME_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSelectedTimeframe(opt.key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  selectedTimeframe === opt.key
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200/80 text-slate-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Date Range Picker */}
        {selectedTimeframe === 'custom' && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-slate-600">Date Window:</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="input-field py-1.5 px-3 text-xs w-auto"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="input-field py-1.5 px-3 text-xs w-auto"
              />
              <button
                type="button"
                onClick={() => loadData()}
                disabled={!startDate || !endDate}
                className="btn-primary py-1.5 px-3.5 text-xs"
              >
                Apply Range
              </button>
            </div>
          </div>
        )}

        {/* Active Country Filter Pill */}
        {selectedCountry !== 'all' && (
          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-600">
              <Filter className="w-3.5 h-3.5 text-indigo-600" />
              <span>Active country filter:</span>
              <span className="badge badge-indigo">
                <span>{getFlagEmoji(selectedCountry)}</span>
                <span>{selectedCountry}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedCountry('all')}
              className="btn-danger py-1 px-2.5 text-[11px]"
            >
              <X className="w-3 h-3" />
              <span>Clear Filter</span>
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-sm flex items-center justify-between gap-3">
          <span className="font-medium">{error}</span>
          <button type="button" onClick={() => loadData()} className="btn-secondary py-1.5 px-3 text-xs">
            Retry
          </button>
        </div>
      )}

      {/* ── 4 Balanced Executive KPI Cards ──────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Selected Timeframe Visitors */}
        <div className="card-enterprise p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Period Visitors
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            {loading ? (
              <div className="h-8 w-20 bg-slate-100 rounded-md animate-pulse" />
            ) : (
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {active.visitors ?? 0}
              </span>
            )}
            <span className="badge badge-indigo tabular-nums">
              {active.pageviews ?? 0} views
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5 truncate">
            Window: {data.timeframe?.label || 'Selected Period'}
          </p>
        </div>

        {/* Card 2: Visitors Today & Delta */}
        <div className="card-enterprise p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Visitors Today
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            {loading ? (
              <div className="h-8 w-20 bg-slate-100 rounded-md animate-pulse" />
            ) : (
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {today.visitors ?? 0}
              </span>
            )}
            <span className={`badge ${growth.isVisitorPositive ? 'badge-emerald' : 'badge-rose'} tabular-nums`}>
              {growth.isVisitorPositive ? (
                <TrendingUp className="w-3 h-3" />
              ) : (
                <TrendingDown className="w-3 h-3" />
              )}
              {growth.visitorsPercent > 0 ? `+${growth.visitorsPercent}%` : `${growth.visitorsPercent ?? 0}%`}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            {today.pageviews ?? 0} views today &bull; {yesterday.visitors ?? 0} yesterday
          </p>
        </div>

        {/* Card 3: Yesterday Baseline */}
        <div className="card-enterprise p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Visitors Yesterday
            </span>
            <div className="w-9 h-9 rounded-xl bg-cyan-50 text-cyan-600 border border-cyan-100 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            {loading ? (
              <div className="h-8 w-20 bg-slate-100 rounded-md animate-pulse" />
            ) : (
              <span className="text-2xl font-bold text-slate-900 tabular-nums">
                {yesterday.visitors ?? 0}
              </span>
            )}
            <span className="badge badge-cyan tabular-nums">
              {yesterday.pageviews ?? 0} views
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            Previous 24h traffic baseline
          </p>
        </div>

        {/* Card 4: Privacy & Consent Rate */}
        <div className="card-enterprise p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Privacy &amp; Consent
            </span>
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 border border-purple-100 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {summary.consentRate ?? 100}%
            </span>
            <span className="badge badge-emerald">
              <CheckCircle2 className="w-3 h-3" />
              Zero PII
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            Cookieless telemetry &bull; 90-day auto purge
          </p>
        </div>
      </div>

      {/* ── Traffic Trajectory Bar Chart ─────────────────────────────────────── */}
      <div className="card-enterprise p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Traffic Trajectory &bull; {data.timeframe?.label || 'Selected Period'}
              </h2>
              <p className="text-xs text-slate-500">
                {data.timeframe?.isHourly
                  ? 'Hour-by-hour visitor & pageview activity buckets'
                  : 'Day-by-day visitor & pageview activity buckets'}
              </p>
            </div>
          </div>
          <span className="badge badge-slate font-mono tabular-nums self-start sm:self-auto">
            Total Views: {active.pageviews ?? 0}
          </span>
        </div>

        <VisitorTrendChart
          data={data.trend}
          isHourly={Boolean(data.timeframe?.isHourly)}
          loading={loading}
        />
      </div>

      {/* ── Modular Edge Telemetry Panes (Light Enterprise Theme) ──────────── */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-600" />
              <span>Audience &amp; Acquisition Breakdown</span>
            </h2>
            <p className="text-xs text-slate-500">
              Switch tabs to inspect URLs, route templates, referrers, UTM campaigns, devices, browsers, events, and flags.
            </p>
          </div>
        </div>

        {/* Row 1: Pages/Routes/Hostnames & Referrers/UTM */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <TelemetryRankCard
            tabs={[
              { key: 'pages', label: 'Pages' },
              { key: 'routes', label: 'Routes' },
              { key: 'hostnames', label: 'Hostnames' },
            ]}
            activeTab={pagesTab}
            onTabChange={setPagesTab}
            metricLabel="Visitors"
            items={activePagesItems}
            loading={loading}
            emptyIcon={Layers}
            emptyMessage={`No ${pagesTab} recorded in this period.`}
            renderLabel={(item) => (
              <span className="font-mono text-slate-700" title={item.path || item.route || item.hostname}>
                {item.path || item.route || item.hostname}
              </span>
            )}
          />

          <TelemetryRankCard
            tabs={[
              { key: 'referrers', label: 'Referrers' },
              { key: 'utm', label: 'UTM Parameters' },
            ]}
            activeTab={sourcesTab}
            onTabChange={setSourcesTab}
            metricLabel="Visitors"
            items={activeSourcesItems}
            loading={loading}
            emptyIcon={Compass}
            emptyMessage={sourcesTab === 'utm' ? 'No UTM campaign tags captured yet.' : 'No external referrers logged yet.'}
            renderLabel={(item) => (
              <span className="text-slate-700" title={item.referrer || item.utm}>
                {item.referrer || item.utm}
              </span>
            )}
          />
        </div>

        {/* Row 2: Countries Snapshot | Devices/Browsers | Operating Systems */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <TelemetryRankCard
            title="Top Countries"
            metricLabel="Share"
            items={data.topCountries || []}
            loading={loading}
            emptyIcon={Globe}
            emptyMessage="No country telemetry yet."
            valueKeyForBar="percentage"
            getValue={(c) => c.percentage ?? 0}
            formatPrimary={(c) => `${c.percentage ?? 0}%`}
            isItemSelected={(c) => selectedCountry === c.countryCode}
            onItemClick={(c) =>
              setSelectedCountry(selectedCountry === c.countryCode ? 'all' : c.countryCode)
            }
            renderLabel={(c) => (
              <div className="flex items-center gap-2">
                <span className="text-base leading-none">{getFlagEmoji(c.countryCode)}</span>
                <span className="truncate font-semibold text-slate-800">
                  {c.countryCode === 'Unknown' ? 'Direct / Local Test' : c.country}
                </span>
              </div>
            )}
          />

          <TelemetryRankCard
            tabs={[
              { key: 'devices', label: 'Devices' },
              { key: 'browsers', label: 'Browsers' },
            ]}
            activeTab={devicesTab}
            onTabChange={setDevicesTab}
            metricLabel="Share"
            items={activeDeviceItems}
            loading={loading}
            emptyIcon={Monitor}
            emptyMessage={`No ${devicesTab} telemetry yet.`}
            valueKeyForBar="percentage"
            getValue={(item) => item.percentage ?? 0}
            formatPrimary={(item) => `${item.percentage ?? 0}%`}
            renderLabel={(item) => {
              const label = item.name || 'Desktop';
              const lower = String(label).toLowerCase();
              const Icon =
                devicesTab === 'devices'
                  ? lower === 'mobile'
                    ? Smartphone
                    : lower === 'tablet'
                    ? Tablet
                    : Monitor
                  : Globe;
              return (
                <div className="flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="capitalize text-slate-800">{label}</span>
                </div>
              );
            }}
          />

          <TelemetryRankCard
            title="Operating Systems"
            metricLabel="Share"
            items={data.operatingSystems || []}
            loading={loading}
            emptyIcon={Monitor}
            emptyMessage="No OS telemetry yet."
            valueKeyForBar="percentage"
            getValue={(item) => item.percentage ?? 0}
            formatPrimary={(item) => `${item.percentage ?? 0}%`}
            renderLabel={(item) => <span className="text-slate-800">{item.name}</span>}
          />
        </div>

        {/* Row 3: Custom Events & Feature Flags */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TelemetryRankCard
            title="Tracked Custom Events"
            secondaryMetricLabel="Visitors"
            metricLabel="Total"
            items={data.events || []}
            loading={loading}
            emptyIcon={Zap}
            emptyMessage="No custom interaction events recorded yet."
            getValue={(ev) => ev.total ?? ev.visitors ?? 0}
            formatSecondary={(ev) => ev.visitors ?? 0}
            formatPrimary={(ev) => ev.total ?? 0}
            renderLabel={(ev) => <span className="font-mono text-slate-800">{ev.name}</span>}
          />

          <TelemetryRankCard
            title="Feature Flags & Variants"
            secondaryMetricLabel="Visitors"
            metricLabel="Total"
            items={data.flags || []}
            loading={loading}
            emptyIcon={ToggleLeft}
            emptyMessage="No feature flag exposures recorded yet."
            getValue={(fl) => fl.total ?? fl.visitors ?? 0}
            formatSecondary={(fl) => fl.visitors ?? 0}
            formatPrimary={(fl) => fl.total ?? 0}
            renderLabel={(fl) => <span className="font-mono text-slate-800">{fl.name}</span>}
          />
        </div>
      </div>

      {/* ── Detailed Two-Column Tables: Geography & Most Visited Pages ──────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Country Demographics Table */}
        <div className="card-enterprise overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-indigo-600" />
                  <span>Geographic Distribution</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any row to filter all charts &amp; metrics for that country.
                </p>
              </div>
              {selectedCountry !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCountry('all')}
                  className="btn-secondary py-1 px-2.5 text-xs"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search country or ISO code..."
                  value={countrySearch}
                  onChange={(e) => setCountrySearch(e.target.value)}
                  className="input-field py-1.5 pl-9 pr-3 text-xs"
                />
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={hideUnknown}
                  onChange={(e) => setHideUnknown(e.target.checked)}
                  className="w-4 h-4 rounded accent-indigo-600 cursor-pointer"
                />
                <span>Hide Local/Unknown</span>
              </label>
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="table-enterprise">
              <thead>
                <tr>
                  <th>Country</th>
                  <th className="text-right">Visitors</th>
                  <th className="text-right">Views</th>
                  <th className="text-right">Share</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="4" className="text-center py-8 text-slate-400 text-xs">
                      Loading country metrics...
                    </td>
                  </tr>
                ) : filteredCountries.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="text-center py-8 text-slate-400 text-xs">
                      No matching country telemetry found in this timeframe.
                    </td>
                  </tr>
                ) : (
                  filteredCountries.map((c) => {
                    const isSelected = selectedCountry === c.countryCode;
                    return (
                      <tr
                        key={c.countryCode}
                        onClick={() => setSelectedCountry(isSelected ? 'all' : c.countryCode)}
                        className={`cursor-pointer ${isSelected ? 'bg-indigo-50/80' : ''}`}
                        title={`Click to filter by ${c.country}`}
                      >
                        <td className="font-semibold text-slate-800">
                          <div className="flex items-center gap-2">
                            <span className="text-base leading-none">{getFlagEmoji(c.countryCode)}</span>
                            <span className="truncate max-w-[150px]">
                              {c.countryCode === 'Unknown' ? 'Direct / Local Test' : c.country}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono">
                              ({c.countryCode === 'Unknown' ? 'Local' : c.countryCode})
                            </span>
                            {isSelected && <span className="badge badge-indigo">Filtered</span>}
                          </div>
                        </td>
                        <td className="text-right font-mono font-bold text-indigo-600 tabular-nums">
                          {c.visitors}
                        </td>
                        <td className="text-right font-mono font-semibold text-slate-600 tabular-nums">
                          {c.views}
                        </td>
                        <td className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden hidden sm:block">
                              <div
                                className="h-full bg-indigo-600 rounded-full"
                                style={{ width: `${Math.min(100, Math.max(4, c.percentage))}%` }}
                              />
                            </div>
                            <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                              {c.percentage}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* 2. Most Visited Pages Table */}
        <div className="card-enterprise overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              <span>Most Visited Pages &bull; {data.timeframe?.label || 'Selected'}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Top accessed URL paths ordered by visitor volume.
            </p>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="table-enterprise">
              <thead>
                <tr>
                  <th>URL Path</th>
                  <th className="text-right">Visitors</th>
                  <th className="text-right">Pageviews</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="3" className="text-center py-8 text-slate-400 text-xs">
                      Loading pageviews...
                    </td>
                  </tr>
                ) : !data.topPages || data.topPages.length === 0 ? (
                  <tr>
                    <td colSpan="3" className="text-center py-8 text-slate-400 text-xs">
                      No pageviews logged for this timeframe yet.
                    </td>
                  </tr>
                ) : (
                  data.topPages.map((page, i) => (
                    <tr key={page.path || i}>
                      <td>
                        <div className="flex items-center gap-2 font-mono text-xs font-semibold text-slate-800">
                          <span className="text-slate-400 w-5">{i + 1}.</span>
                          <span className="truncate max-w-[230px] md:max-w-xs" title={page.path}>
                            {page.path}
                          </span>
                        </div>
                      </td>
                      <td className="text-right font-mono font-bold text-indigo-600 tabular-nums">
                        {page.visitors}
                      </td>
                      <td className="text-right font-mono font-semibold text-slate-600 tabular-nums">
                        {page.views}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── External Analytics Hub (Unified Light Enterprise Surface) ────────── */}
      <div className="card-enterprise p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Integrated Third-Party Analytics Consoles
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Quick links to companion edge telemetry dashboards across Google Analytics 4, Cloudflare, and Vercel.
            </p>
          </div>
          <span className="badge badge-indigo self-start sm:self-auto">
            <ShieldCheck className="w-3 h-3" />
            All Active
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* GA4 */}
          <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 flex flex-col justify-between gap-3 hover:bg-white hover:border-indigo-200 transition-all">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">Google Analytics 4</span>
                <span className="badge badge-emerald">Connected</span>
              </div>
              <div className="text-xs font-mono text-slate-600">
                ID: <strong className="text-indigo-700">G-RN6FQWDQ6M</strong>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Google Consent Mode v2 active. Tracks funnel conversions, pageviews, and acquisition channels.
              </p>
            </div>
            <a
              href="https://analytics.google.com/analytics/web/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary text-xs w-full py-2"
            >
              <span>Open GA4 Console</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Cloudflare */}
          <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 flex flex-col justify-between gap-3 hover:bg-white hover:border-cyan-200 transition-all">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">Cloudflare Web Analytics</span>
                <span className="badge badge-cyan">Cookieless</span>
              </div>
              <div className="text-xs font-mono text-slate-600 truncate" title="e68d0475ffde4e0ba1f1c7e1250d9e69">
                Token: <strong className="text-slate-800">e68d0475ff...</strong>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Edge-level performance, Core Web Vitals, and aggregate privacy-preserving browser telemetry.
              </p>
            </div>
            <a
              href="https://dash.cloudflare.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary text-xs w-full py-2"
            >
              <span>Open Cloudflare Dash</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Vercel */}
          <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 flex flex-col justify-between gap-3 hover:bg-white hover:border-indigo-200 transition-all">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">Vercel Web Analytics</span>
                <span className="badge badge-indigo">Active</span>
              </div>
              <div className="text-xs font-mono text-slate-600">
                Module: <strong className="text-slate-800">@vercel/analytics</strong>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Real-time serverless telemetry, deployment speed insights, and funnel event tracking.
              </p>
            </div>
            <a
              href="https://vercel.com/dashboard"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary text-xs w-full py-2"
            >
              <span>Open Vercel Dash</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
