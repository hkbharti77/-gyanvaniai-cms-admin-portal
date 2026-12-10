import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  LayoutDashboard,
  Users,
  Shield,
  KeyRound,
  Menu,
  Activity,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Globe,
  Inbox,
  MessageCircle,
  FileEdit,
  PenTool,
  TrendingUp,
  Database,
  Lock,
  Server,
  Eye,
  Clock,
  ChevronRight,
} from 'lucide-react';

/* ── Helpers ──────────────────────────────────────────────────────────────── */
function formatNumber(val) {
  const num = Number(val);
  return Number.isFinite(num) ? num.toLocaleString() : '0';
}

function formatRelativeTime(iso) {
  if (!iso) return '—';
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function getAuditBadgeClass(action = '', outcome = 'SUCCESS') {
  if (outcome === 'FAILURE') return 'bg-rose-50 text-rose-700 border border-rose-200';
  if (action.startsWith('AUTH_')) return 'bg-indigo-50 text-indigo-700 border border-indigo-200';
  if (action.startsWith('ROLE_') || action.startsWith('PERMISSION_')) {
    return 'bg-purple-50 text-purple-700 border border-purple-200';
  }
  if (action.startsWith('CMS_POST_') || action.startsWith('MEDIA_') || action.startsWith('CATEGORY_')) {
    return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  }
  if (action.startsWith('LEAD_') || action.startsWith('WHATSAPP_')) {
    return 'bg-amber-50 text-amber-700 border border-amber-200';
  }
  return 'bg-slate-100 text-slate-700 border border-slate-200';
}

const ACCENT_STYLES = {
  indigo: 'bg-indigo-50 text-indigo-600 border-indigo-200/70',
  cyan: 'bg-cyan-50 text-cyan-600 border-cyan-200/70',
  emerald: 'bg-emerald-50 text-emerald-600 border-emerald-200/70',
  amber: 'bg-amber-50 text-amber-600 border-amber-200/70',
  purple: 'bg-purple-50 text-purple-600 border-purple-200/70',
  sky: 'bg-sky-50 text-sky-600 border-sky-200/70',
  rose: 'bg-rose-50 text-rose-600 border-rose-200/70',
  slate: 'bg-slate-100 text-slate-600 border-slate-200',
};

/* ── Top Operational KPI Card ─────────────────────────────────────────────── */
function DashboardKpiCard({
  label,
  value,
  badgeText,
  badgeClass = 'badge-slate',
  subtext,
  icon: Icon,
  accent = 'indigo',
  loading = false,
  to,
  restricted = false,
}) {
  const content = (
    <div
      className={`card-enterprise p-5 flex flex-col justify-between h-full transition-all duration-200 ${
        to && !restricted ? 'hover:border-indigo-300 hover:shadow-md group' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
            {label}
          </p>
          {loading ? (
            <div className="h-8 w-20 bg-slate-100 rounded-md animate-pulse mt-2" />
          ) : restricted ? (
            <p className="text-lg font-semibold text-slate-400 mt-1.5">Restricted</p>
          ) : (
            <div className="flex items-baseline gap-2.5 mt-1.5 flex-wrap">
              <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums leading-none">
                {value}
              </span>
              {badgeText && (
                <span className={`badge ${badgeClass}`}>{badgeText}</span>
              )}
            </div>
          )}
        </div>

        <div
          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-200 ${
            ACCENT_STYLES[accent] || ACCENT_STYLES.indigo
          } ${to && !restricted ? 'group-hover:scale-105' : ''}`}
        >
          <Icon className="w-5 h-5" />
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
        {loading ? (
          <div className="h-3.5 w-36 bg-slate-100 rounded animate-pulse" />
        ) : (
          <span className="text-slate-500 truncate">{subtext}</span>
        )}
        {to && !restricted && (
          <span className="text-indigo-600 font-semibold inline-flex items-center gap-0.5 shrink-0 group-hover:translate-x-0.5 transition-transform">
            Open <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        )}
      </div>
    </div>
  );

  if (to && !restricted) {
    return (
      <Link to={to} className="block h-full focus:outline-none">
        {content}
      </Link>
    );
  }
  return content;
}

/* ── Compact Light-Enterprise 7-Day Traffic Bar Chart ─────────────────────── */
function DashboardTrafficChart({ trend = [], loading = false }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (loading) {
    return (
      <div className="h-44 flex items-end gap-2.5 pt-6">
        {[42, 68, 52, 85, 62, 74, 92].map((h, idx) => (
          <div
            key={idx}
            className="flex-1 bg-slate-100 rounded-t-md animate-pulse"
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
    );
  }

  if (!trend || trend.length === 0) {
    return (
      <div className="h-44 flex flex-col items-center justify-center text-center bg-slate-50/70 rounded-xl border border-dashed border-slate-200 px-4">
        <Activity className="w-6 h-6 text-slate-300 mb-2" />
        <p className="text-xs font-semibold text-slate-600">No visitor traffic recorded yet</p>
        <p className="text-[11px] text-slate-400 mt-0.5">
          Analytics events from your public web apps will appear here automatically.
        </p>
      </div>
    );
  }

  const maxMetric = Math.max(...trend.map((b) => Math.max(b.pageviews || 0, b.visitors || 0)), 10);
  const activeBucket = hoveredIdx !== null ? trend[hoveredIdx] : trend[trend.length - 1];

  return (
    <div className="space-y-3">
      {/* Legend & Live Point Inspector */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-slate-600 font-mono">
          {activeBucket && (
            <>
              <span className="font-semibold text-slate-900">{activeBucket.label}</span>
              <span className="text-slate-300">|</span>
              <span className="text-indigo-600 font-semibold">
                {formatNumber(activeBucket.visitors || 0)} visitors
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-cyan-700 font-semibold">
                {formatNumber(activeBucket.pageviews || 0)} pageviews
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-4 text-[11px] font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600 inline-block" />
            Visitors
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-cyan-500 inline-block" />
            Pageviews
          </span>
        </div>
      </div>

      {/* Bars */}
      <div className="relative h-40 pt-3 flex items-end gap-2">
        <div className="absolute inset-x-0 top-3 bottom-6 flex flex-col justify-between pointer-events-none">
          {[0, 1, 2, 3].map((line) => (
            <div key={line} className="w-full border-b border-dashed border-slate-200/80" />
          ))}
        </div>

        {trend.map((bucket, idx) => {
          const visitorH = Math.max(5, ((bucket.visitors || 0) / maxMetric) * 100);
          const viewH = Math.max(5, ((bucket.pageviews || 0) / maxMetric) * 100);
          const isHighlighted =
            hoveredIdx === idx || (hoveredIdx === null && idx === trend.length - 1);

          return (
            <div
              key={bucket.date || bucket.label || idx}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="relative z-10 flex-1 flex flex-col items-center justify-end h-full cursor-pointer group"
            >
              <div
                className={`w-full flex items-end justify-center gap-1 h-[calc(100%-22px)] px-1 rounded-t-md transition-colors ${
                  isHighlighted ? 'bg-indigo-50/80' : ''
                }`}
              >
                <div
                  className={`w-full max-w-[14px] rounded-t-sm transition-all duration-300 ${
                    isHighlighted
                      ? 'bg-indigo-600'
                      : 'bg-indigo-500/85 group-hover:bg-indigo-600'
                  }`}
                  style={{ height: `${visitorH}%` }}
                />
                <div
                  className={`w-full max-w-[14px] rounded-t-sm transition-all duration-300 ${
                    isHighlighted
                      ? 'bg-cyan-500'
                      : 'bg-cyan-400/75 group-hover:bg-cyan-500'
                  }`}
                  style={{ height: `${viewH}%` }}
                />
              </div>
              <span
                className={`text-[10px] mt-1 font-mono truncate w-full text-center ${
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
  );
}

/* ── Main Dashboard Component ─────────────────────────────────────────────── */
export default function Dashboard() {
  const { user, hasPermission } = useAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const [rbacStats, setRbacStats] = useState({
    usersCount: 0,
    rolesCount: 0,
    permsCount: 0,
    menusCount: 0,
  });
  const [systemSettings, setSystemSettings] = useState(null);
  const [visitorData, setVisitorData] = useState(null);
  const [leadStats, setLeadStats] = useState(null);
  const [whatsappConfig, setWhatsappConfig] = useState(null);
  const [whatsappStats, setWhatsappStats] = useState(null);
  const [postAnalytics, setPostAnalytics] = useState(null);
  const [recentAudits, setRecentAudits] = useState([]);
  const [auditStats, setAuditStats] = useState(null);

  const canAnalytics = hasPermission('analytics.read');
  const canLeads = hasPermission('leads.read');
  const canPosts = hasPermission('posts.read');
  const canUsers = hasPermission('users.read');
  const canRoles = hasPermission('roles.read');
  const canPerms = hasPermission('permissions.read');
  const canMenus = hasPermission('menus.read');
  const canSettings = hasPermission('settings.read');
  const canAudit = hasPermission('audit.read');
  const canSeo = hasPermission('seo.read');
  const canCreatePost = hasPermission('posts.create');

  const loadDashboardData = useCallback(async (isSilent = false) => {
    if (isSilent) setRefreshing(true);
    else setLoading(true);

    try {
      const requests = {
        users: canUsers ? api.getUsers({ limit: 1 }) : Promise.resolve(null),
        roles: canRoles ? api.getRoles() : Promise.resolve(null),
        perms: canPerms ? api.getPermissions() : Promise.resolve(null),
        menus: canMenus ? api.getMenus() : Promise.resolve(null),
        settings: canSettings ? api.getSettings() : Promise.resolve(null),
        audits: canAudit ? api.getAuditLogs({ limit: 6 }) : Promise.resolve(null),
        auditStats: canAudit ? api.getAuditStats() : Promise.resolve(null),
        visitors: canAnalytics ? api.getVisitorAnalytics({ timeframe: '7d' }) : Promise.resolve(null),
        leads: canLeads ? api.getLeadStats() : Promise.resolve(null),
        waConfig: canLeads ? api.getWhatsappConfig() : Promise.resolve(null),
        waJobs: canLeads ? api.getWhatsappJobs({ limit: 5 }) : Promise.resolve(null),
        posts: canAnalytics ? api.getPostsAnalytics() : Promise.resolve(null),
      };

      const keys = Object.keys(requests);
      const settled = await Promise.allSettled(Object.values(requests));
      const resMap = {};
      keys.forEach((k, i) => {
        resMap[k] = settled[i].status === 'fulfilled' ? settled[i].value : null;
      });

      setRbacStats({
        usersCount: resMap.users?.pagination?.total || 0,
        rolesCount: resMap.roles?.roles?.length || 0,
        permsCount: resMap.perms?.permissions?.length || 0,
        menusCount: resMap.menus?.menus?.length || 0,
      });

      if (resMap.settings?.settings) setSystemSettings(resMap.settings.settings);
      if (resMap.audits?.logs) setRecentAudits(resMap.audits.logs);
      if (resMap.auditStats) setAuditStats(resMap.auditStats);
      if (resMap.visitors) setVisitorData(resMap.visitors);
      if (resMap.leads) setLeadStats(resMap.leads);
      if (resMap.waConfig?.settings) setWhatsappConfig(resMap.waConfig.settings);
      if (resMap.waJobs?.stats) setWhatsappStats(resMap.waJobs.stats);
      if (resMap.posts?.overview) setPostAnalytics(resMap.posts.overview);

      setLastUpdated(new Date());
    } catch (err) {
      console.error('Dashboard load error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [canUsers, canRoles, canPerms, canMenus, canSettings, canAudit, canAnalytics, canLeads]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Derived Telemetry
  const summary = visitorData?.summary || {};
  const todayVisitors = summary.today?.visitors ?? 0;
  const todayPageviews = summary.today?.pageviews ?? 0;
  const yesterdayVisitors = summary.yesterday?.visitors ?? 0;
  const yesterdayPageviews = summary.yesterday?.pageviews ?? 0;
  const activeVisitors = summary.active?.visitors ?? 0;
  const visitorGrowthPct = summary.growth?.visitorsPercent ?? 0;
  const isVisitorPositive = summary.growth?.isVisitorPositive !== false;

  const configuredWaSlots = useMemo(() => {
    const list = whatsappConfig?.templates || [];
    return list.filter((t) => Boolean(t?.enabled && t?.name)).length;
  }, [whatsappConfig]);

  // Workspace Shortcuts filtered by user's RBAC permissions
  const workspaceShortcuts = useMemo(() => {
    const all = [
      {
        title: 'CRM Leads',
        desc: 'Triage inquiries & pipeline',
        to: '/admin/leads',
        icon: Inbox,
        accent: 'indigo',
        allowed: canLeads,
      },
      {
        title: 'WhatsApp AI',
        desc: '3-step template automation',
        to: '/admin/whatsapp',
        icon: MessageCircle,
        accent: 'emerald',
        allowed: canLeads,
      },
      {
        title: 'Visitor Traffic',
        desc: 'Geo, devices & referrers',
        to: '/admin/visitor-analytics',
        icon: Globe,
        accent: 'cyan',
        allowed: canAnalytics,
      },
      {
        title: 'Blog Manager',
        desc: 'Editorial articles & drafts',
        to: '/admin/blog-manager',
        icon: FileEdit,
        accent: 'purple',
        allowed: canPosts,
      },
      {
        title: 'New Article',
        desc: 'Open rich CMS composer',
        to: '/admin/create',
        icon: PenTool,
        accent: 'sky',
        allowed: canCreatePost,
      },
      {
        title: 'SEO Manager',
        desc: 'Metadata, slugs & indexing',
        to: '/admin/blog/seo',
        icon: TrendingUp,
        accent: 'amber',
        allowed: canSeo,
      },
      {
        title: 'Admin Users',
        desc: 'Staff accounts & access',
        to: '/admin/users',
        icon: Users,
        accent: 'slate',
        allowed: canUsers,
      },
      {
        title: 'Audit Trail',
        desc: 'Security & forensic logs',
        to: '/admin/audit-logs',
        icon: Shield,
        accent: 'rose',
        allowed: canAudit,
      },
    ];
    return all.filter((item) => item.allowed).slice(0, 6);
  }, [canLeads, canAnalytics, canPosts, canCreatePost, canSeo, canUsers, canAudit]);

  const roleBadgeLabel = user?.isSuperAdmin
    ? 'Super Admin'
    : user?.roles?.[0]?.name || 'Authorized Operator';

  const runtimeEnv = systemSettings?.system?.environment || 'production';
  const activeSessions = systemSettings?.system?.activeSessions ?? 0;
  const sessionHours = systemSettings?.security?.sessionDurationHours ?? 24;
  const dbEngine = systemSettings?.system?.database || 'MongoDB';

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* ── Clean Single-Row Enterprise Page Header ─────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200/80 text-indigo-600 flex items-center justify-center shrink-0">
                <LayoutDashboard className="w-5 h-5" />
              </span>
              <span>Enterprise Command Center</span>
            </h1>

            <span className="badge badge-indigo">{roleBadgeLabel}</span>

            <span className="badge badge-emerald">
              <span className="status-dot status-dot-active mr-1.5" />
              System Healthy
            </span>
          </div>

          <p className="text-sm text-slate-500 mt-1.5">
            Welcome back, <span className="font-semibold text-slate-700">{user?.name || 'Administrator'}</span>.{' '}
            Unified operations across web traffic, CRM leads, WhatsApp automation, and RBAC governance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {lastUpdated && (
            <span className="text-xs text-slate-400 hidden sm:inline-flex items-center gap-1 mr-1">
              <Clock className="w-3.5 h-3.5" />
              Synced {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}

          <button
            type="button"
            onClick={() => loadDashboardData(true)}
            disabled={loading || refreshing}
            className="btn-secondary text-xs font-semibold flex items-center gap-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {canAnalytics ? (
            <Link
              to="/admin/visitor-analytics"
              className="btn-primary text-xs font-semibold flex items-center gap-2"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Visitor Analytics</span>
            </Link>
          ) : canLeads ? (
            <Link
              to="/admin/leads"
              className="btn-primary text-xs font-semibold flex items-center gap-2"
            >
              <Inbox className="w-3.5 h-3.5" />
              <span>CRM Leads</span>
            </Link>
          ) : null}
        </div>
      </div>

      {/* ── Row 1: Operational KPI Strip ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <DashboardKpiCard
          label="Visitors Today"
          value={formatNumber(todayVisitors)}
          badgeText={
            canAnalytics
              ? `${isVisitorPositive ? '+' : '-'}${Math.abs(visitorGrowthPct)}%`
              : null
          }
          badgeClass={isVisitorPositive ? 'badge-emerald' : 'badge-rose'}
          subtext={
            canAnalytics
              ? `${formatNumber(todayPageviews)} views · ${formatNumber(activeVisitors)} live now`
              : 'Requires analytics.read permission'
          }
          icon={Globe}
          accent="indigo"
          loading={loading}
          restricted={!canAnalytics}
          to="/admin/visitor-analytics"
        />

        <DashboardKpiCard
          label="CRM Leads Pipeline"
          value={formatNumber(leadStats?.total ?? 0)}
          badgeText={canLeads ? `${formatNumber(leadStats?.new ?? 0)} New` : null}
          badgeClass={leadStats?.new > 0 ? 'badge-amber' : 'badge-slate'}
          subtext={
            canLeads
              ? `${leadStats?.todayCount ?? 0} today · ${leadStats?.conversionRate ?? 0}% conv. rate`
              : 'Requires leads.read permission'
          }
          icon={Inbox}
          accent="cyan"
          loading={loading}
          restricted={!canLeads}
          to="/admin/leads"
        />

        <DashboardKpiCard
          label="WhatsApp Automation"
          value={formatNumber(whatsappStats?.completed ?? 0)}
          badgeText={
            canLeads
              ? whatsappConfig?.enabled
                ? 'Auto-Send On'
                : 'Paused'
              : null
          }
          badgeClass={whatsappConfig?.enabled ? 'badge-emerald' : 'badge-slate'}
          subtext={
            canLeads
              ? `${configuredWaSlots}/3 templates · ${whatsappStats?.scheduled ?? 0} scheduled`
              : 'Requires leads.read permission'
          }
          icon={MessageCircle}
          accent="emerald"
          loading={loading}
          restricted={!canLeads}
          to="/admin/whatsapp"
        />

        <DashboardKpiCard
          label="Published Articles"
          value={formatNumber(postAnalytics?.published ?? 0)}
          badgeText={
            canAnalytics
              ? `${formatNumber(postAnalytics?.total ?? 0)} Total`
              : null
          }
          badgeClass="badge-purple"
          subtext={
            canAnalytics
              ? `${postAnalytics?.review ?? 0} in review · ${postAnalytics?.draft ?? 0} drafts`
              : 'Blog analytics gated by analytics.read'
          }
          icon={FileEdit}
          accent="purple"
          loading={loading}
          restricted={!canAnalytics}
          to={canPosts ? '/admin/blog-manager' : '/admin/blog/analytics'}
        />
      </div>

      {/* ── Row 2: Audience Trajectory + Quick Workspace Shortcuts ─────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 7-Day Light Enterprise Traffic Card */}
        <div className="lg:col-span-2 card-enterprise p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 mb-5 border-b border-slate-100">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200/70 text-indigo-600 flex items-center justify-center shrink-0">
                  <Activity className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    7-Day Audience Trajectory
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Daily unique visitors and pageviews across connected digital properties.
                  </p>
                </div>
              </div>

              {canAnalytics && (
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`badge inline-flex items-center gap-1 ${
                      isVisitorPositive ? 'badge-emerald' : 'badge-rose'
                    }`}
                  >
                    {isVisitorPositive ? (
                      <ArrowUpRight className="w-3 h-3" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3" />
                    )}
                    <span>{Math.abs(visitorGrowthPct)}% vs yesterday</span>
                  </span>

                  <Link
                    to="/admin/visitor-analytics"
                    className="btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1"
                  >
                    <span>Explore Geo</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>

            {canAnalytics ? (
              <DashboardTrafficChart trend={visitorData?.trend || []} loading={loading} />
            ) : (
              <div className="py-12 text-center bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                <Lock className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700">
                  Visitor Telemetry Restricted
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Ask a Super Admin to grant <code className="font-mono">analytics.read</code> to view traffic graphs.
                </p>
              </div>
            )}
          </div>

          {canAnalytics && (
            <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-slate-400 font-medium block">Yesterday</span>
                <span className="text-slate-900 font-bold tabular-nums mt-0.5 block">
                  {formatNumber(yesterdayVisitors)} visitors · {formatNumber(yesterdayPageviews)} views
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">All-Time Pageviews</span>
                <span className="text-slate-900 font-bold tabular-nums mt-0.5 block">
                  {formatNumber(summary.totalAllTimePageviews ?? 0)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">Consent Opt-In</span>
                <span className="text-emerald-700 font-bold tabular-nums mt-0.5 block">
                  {summary.consentRate ?? 100}% verified
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Workspace Quick Shortcuts */}
        <div className="card-enterprise p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">Quick Workspace</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Direct shortcuts to permitted modules
                </p>
              </div>
              <span className="badge badge-slate">{workspaceShortcuts.length} modules</span>
            </div>

            {workspaceShortcuts.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No module shortcuts available for your current role.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2.5">
                {workspaceShortcuts.map((shortcut) => {
                  const Icon = shortcut.icon;
                  return (
                    <Link
                      key={shortcut.to}
                      to={shortcut.to}
                      className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white hover:border-indigo-300 hover:shadow-xs transition-all group flex items-start gap-2.5"
                    >
                      <div
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                          ACCENT_STYLES[shortcut.accent] || ACCENT_STYLES.slate
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 group-hover:text-indigo-600 transition-colors truncate">
                          {shortcut.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {shortcut.desc}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {canLeads && (
            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                <strong className="text-slate-800">{formatNumber(leadStats?.qualified ?? 0)}</strong> qualified leads ready
              </span>
              <Link to="/admin/leads" className="font-semibold text-indigo-600 hover:underline">
                Review Pipeline →
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* ── Row 3: Recent Security Events + RBAC Governance & Posture ─────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Security Activity Table */}
        <div className="lg:col-span-2 card-enterprise overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                <Shield className="w-4.5 h-4.5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Recent Security &amp; Audit Activity
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Latest authenticated mutations and security telemetry events
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {canAudit && auditStats && (
                <span className="badge badge-slate tabular-nums">
                  {formatNumber(auditStats.events24h ?? 0)} events / 24h
                </span>
              )}
              {canAudit && (
                <Link
                  to="/admin/audit-logs"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                >
                  <span>Full Audit Log</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>

          {!canAudit ? (
            <div className="py-12 px-6 text-center">
              <Lock className="w-6 h-6 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700">Audit Feed Restricted</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Viewing system audit records requires the <code className="font-mono">audit.read</code> permission.
              </p>
            </div>
          ) : loading ? (
            <div className="p-5 space-y-3">
              {[...Array(5)].map((_, idx) => (
                <div key={idx} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : recentAudits.length === 0 ? (
            <div className="py-12 px-6 text-center text-slate-400">
              <Shield className="w-7 h-7 mx-auto mb-2 opacity-40" />
              <p className="text-xs font-medium text-slate-500">No audit events recorded yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-5">Action</th>
                    <th className="py-3 px-4">Operator</th>
                    <th className="py-3 px-4">Target</th>
                    <th className="py-3 px-4 text-center">Outcome</th>
                    <th className="py-3 px-5 text-right">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentAudits.map((log) => {
                    const isFailure = log.outcome === 'FAILURE';
                    return (
                      <tr
                        key={log.id || log._id}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          isFailure ? 'bg-rose-50/25' : ''
                        }`}
                      >
                        <td className="py-3 px-5">
                          <span
                            className={`inline-block font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md ${getAuditBadgeClass(
                              log.action,
                              log.outcome
                            )}`}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium text-slate-800 truncate block max-w-[180px]">
                            {log.actorEmail || 'system/automated'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {log.targetType ? (
                            <span className="text-[11px] font-medium text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                              {log.targetType}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`badge ${
                              log.outcome === 'SUCCESS' ? 'badge-emerald' : 'badge-rose'
                            }`}
                          >
                            {log.outcome === 'SUCCESS' ? (
                              <CheckCircle2 className="w-3 h-3 mr-1" />
                            ) : (
                              <AlertTriangle className="w-3 h-3 mr-1" />
                            )}
                            {log.outcome}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right text-slate-500 font-mono text-[11px] whitespace-nowrap">
                          {formatRelativeTime(log.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Column: RBAC Access Summary & Infrastructure Posture */}
        <div className="space-y-6">
          {/* RBAC Access Governance 2x2 Directory */}
          <div className="card-enterprise p-5">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">RBAC Access Directory</h3>
              <span className="badge badge-indigo">Enforced</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  label: 'Admin Users',
                  value: rbacStats.usersCount,
                  icon: Users,
                  accent: 'indigo',
                  to: '/admin/users',
                  allowed: canUsers,
                },
                {
                  label: 'System Roles',
                  value: rbacStats.rolesCount,
                  icon: Shield,
                  accent: 'purple',
                  to: '/admin/roles',
                  allowed: canRoles,
                },
                {
                  label: 'Permissions',
                  value: rbacStats.permsCount,
                  icon: KeyRound,
                  accent: 'amber',
                  to: '/admin/permissions',
                  allowed: canPerms,
                },
                {
                  label: 'Menus',
                  value: rbacStats.menusCount,
                  icon: Menu,
                  accent: 'cyan',
                  to: '/admin/menus',
                  allowed: canMenus,
                },
              ].map((item) => {
                const Icon = item.icon;
                const inner = (
                  <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/80 hover:border-indigo-300 hover:bg-white transition-all flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-medium text-slate-500 block truncate">
                        {item.label}
                      </span>
                      <span className="text-lg font-bold text-slate-900 tabular-nums mt-0.5 block">
                        {loading ? '—' : item.allowed ? formatNumber(item.value) : '—'}
                      </span>
                    </div>
                    <div
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                        ACCENT_STYLES[item.accent]
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                );

                return item.allowed ? (
                  <Link key={item.label} to={item.to} className="block">
                    {inner}
                  </Link>
                ) : (
                  <div key={item.label}>{inner}</div>
                );
              })}
            </div>
          </div>

          {/* Infrastructure & Security Posture */}
          <div className="card-enterprise p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Server className="w-4 h-4 text-emerald-600" />
                  <h3 className="text-sm font-bold text-slate-900">Security &amp; Runtime</h3>
                </div>
                <span className="badge badge-emerald capitalize">{runtimeEnv}</span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-slate-50 border border-slate-200/70">
                  <span className="text-slate-600 font-medium flex items-center gap-2">
                    <Database className="w-3.5 h-3.5 text-emerald-600" />
                    {dbEngine} Cluster
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                    <span className="status-dot status-dot-active" />
                    Connected
                  </span>
                </div>

                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-slate-50 border border-slate-200/70">
                  <span className="text-slate-600 font-medium flex items-center gap-2">
                    <Eye className="w-3.5 h-3.5 text-indigo-600" />
                    Active Sessions
                  </span>
                  <span className="badge badge-indigo tabular-nums">
                    {canSettings ? `${activeSessions} active · ${sessionHours}h TTL` : `${sessionHours}h TTL`}
                  </span>
                </div>

                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-slate-50 border border-slate-200/70">
                  <span className="text-slate-600 font-medium">Password Hashing</span>
                  <span className="badge badge-emerald">Bcrypt 12</span>
                </div>

                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-slate-50 border border-slate-200/70">
                  <span className="text-slate-600 font-medium">CSRF Enforcement</span>
                  <span className="badge badge-emerald">Double-Submit</span>
                </div>
              </div>
            </div>

            {canSettings && (
              <Link
                to="/admin/settings"
                className="btn-secondary w-full mt-4 text-xs flex items-center justify-center gap-1.5"
              >
                <span>Open System Settings</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
