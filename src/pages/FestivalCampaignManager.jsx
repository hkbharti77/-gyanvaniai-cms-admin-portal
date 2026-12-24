import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import {
  Sparkles,
  Plus,
  Edit3,
  Copy,
  Trash2,
  Pause,
  Play,
  Calendar,
  Globe,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Eye,
  Clock,
  Layers,
  Palette,
  Megaphone,
  Gift,
  Award,
  Check,
  ArrowRight,
  Info,
} from 'lucide-react';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function toISTInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  const pad = (n) => String(n).padStart(2, '0');
  return `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())}T${pad(ist.getUTCHours())}:${pad(ist.getUTCMinutes())}`;
}

function fromISTInput(val) {
  if (!val) return null;
  const trimmed = String(val).trim();
  if (!trimmed) return null;
  const normalized = trimmed.length === 16 ? `${trimmed}:00+05:30` : `${trimmed}+05:30`;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function formatISTDisplay(iso) {
  if (!iso) return 'Open-ended';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function broadcastCampaignUpdate() {
  try {
    if (typeof window !== 'undefined' && window.BroadcastChannel) {
      const ch = new BroadcastChannel('gyanvani_cms_channel');
      ch.postMessage({ type: 'CAMPAIGN_UPDATED', timestamp: Date.now() });
      ch.close();
    }
  } catch {
    /* ignore */
  }
}

const STATUS_BADGES = {
  active: { label: 'Live Now', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  scheduled: { label: 'Scheduled', cls: 'bg-blue-50 text-blue-700 border-blue-200', dot: 'bg-blue-500' },
  paused: { label: 'Paused', cls: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  expired: { label: 'Expired', cls: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400' },
  draft: { label: 'Draft', cls: 'bg-purple-50 text-purple-700 border-purple-200', dot: 'bg-purple-500' },
};

const SITE_LABELS = {
  gyanvaniai: 'GyanVaniAI',
  portfolio: 'Portfolio (hkbharti77)',
};

const PARTICLE_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'gold-sparkles', label: 'Champagne Gold Sparkles' },
  { value: 'confetti', label: 'Subtle Confetti' },
  { value: 'tricolor', label: 'Tricolor Sparkles' },
  { value: 'holi-dots', label: 'Holi Festive Dots' },
  { value: 'diwali-glow', label: 'Diwali Warm Glow' },
];

const EMPTY_FORM = {
  name: '',
  slug: '',
  preset: 'new_year',
  targetSites: ['gyanvaniai'],
  status: 'draft',
  priority: 100,
  startAt: '',
  endAt: '',
  theme: {
    backgroundColor: '#121212',
    cardColor: '#0B1220',
    glowColor: '#2979FF',
    ctaColor: '#00C853',
    accentColor: '#FFD700',
    textColor: '#FFFFFF',
    gradientFrom: '#0B1220',
    gradientTo: '#163A70',
    particleStyle: 'gold-sparkles',
    popupParticles: 'confetti',
  },
  announcement: {
    enabled: true,
    badgeEmoji: '🎉',
    text: '',
    ctaLabel: 'Get Started',
    ctaUrl: '/pricing/starter',
    heightPx: 40,
    dismissible: true,
    showParticles: true,
    showAgainOnRefresh: false,
    showAgainOnReopen: false,
    startAt: '',
    endAt: '',
  },
  popup: {
    enabled: true,
    eyebrow: '✨ Happy New Year 2027!',
    yearDisplay: '2027',
    headline: 'New Year. Smarter Business.',
    body: '',
    subtext: '',
    features: [],
    offerHighlight: '',
    primaryCtaLabel: 'Start Free Trial',
    primaryCtaUrl: '/pricing/starter',
    secondaryCtaLabel: 'Book a Demo',
    secondaryCtaUrl: '#demo-modal',
    signOff: 'With warm wishes from GyanVaniAI Technologies.',
    delayMs: 4000,
    maxWidthPx: 520,
    frequencyHours: 24,
    showOnRefresh: false,
    showOnReopen: false,
    showConfetti: true,
    startAt: '',
    endAt: '',
  },
  heroBadge: {
    enabled: true,
    text: 'Happy New Year',
    year: '2027',
    position: 'hero-pill',
    startAt: '',
    endAt: '',
  },
  heroDecoration: {
    enabled: true,
    style: 'subtle-glow',
  },
};

function buildFormFromPreset(preset) {
  const d = preset.defaults || {};
  const now = new Date();
  const start = new Date(now.getTime() + 60 * 60 * 1000);
  const end = new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000);

  return {
    ...EMPTY_FORM,
    name: d.name || `${preset.label} Campaign`,
    slug: `${preset.id.replace(/_/g, '-')}-${now.getFullYear()}`,
    preset: preset.id,
    targetSites: ['gyanvaniai'],
    status: 'draft',
    priority: 100,
    startAt: toISTInput(start.toISOString()),
    endAt: toISTInput(end.toISOString()),
    theme: { ...EMPTY_FORM.theme, ...(preset.theme || {}) },
    announcement: { ...EMPTY_FORM.announcement, ...(d.announcement || {}), startAt: '', endAt: '' },
    popup: {
      ...EMPTY_FORM.popup,
      ...(d.popup || {}),
      features: Array.isArray(d.popup?.features) ? [...d.popup.features] : [],
      startAt: '',
      endAt: '',
    },
    heroBadge: { ...EMPTY_FORM.heroBadge, ...(d.heroBadge || {}), startAt: '', endAt: '' },
    heroDecoration: { ...EMPTY_FORM.heroDecoration, ...(d.heroDecoration || {}) },
  };
}

function buildFormFromCampaign(c) {
  return {
    id: c.id,
    name: c.name || '',
    slug: c.slug || '',
    preset: c.preset || 'custom',
    targetSites: Array.isArray(c.targetSites) && c.targetSites.length > 0 ? [...c.targetSites] : ['gyanvaniai'],
    status: c.status || 'draft',
    priority: c.priority ?? 10,
    startAt: toISTInput(c.startAt),
    endAt: toISTInput(c.endAt),
    theme: { ...EMPTY_FORM.theme, ...(c.theme || {}) },
    announcement: {
      ...EMPTY_FORM.announcement,
      ...(c.announcement || {}),
      startAt: toISTInput(c.announcement?.startAt),
      endAt: toISTInput(c.announcement?.endAt),
    },
    popup: {
      ...EMPTY_FORM.popup,
      ...(c.popup || {}),
      features: Array.isArray(c.popup?.features) ? [...c.popup.features] : [],
      startAt: toISTInput(c.popup?.startAt),
      endAt: toISTInput(c.popup?.endAt),
    },
    heroBadge: {
      ...EMPTY_FORM.heroBadge,
      ...(c.heroBadge || {}),
      startAt: toISTInput(c.heroBadge?.startAt),
      endAt: toISTInput(c.heroBadge?.endAt),
    },
    heroDecoration: { ...EMPTY_FORM.heroDecoration, ...(c.heroDecoration || {}) },
  };
}

/* ── Live Visual Preview ──────────────────────────────────────────────────── */
function CampaignLivePreview({ form }) {
  const { theme, announcement, popup, heroBadge } = form;
  const barGradient = `linear-gradient(90deg, ${theme.gradientFrom || theme.cardColor} 0%, ${theme.gradientTo || theme.glowColor} 100%)`;

  return (
    <div className="space-y-4">
      <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
        <div className="px-3 py-1.5 bg-slate-800 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-300">
          <span>Top Announcement Bar Preview</span>
          <span>{announcement.enabled ? `${announcement.heightPx}px` : 'Disabled'}</span>
        </div>
        {announcement.enabled ? (
          <div
            className="w-full px-3 flex items-center justify-between gap-2 text-xs relative overflow-hidden"
            style={{
              minHeight: `${Math.max(36, announcement.heightPx)}px`,
              background: barGradient,
              color: theme.textColor,
              borderBottom: `1px solid ${theme.accentColor}33`,
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              {announcement.badgeEmoji && <span className="shrink-0">{announcement.badgeEmoji}</span>}
              <span className="truncate font-medium">{announcement.text || 'Announcement text...'}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {announcement.ctaLabel && (
                <span
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1"
                  style={{ background: theme.ctaColor, color: '#07140D' }}
                >
                  {announcement.ctaLabel} <ArrowRight className="w-3 h-3" />
                </span>
              )}
              {announcement.dismissible && <X className="w-3.5 h-3.5 opacity-70" />}
            </div>
          </div>
        ) : (
          <div className="p-4 text-center text-xs text-slate-400">Announcement bar is turned off</div>
        )}
      </div>

      {/* Hero Badge Preview */}
      <div className="rounded-xl border border-slate-200 bg-slate-950 p-4 flex items-center justify-between gap-3">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Hero Badge Preview</span>
        {heroBadge.enabled ? (
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border"
            style={{
              background: `${theme.cardColor}EE`,
              borderColor: `${theme.accentColor}66`,
              color: theme.textColor,
              boxShadow: `0 0 18px ${theme.glowColor}33`,
            }}
          >
            <Sparkles className="w-3 h-3" style={{ color: theme.accentColor }} />
            <span>{heroBadge.text || 'Festival'}</span>
            {heroBadge.year && (
              <span className="font-bold" style={{ color: theme.accentColor }}>
                {heroBadge.year}
              </span>
            )}
          </span>
        ) : (
          <span className="text-xs text-slate-500">Disabled</span>
        )}
      </div>

      {/* Popup Glassmorphism Preview */}
      <div className="rounded-xl border border-slate-200 bg-slate-950 p-4">
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-3">
          <span>Greeting Popup Preview</span>
          <span>{popup.enabled ? `Delay ${(popup.delayMs / 1000).toFixed(1)}s · Max ${popup.maxWidthPx}px` : 'Disabled'}</span>
        </div>

        {popup.enabled ? (
          <div
            className="relative rounded-2xl p-5 border overflow-hidden mx-auto"
            style={{
              maxWidth: '100%',
              background: `radial-gradient(ellipse 95% 58% at 50% -10%, ${theme.glowColor}38, transparent 62%), radial-gradient(ellipse 70% 42% at 50% 0%, ${theme.accentColor}20, transparent 58%), linear-gradient(165deg, ${theme.cardColor}F7 0%, ${theme.backgroundColor}FC 100%)`,
              borderColor: 'rgba(255,255,255,0.14)',
              boxShadow: `0 22px 52px rgba(0,0,0,0.6), 0 0 40px -12px ${theme.glowColor}44`,
              color: theme.textColor,
            }}
          >
            <div
              className="absolute top-0 left-[12%] right-[12%] h-px"
              style={{ background: `linear-gradient(90deg, transparent, ${theme.accentColor}BB, transparent)` }}
            />
            <div className="absolute top-3 right-3 w-7 h-7 rounded-full bg-white/10 border border-white/15 flex items-center justify-center">
              <X className="w-3.5 h-3.5 text-slate-200" />
            </div>

            {popup.eyebrow && (
              <p
                className="mx-auto w-fit px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border"
                style={{
                  color: '#FDE68A',
                  borderColor: `${theme.accentColor}4D`,
                  backgroundColor: `${theme.accentColor}14`,
                }}
              >
                {popup.eyebrow}
              </p>
            )}
            {popup.yearDisplay && (
              <p
                className="text-4xl font-extrabold text-center tracking-tight mt-2"
                style={{
                  background: `linear-gradient(110deg, #D4AF37, ${theme.accentColor}, #FFFBEB, ${theme.accentColor})`,
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                {popup.yearDisplay}
              </p>
            )}
            <h4
              className="text-base font-bold text-center mt-1.5 tracking-tight"
              style={{ color: theme.textColor || '#FFFFFF' }}
            >
              {popup.headline || 'Headline'}
            </h4>
            <p className="text-[11px] text-slate-300 text-center mt-1.5 leading-relaxed">{popup.body}</p>
            {popup.subtext && (
              <p className="text-[11px] font-semibold text-center mt-1.5 text-blue-300">
                {popup.subtext}
              </p>
            )}

            {Array.isArray(popup.features) && popup.features.length > 0 && (
              <ul className="mt-3 grid grid-cols-2 gap-1.5">
                {popup.features.slice(0, 6).map((f, i, arr) => {
                  const isWide = arr.length > 2 && arr.length % 2 === 1 && i === arr.length - 1;
                  return (
                    <li
                      key={i}
                      className={`text-[10px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-100 ${isWide ? 'col-span-2 justify-center' : ''}`}
                    >
                      <span
                        className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 border"
                        style={{ backgroundColor: `${theme.ctaColor}22`, borderColor: `${theme.ctaColor}55` }}
                      >
                        <Check className="w-2.5 h-2.5 text-emerald-400" />
                      </span>
                      <span className="truncate">{f}</span>
                    </li>
                  );
                })}
              </ul>
            )}

            {popup.offerHighlight && (
              <div className="mt-3 flex items-center gap-2">
                <span className="flex-1 h-px bg-gradient-to-r from-transparent via-amber-400/35 to-transparent" />
                <div
                  className="px-2.5 py-1 rounded-full text-[10px] font-bold border whitespace-nowrap"
                  style={{
                    background: `${theme.accentColor}14`,
                    borderColor: `${theme.accentColor}55`,
                    color: '#FDE68A',
                  }}
                >
                  {popup.offerHighlight}
                </div>
                <span className="flex-1 h-px bg-gradient-to-r from-transparent via-amber-400/35 to-transparent" />
              </div>
            )}

            <div className="mt-3.5 grid grid-cols-2 gap-2">
              {popup.primaryCtaLabel && (
                <span
                  className="h-9 rounded-lg text-[11px] font-bold flex items-center justify-center"
                  style={{
                    background: `linear-gradient(180deg, #22E574 0%, ${theme.ctaColor} 100%)`,
                    color: '#031A0C',
                  }}
                >
                  {popup.primaryCtaLabel}
                </span>
              )}
              {popup.secondaryCtaLabel && (
                <span
                  className="h-9 rounded-lg text-[11px] font-semibold border flex items-center justify-center bg-blue-500/10"
                  style={{ borderColor: `${theme.glowColor}7A`, color: '#F8FAFC' }}
                >
                  {popup.secondaryCtaLabel}
                </span>
              )}
            </div>

            {popup.signOff && (
              <p className="text-[10px] text-slate-400 text-center mt-3">{popup.signOff}</p>
            )}
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-slate-400 rounded-xl border border-dashed border-slate-700">
            Popup is disabled (recommended for Portfolio site).
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Main Page ────────────────────────────────────────────────────────────── */
export default function FestivalCampaignManager() {
  const { hasPermission } = useAuth();
  const canManage =
    hasPermission('campaigns.manage') ||
    hasPermission('landing_page.update') ||
    hasPermission('settings.update');

  const [campaigns, setCampaigns] = useState([]);
  const [presets, setPresets] = useState([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, scheduled: 0, paused: 0, expired: 0, draft: 0 });
  const [istYear, setIstYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [siteFilter, setSiteFilter] = useState('all');
  const [toast, setToast] = useState(null);
  const [error, setError] = useState(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTab, setEditorTab] = useState('basics');
  const [form, setForm] = useState(EMPTY_FORM);
  const [newFeatureText, setNewFeatureText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadCampaigns = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.getCampaigns();
      setCampaigns(data.campaigns || []);
      setPresets(data.presets || []);
      setSummary(data.summary || { total: 0, active: 0, scheduled: 0, paused: 0, expired: 0, draft: 0 });
      if (data.istYear) setIstYear(data.istYear);
    } catch (err) {
      setError(err.message || 'Failed to load festival campaigns.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      if (statusFilter !== 'all' && c.runtimeStatus !== statusFilter) return false;
      if (siteFilter !== 'all' && !c.targetSites?.includes(siteFilter)) return false;
      return true;
    });
  }, [campaigns, statusFilter, siteFilter]);

  const openNewFromPreset = (preset) => {
    setForm(buildFormFromPreset(preset));
    setEditorTab('basics');
    setEditorOpen(true);
  };

  const openEdit = (campaign) => {
    setForm(buildFormFromCampaign(campaign));
    setEditorTab('basics');
    setEditorOpen(true);
  };

  const togglePopupEnabled = (checked) => {
    setForm((prev) => {
      if (!checked) {
        return { ...prev, popup: { ...prev.popup, enabled: false } };
      }
      const isEmpty = !prev.popup?.headline?.trim() && !prev.popup?.body?.trim();
      if (!isEmpty) {
        return { ...prev, popup: { ...prev.popup, enabled: true } };
      }
      const isPortfolioOnly =
        Array.isArray(prev.targetSites) &&
        prev.targetSites.length === 1 &&
        prev.targetSites[0] === 'portfolio';

      if (isPortfolioOnly) {
        return {
          ...prev,
          popup: {
            ...prev.popup,
            enabled: true,
            eyebrow: '✨ Happy New Year 2027',
            yearDisplay: prev.popup?.yearDisplay || '2027',
            headline: 'Wishing You a Remarkable Year Ahead',
            body: 'Thank you for stopping by in 2026. Wishing you, your team, and your family health, clarity, and ambitious builds throughout 2027.',
            subtext: 'Available for select Q1 2027 AI systems & architecture engagements.',
            features: ['Production AI & RAG Systems', 'Sub-500ms Voice Pipelines', 'Distributed Backends'],
            offerHighlight: 'Q1 2027 · Open for Advisory',
            primaryCtaLabel: 'Contact Me',
            primaryCtaUrl: '#contact',
            secondaryCtaLabel: 'View Work',
            secondaryCtaUrl: '#work',
            signOff: 'Warm wishes — Himanshu Bharti (hkbharti77).',
          },
        };
      }

      const preset = presets.find((p) => p.id === prev.preset) || presets[0];
      const d = preset?.defaults?.popup || EMPTY_FORM.popup;
      return {
        ...prev,
        popup: {
          ...prev.popup,
          ...d,
          features: Array.isArray(d.features) ? [...d.features] : [],
          startAt: prev.popup?.startAt || '',
          endAt: prev.popup?.endAt || '',
          enabled: true,
        },
      };
    });
  };

  const applyPresetToPopup = () => {
    setForm((prev) => {
      const isPortfolioOnly =
        Array.isArray(prev.targetSites) &&
        prev.targetSites.length === 1 &&
        prev.targetSites[0] === 'portfolio';
      if (isPortfolioOnly) {
        return {
          ...prev,
          popup: {
            ...prev.popup,
            enabled: true,
            eyebrow: '✨ Happy New Year 2027',
            yearDisplay: '2027',
            headline: 'Wishing You a Remarkable Year Ahead',
            body: 'Thank you for stopping by in 2026. Wishing you, your team, and your family health, clarity, and ambitious builds throughout 2027.',
            subtext: 'Available for select Q1 2027 AI systems & architecture engagements.',
            features: ['Production AI & RAG Systems', 'Sub-500ms Voice Pipelines', 'Distributed Backends'],
            offerHighlight: 'Q1 2027 · Open for Advisory',
            primaryCtaLabel: 'Contact Me',
            primaryCtaUrl: '#contact',
            secondaryCtaLabel: 'View Work',
            secondaryCtaUrl: '#work',
            signOff: 'Warm wishes — Himanshu Bharti (hkbharti77).',
          },
        };
      }
      const preset = presets.find((p) => p.id === prev.preset) || presets[0];
      const d = preset?.defaults?.popup || EMPTY_FORM.popup;
      return {
        ...prev,
        popup: {
          ...prev.popup,
          ...d,
          features: Array.isArray(d.features) ? [...d.features] : [],
          startAt: prev.popup?.startAt || '',
          endAt: prev.popup?.endAt || '',
          enabled: true,
        },
      };
    });
  };

  const updateField = (section, key, value) => {
    if (!section) {
      setForm((prev) => ({ ...prev, [key]: value }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: value,
      },
    }));
  };

  const toggleTargetSite = (site) => {
    setForm((prev) => {
      const exists = prev.targetSites.includes(site);
      let next = exists ? prev.targetSites.filter((s) => s !== site) : [...prev.targetSites, site];
      if (next.length === 0) next = [site];
      return { ...prev, targetSites: next };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        startAt: fromISTInput(form.startAt),
        endAt: fromISTInput(form.endAt),
        announcement: {
          ...form.announcement,
          startAt: fromISTInput(form.announcement.startAt),
          endAt: fromISTInput(form.announcement.endAt),
        },
        popup: {
          ...form.popup,
          startAt: fromISTInput(form.popup.startAt),
          endAt: fromISTInput(form.popup.endAt),
        },
        heroBadge: {
          ...form.heroBadge,
          startAt: fromISTInput(form.heroBadge.startAt),
          endAt: fromISTInput(form.heroBadge.endAt),
        },
      };

      if (form.id) {
        await api.updateCampaign(form.id, payload);
        showToast('Festival campaign updated and synced.');
      } else {
        await api.createCampaign(payload);
        showToast('Festival campaign created successfully.');
      }
      broadcastCampaignUpdate();
      setEditorOpen(false);
      await loadCampaigns();
    } catch (err) {
      showToast(err.message || 'Failed to save campaign.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (campaign) => {
    if (!canManage) return;
    const nextStatus = campaign.status === 'active' ? 'paused' : 'active';
    try {
      await api.updateCampaignStatus(campaign.id, nextStatus);
      broadcastCampaignUpdate();
      showToast(`Campaign ${nextStatus === 'active' ? 'activated' : 'paused'}.`);
      await loadCampaigns();
    } catch (err) {
      showToast(err.message || 'Status update failed.', 'error');
    }
  };

  const handleDuplicate = async (campaign) => {
    if (!canManage) return;
    try {
      await api.duplicateCampaign(campaign.id);
      showToast('Campaign duplicated as draft.');
      await loadCampaigns();
    } catch (err) {
      showToast(err.message || 'Duplicate failed.', 'error');
    }
  };

  const handleDelete = (campaign) => {
    if (!canManage) return;
    setDeleteTarget(campaign);
  };

  const confirmDelete = async () => {
    if (!canManage || !deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteCampaign(deleteTarget.id);
      broadcastCampaignUpdate();
      showToast('Campaign deleted.');
      setDeleteTarget(null);
      await loadCampaigns();
    } catch (err) {
      showToast(err.message || 'Delete failed.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const addFeatureItem = () => {
    const val = newFeatureText.trim();
    if (!val) return;
    updateField('popup', 'features', [...(form.popup.features || []), val]);
    setNewFeatureText('');
  };

  const removeFeatureItem = (idx) => {
    updateField('popup', 'features', (form.popup.features || []).filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl border text-sm font-medium ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
          }`}
        >
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Festival Campaign Manager</h1>
              <p className="text-sm text-slate-500">
                Schedule reusable announcements, 3D greeting popups &amp; festive badges across GyanVaniAI &amp; Portfolio (IST UTC+5:30 · Year {istYear}).
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadCampaigns}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => openNewFromPreset(presets[0] || { id: 'new_year', label: 'New Year', theme: EMPTY_FORM.theme, defaults: EMPTY_FORM })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Campaign
            </button>
          )}
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Live Now', value: summary.active, color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
          { label: 'Scheduled', value: summary.scheduled, color: 'text-blue-600 bg-blue-50 border-blue-200' },
          { label: 'Paused', value: summary.paused, color: 'text-amber-600 bg-amber-50 border-amber-200' },
          { label: 'Expired', value: summary.expired, color: 'text-slate-600 bg-slate-50 border-slate-200' },
          { label: 'Total', value: summary.total, color: 'text-indigo-600 bg-indigo-50 border-indigo-200' },
        ].map((s) => (
          <div key={s.label} className={`rounded-xl border px-4 py-3 ${s.color}`}>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-80">{s.label}</p>
            <p className="text-2xl font-bold mt-0.5">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Reusable Festival Preset Strip */}
      {canManage && presets.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" /> Quick Launch Festival Presets (Zero Code Changes)
            </h2>
            <span className="text-[11px] text-slate-400">Click any preset to pre-fill colors &amp; wishes</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => openNewFromPreset(p)}
                className="group text-left rounded-xl border border-slate-200 hover:border-indigo-400 p-3 transition hover:shadow-sm bg-slate-50 hover:bg-white cursor-pointer"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-lg">{p.emoji}</span>
                  <div className="flex -space-x-1">
                    <span className="w-3 h-3 rounded-full border border-white" style={{ background: p.theme?.cardColor }} />
                    <span className="w-3 h-3 rounded-full border border-white" style={{ background: p.theme?.glowColor }} />
                    <span className="w-3 h-3 rounded-full border border-white" style={{ background: p.theme?.accentColor }} />
                  </div>
                </div>
                <p className="text-xs font-bold text-slate-800 group-hover:text-indigo-700">{p.label}</p>
                <p className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">{p.description}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {['all', 'active', 'scheduled', 'paused', 'expired', 'draft'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize transition cursor-pointer ${
                statusFilter === st
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st === 'all' ? 'All Statuses' : st}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-slate-400" />
          <select
            value={siteFilter}
            onChange={(e) => setSiteFilter(e.target.value)}
            className="text-xs font-medium bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">All Websites</option>
            <option value="gyanvaniai">GyanVaniAI (SaaS CRM)</option>
            <option value="portfolio">Portfolio (hkbharti77)</option>
          </select>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Campaigns List */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin mr-2 text-indigo-600" />
          Loading festival campaigns...
        </div>
      ) : filteredCampaigns.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center">
          <Sparkles className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800">No campaigns match these filters</h3>
          <p className="text-sm text-slate-500 mt-1">Launch a preset above to create a reusable festival campaign.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredCampaigns.map((c) => {
            const badge = STATUS_BADGES[c.runtimeStatus] || STATUS_BADGES.draft;
            return (
              <div
                key={c.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs hover:shadow-md transition flex flex-col"
              >
                {/* Theme accent header bar */}
                <div
                  className="h-2.5 w-full"
                  style={{
                    background: `linear-gradient(90deg, ${c.theme?.gradientFrom || '#0B1220'}, ${c.theme?.glowColor || '#2979FF'}, ${c.theme?.accentColor || '#FFD700'})`,
                  }}
                />

                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge.cls}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                          {badge.label}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">Priority {c.priority}</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-2 truncate">{c.name}</h3>
                      <p className="text-xs text-slate-500 font-mono truncate">{c.slug}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {(c.targetSites || []).map((s) => (
                        <span
                          key={s}
                          className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-100"
                        >
                          {SITE_LABELS[s] || s}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Active elements with exact live schedule status */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Bar', el: c.announcement, status: c.elementStatus?.announcement },
                      { label: 'Popup', el: c.popup, status: c.elementStatus?.popup, extra: c.popup?.enabled ? ` · ${(c.popup.delayMs || 4000) / 1000}s` : '' },
                      { label: 'Badge', el: c.heroBadge, status: c.elementStatus?.heroBadge },
                    ].map(({ label, el, status, extra = '' }) => {
                      const cls = !el?.enabled
                        ? 'bg-slate-50 text-slate-400 border-slate-200'
                        : status === 'active'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : status === 'scheduled'
                            ? 'bg-amber-50 text-amber-800 border-amber-300'
                            : 'bg-slate-100 text-slate-600 border-slate-200';
                      const text = !el?.enabled
                        ? 'OFF'
                        : status === 'active'
                          ? `LIVE${extra}`
                          : status === 'scheduled'
                            ? `Starts ${formatISTDisplay(el.startAt || c.startAt).split(',')[0]}`
                            : (status || 'ON').toUpperCase();
                      return (
                        <span key={label} className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${cls}`}>
                          {label}: {text}
                        </span>
                      );
                    })}
                  </div>

                  {/* IST Schedule */}
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs text-slate-600 space-y-1">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        <strong>Start (IST):</strong> {formatISTDisplay(c.startAt)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        <strong>End (IST):</strong> {formatISTDisplay(c.endAt)}
                      </span>
                    </div>
                    {c.popup?.enabled && c.popup?.startAt && (
                      <div className="text-[11px] text-blue-700 pl-5">
                        Popup starts: {formatISTDisplay(c.popup.startAt)}
                      </div>
                    )}
                  </div>

                  {/* Message snippet */}
                  {c.announcement?.text && (
                    <p className="text-xs text-slate-600 italic line-clamp-2">
                      “{c.announcement.badgeEmoji} {c.announcement.text}”
                    </p>
                  )}

                  {/* Actions */}
                  <div className="pt-3 mt-auto border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        {canManage ? 'Edit & Preview' : 'View'}
                      </button>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(c)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                            c.status === 'active'
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-700'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {c.status === 'active' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          {c.status === 'active' ? 'Pause' : 'Activate'}
                        </button>
                      )}
                    </div>
                    {canManage && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDuplicate(c)}
                          title="Duplicate for next festival/year"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition cursor-pointer"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          title="Delete campaign"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Editor Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {form.id ? `Edit Campaign: ${form.name}` : 'Create Festival Campaign'}
                </h2>
                <p className="text-xs text-slate-500">All dates &amp; times are evaluated in IST (Asia/Kolkata, UTC+5:30).</p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body: Split Form + Live Preview */}
            <form onSubmit={handleSave} className="flex-1 overflow-hidden flex flex-col lg:flex-row">
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Editor Tabs */}
                <div className="flex flex-wrap gap-1.5 pb-3 border-b border-slate-200">
                  {[
                    { id: 'basics', label: 'Basics & Schedule', icon: Calendar },
                    { id: 'theme', label: 'Theme & Colors', icon: Palette },
                    { id: 'bar', label: 'Announcement Bar', icon: Megaphone },
                    { id: 'popup', label: 'Popup Modal', icon: Gift },
                    { id: 'badge', label: 'Hero Badge', icon: Award },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setEditorTab(tab.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          editorTab === tab.id
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* BASICS TAB */}
                {editorTab === 'basics' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Campaign Name</label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => updateField(null, 'name', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">URL Slug (unique)</label>
                      <input
                        type="text"
                        value={form.slug}
                        onChange={(e) => updateField(null, 'slug', e.target.value)}
                        placeholder="new-year-2027-gyanvaniai"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                      <select
                        value={form.status}
                        onChange={(e) => updateField(null, 'status', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      >
                        <option value="active">Active (follows schedule)</option>
                        <option value="paused">Paused (hidden everywhere)</option>
                        <option value="draft">Draft</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Target Websites</label>
                      <div className="flex gap-2">
                        {['gyanvaniai', 'portfolio'].map((site) => {
                          const active = form.targetSites.includes(site);
                          return (
                            <button
                              key={site}
                              type="button"
                              onClick={() => toggleTargetSite(site)}
                              className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                                active
                                  ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                                  : 'bg-white border-slate-300 text-slate-500'
                              }`}
                            >
                              {active ? '✓ ' : ''}
                              {SITE_LABELS[site]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Priority (higher wins overlap)</label>
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        value={form.priority}
                        onChange={(e) => updateField(null, 'priority', Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Campaign Start (IST)</label>
                      <input
                        type="datetime-local"
                        value={form.startAt}
                        onChange={(e) => updateField(null, 'startAt', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Campaign End / Auto-Expiry (IST)</label>
                      <input
                        type="datetime-local"
                        value={form.endAt}
                        onChange={(e) => updateField(null, 'endAt', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                      />
                    </div>
                    {(form.announcement.startAt || form.announcement.endAt || form.popup.startAt || form.popup.endAt || form.heroBadge.startAt || form.heroBadge.endAt) ? (
                      <div className="sm:col-span-2 rounded-xl bg-amber-50 border border-amber-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
                        <div className="flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                          <span>
                            <strong>Separate date overrides are active:</strong>{' '}
                            {[
                              (form.announcement.startAt || form.announcement.endAt) && `Bar (${form.announcement.startAt || 'inherits'} → ${form.announcement.endAt || 'inherits'})`,
                              (form.popup.startAt || form.popup.endAt) && `Popup (${form.popup.startAt || 'inherits'} → ${form.popup.endAt || 'inherits'})`,
                              (form.heroBadge.startAt || form.heroBadge.endAt) && `Badge (${form.heroBadge.startAt || 'inherits'} → ${form.heroBadge.endAt || 'inherits'})`,
                            ].filter(Boolean).join(' · ')}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              announcement: { ...prev.announcement, startAt: '', endAt: '' },
                              popup: { ...prev.popup, startAt: '', endAt: '' },
                              heroBadge: { ...prev.heroBadge, startAt: '', endAt: '' },
                            }))
                          }
                          className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
                        >
                          Use Main Dates for All
                        </button>
                      </div>
                    ) : (
                      <div className="sm:col-span-2 rounded-xl bg-blue-50 border border-blue-100 p-3 flex items-start gap-2 text-xs text-blue-800">
                        <Info className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>
                          Bar, Popup, and Hero Badge all follow the main Campaign Start / End dates above. Use each tab&apos;s override fields only if an element needs a different schedule.
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* THEME TAB */}
                {editorTab === 'theme' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {[
                      { key: 'backgroundColor', label: 'Background (Matte Black)' },
                      { key: 'cardColor', label: 'Card Surface (Dark Navy)' },
                      { key: 'glowColor', label: 'Glow (Sapphire Blue)' },
                      { key: 'ctaColor', label: 'CTA Button (Emerald)' },
                      { key: 'accentColor', label: 'Festive Accent (Gold)' },
                      { key: 'textColor', label: 'Typography (White)' },
                      { key: 'gradientFrom', label: 'Bar Gradient Start' },
                      { key: 'gradientTo', label: 'Bar Gradient End' },
                    ].map((col) => (
                      <div key={col.key}>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{col.label}</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={form.theme[col.key] || '#000000'}
                            onChange={(e) => updateField('theme', col.key, e.target.value)}
                            className="w-10 h-9 rounded border border-slate-300 cursor-pointer p-0.5"
                          />
                          <input
                            type="text"
                            value={form.theme[col.key] || ''}
                            onChange={(e) => updateField('theme', col.key, e.target.value)}
                            className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                          />
                        </div>
                      </div>
                    ))}
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Bar Particles</label>
                      <select
                        value={form.theme.particleStyle}
                        onChange={(e) => updateField('theme', 'particleStyle', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      >
                        {PARTICLE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Popup Particles</label>
                      <select
                        value={form.theme.popupParticles}
                        onChange={(e) => updateField('theme', 'popupParticles', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      >
                        {PARTICLE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* ANNOUNCEMENT BAR TAB */}
                {editorTab === 'bar' && (
                  <div className="space-y-4">
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.announcement.enabled}
                        onChange={(e) => updateField('announcement', 'enabled', e.target.checked)}
                        className="w-4 h-4 accent-indigo-600"
                      />
                      Enable Top Announcement Bar
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Emoji</label>
                        <input
                          type="text"
                          value={form.announcement.badgeEmoji}
                          onChange={(e) => updateField('announcement', 'badgeEmoji', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Announcement Message</label>
                        <input
                          type="text"
                          value={form.announcement.text}
                          onChange={(e) => updateField('announcement', 'text', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">CTA Label</label>
                        <input
                          type="text"
                          value={form.announcement.ctaLabel}
                          onChange={(e) => updateField('announcement', 'ctaLabel', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">CTA URL</label>
                        <input
                          type="text"
                          value={form.announcement.ctaUrl}
                          onChange={(e) => updateField('announcement', 'ctaUrl', e.target.value)}
                          placeholder="/pricing/starter or #contact"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Desktop Height (px)</label>
                        <input
                          type="number"
                          min={32}
                          max={64}
                          value={form.announcement.heightPx}
                          onChange={(e) => updateField('announcement', 'heightPx', Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div className="flex items-end gap-4 sm:col-span-3 pb-2">
                        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.announcement.dismissible}
                            onChange={(e) => updateField('announcement', 'dismissible', e.target.checked)}
                            className="accent-indigo-600"
                          />
                          Dismissible
                        </label>
                        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.announcement.showParticles}
                            onChange={(e) => updateField('announcement', 'showParticles', e.target.checked)}
                            className="accent-indigo-600"
                          />
                          Animated Golden Particles
                        </label>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Optional Bar Start Override (IST)</label>
                        <input
                          type="datetime-local"
                          value={form.announcement.startAt}
                          onChange={(e) => updateField('announcement', 'startAt', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Optional Bar End Override (IST)</label>
                        <input
                          type="datetime-local"
                          value={form.announcement.endAt}
                          onChange={(e) => updateField('announcement', 'endAt', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-4 rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                        <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">Re-Show Control (After Visitor Clicks Close ×)</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white border border-slate-200 cursor-pointer hover:border-indigo-300">
                            <input
                              type="checkbox"
                              checked={Boolean(form.announcement.showAgainOnRefresh)}
                              onChange={(e) => updateField('announcement', 'showAgainOnRefresh', e.target.checked)}
                              className="mt-0.5 accent-indigo-600"
                            />
                            <span className="text-xs text-slate-700">
                              <strong className="block text-slate-900">Show again on Refresh</strong>
                              If enabled, refreshing the page (F5) brings the bar back even after closing.
                            </span>
                          </label>
                          <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white border border-slate-200 cursor-pointer hover:border-indigo-300">
                            <input
                              type="checkbox"
                              checked={Boolean(form.announcement.showAgainOnReopen)}
                              onChange={(e) => updateField('announcement', 'showAgainOnReopen', e.target.checked)}
                              className="mt-0.5 accent-indigo-600"
                            />
                            <span className="text-xs text-slate-700">
                              <strong className="block text-slate-900">Show again on Close &amp; Reopen</strong>
                              If enabled, closing the tab/browser and reopening shows the bar again.
                            </span>
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* POPUP TAB */}
                {editorTab === 'popup' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.popup.enabled}
                          onChange={(e) => togglePopupEnabled(e.target.checked)}
                          className="w-4 h-4 accent-indigo-600"
                        />
                        Enable 3D Glassmorphism Greeting Popup
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={applyPresetToPopup}
                          className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2.5 py-1 rounded-full cursor-pointer transition"
                        >
                          Fill Default Wishes
                        </button>
                        <span className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                          Recommended OFF for Portfolio
                        </span>
                      </div>
                    </div>

                    {form.popup.enabled &&
                      form.targetSites?.length === 1 &&
                      form.targetSites[0] === 'portfolio' && (
                        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                          <span>
                            <strong>Note:</strong> Per your earlier requirement, the Portfolio site (<code>hkbharti77.website</code>) intentionally does not render a promotional popup component — only the slim announcement bar, <code>2027</code> badge, and dynamic copyright.
                          </span>
                        </div>
                      )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Eyebrow Greeting</label>
                        <input
                          type="text"
                          value={form.popup.eyebrow}
                          onChange={(e) => updateField('popup', 'eyebrow', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Animated Year / Display Accent</label>
                        <input
                          type="text"
                          value={form.popup.yearDisplay}
                          onChange={(e) => updateField('popup', 'yearDisplay', e.target.value)}
                          placeholder="2027"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Headline</label>
                        <input
                          type="text"
                          value={form.popup.headline}
                          onChange={(e) => updateField('popup', 'headline', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Body Message</label>
                        <textarea
                          rows={3}
                          value={form.popup.body}
                          onChange={(e) => updateField('popup', 'body', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Subtext</label>
                        <input
                          type="text"
                          value={form.popup.subtext}
                          onChange={(e) => updateField('popup', 'subtext', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>

                      {/* Checklist items */}
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Feature Checklist</label>
                        <div className="space-y-1.5 mb-2">
                          {(form.popup.features || []).map((feat, idx) => (
                            <div key={idx} className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span className="flex-1 text-xs text-slate-800">{feat}</span>
                              <button
                                type="button"
                                onClick={() => removeFeatureItem(idx)}
                                className="text-slate-400 hover:text-red-500 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newFeatureText}
                            onChange={(e) => setNewFeatureText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                addFeatureItem();
                              }
                            }}
                            placeholder="Add checklist item (e.g. Voice AI Assistants)"
                            className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                          />
                          <button
                            type="button"
                            onClick={addFeatureItem}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                          >
                            Add
                          </button>
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Offer Highlight Pill</label>
                        <input
                          type="text"
                          value={form.popup.offerHighlight}
                          onChange={(e) => updateField('popup', 'offerHighlight', e.target.value)}
                          placeholder="7 Days Free | Save 20% Annually"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Primary CTA Label</label>
                        <input
                          type="text"
                          value={form.popup.primaryCtaLabel}
                          onChange={(e) => updateField('popup', 'primaryCtaLabel', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Primary CTA URL</label>
                        <input
                          type="text"
                          value={form.popup.primaryCtaUrl}
                          onChange={(e) => updateField('popup', 'primaryCtaUrl', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Secondary CTA Label</label>
                        <input
                          type="text"
                          value={form.popup.secondaryCtaLabel}
                          onChange={(e) => updateField('popup', 'secondaryCtaLabel', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Secondary CTA URL (#demo-modal opens modal)</label>
                        <input
                          type="text"
                          value={form.popup.secondaryCtaUrl}
                          onChange={(e) => updateField('popup', 'secondaryCtaUrl', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Warm Wishes Sign-Off</label>
                        <input
                          type="text"
                          value={form.popup.signOff}
                          onChange={(e) => updateField('popup', 'signOff', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Show Delay (ms)</label>
                        <input
                          type="number"
                          min={0}
                          max={60000}
                          step={500}
                          value={form.popup.delayMs}
                          onChange={(e) => updateField('popup', 'delayMs', Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Max Width (px)</label>
                        <input
                          type="number"
                          min={320}
                          max={680}
                          value={form.popup.maxWidthPx}
                          onChange={(e) => updateField('popup', 'maxWidthPx', Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Frequency Cap (hours/visitor)</label>
                        <input
                          type="number"
                          min={1}
                          max={720}
                          value={form.popup.frequencyHours}
                          onChange={(e) => updateField('popup', 'frequencyHours', Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div className="flex items-end pb-2">
                        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.popup.showConfetti}
                            onChange={(e) => updateField('popup', 'showConfetti', e.target.checked)}
                            className="accent-indigo-600"
                          />
                          Subtle Confetti Animation
                        </label>
                      </div>
                      <div className="sm:col-span-2 rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                        <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">Display &amp; Re-Show Controls (Refresh / Close &amp; Reopen)</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white border border-slate-200 cursor-pointer hover:border-indigo-300">
                            <input
                              type="checkbox"
                              checked={Boolean(form.popup.showOnRefresh)}
                              onChange={(e) => updateField('popup', 'showOnRefresh', e.target.checked)}
                              className="mt-0.5 accent-indigo-600"
                            />
                            <span className="text-xs text-slate-700">
                              <strong className="block text-slate-900">Show on Page Refresh</strong>
                              Enable to show popup again whenever visitor refreshes (F5) — even if closed earlier.
                            </span>
                          </label>
                          <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white border border-slate-200 cursor-pointer hover:border-indigo-300">
                            <input
                              type="checkbox"
                              checked={Boolean(form.popup.showOnReopen)}
                              onChange={(e) => updateField('popup', 'showOnReopen', e.target.checked)}
                              className="mt-0.5 accent-indigo-600"
                            />
                            <span className="text-xs text-slate-700">
                              <strong className="block text-slate-900">Show on Close &amp; Reopen</strong>
                              Enable to show popup again when visitor closes the tab/browser and comes back.
                            </span>
                          </label>
                        </div>
                        <p className="text-[11px] text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-2">
                          <strong>Current rule:</strong>{' '}
                          {form.popup.showOnRefresh && form.popup.showOnReopen
                            ? 'Shows on every page refresh AND every time the visitor closes & reopens the tab/browser.'
                            : form.popup.showOnRefresh
                              ? `Shows again on page refresh (F5); otherwise waits ${form.popup.frequencyHours || 24}h on close & reopen.`
                              : form.popup.showOnReopen
                                ? 'Shows once per tab session — hidden on F5 refresh, re-appears after closing & reopening the tab/browser.'
                                : `Shows once every ${form.popup.frequencyHours || 24} hour(s) per visitor (hidden on refresh and close & reopen).`}
                        </p>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Optional Popup Start Override (IST)</label>
                        <input
                          type="datetime-local"
                          value={form.popup.startAt}
                          onChange={(e) => updateField('popup', 'startAt', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Optional Popup End Override (IST)</label>
                        <input
                          type="datetime-local"
                          value={form.popup.endAt}
                          onChange={(e) => updateField('popup', 'endAt', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* HERO BADGE TAB */}
                {editorTab === 'badge' && (
                  <div className="space-y-4">
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.heroBadge.enabled}
                        onChange={(e) => updateField('heroBadge', 'enabled', e.target.checked)}
                        className="w-4 h-4 accent-indigo-600"
                      />
                      Enable Subtle Animated Festive Badge
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Badge Text</label>
                        <input
                          type="text"
                          value={form.heroBadge.text}
                          onChange={(e) => updateField('heroBadge', 'text', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Year / Tag</label>
                        <input
                          type="text"
                          value={form.heroBadge.year}
                          onChange={(e) => updateField('heroBadge', 'year', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Optional Badge Start Override (IST)</label>
                        <input
                          type="datetime-local"
                          value={form.heroBadge.startAt || ''}
                          onChange={(e) => updateField('heroBadge', 'startAt', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Optional Badge End Override (IST)</label>
                        <input
                          type="datetime-local"
                          value={form.heroBadge.endAt || ''}
                          onChange={(e) => updateField('heroBadge', 'endAt', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 cursor-pointer pt-2">
                      <input
                        type="checkbox"
                        checked={form.heroDecoration.enabled}
                        onChange={(e) => updateField('heroDecoration', 'enabled', e.target.checked)}
                        className="w-4 h-4 accent-indigo-600"
                      />
                      Enable Subtle Hero Glow Decoration (No Fireworks / No Music)
                    </label>
                  </div>
                )}
              </div>

              {/* Right Live Preview Column */}
              <div className="w-full lg:w-[400px] xl:w-[430px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 bg-slate-50 p-5 overflow-y-auto">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">
                  <Eye className="w-4 h-4 text-indigo-600" />
                  Live Preview
                </div>
                <CampaignLivePreview form={form} />
              </div>
            </form>

            {/* Footer Save Bar */}
            <div className="px-6 py-3.5 border-t border-slate-200 bg-white flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">Changes sync live to both websites immediately upon save.</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                {canManage && (
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm disabled:opacity-60 cursor-pointer"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    {form.id ? 'Save Campaign' : 'Create Campaign'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom In-App Delete Confirmation Popup (replaces native browser confirm) */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Festival Campaign?"
        subtitle="This action cannot be undone."
        icon={Trash2}
        maxWidth="max-w-md"
        footer={
          <>
            <button
              type="button"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={confirmDelete}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold shadow-sm disabled:opacity-60 cursor-pointer"
            >
              {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              {deleting ? 'Deleting...' : 'Delete Permanently'}
            </button>
          </>
        }
      >
        {deleteTarget && (
          <div className="space-y-3">
            <div className="rounded-xl border border-red-100 bg-red-50/70 p-3.5 text-sm text-red-900">
              Are you sure you want to permanently delete{' '}
              <strong className="font-bold">&ldquo;{deleteTarget.name}&rdquo;</strong>?
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs text-slate-600">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Slug</span>
                <span className="font-mono text-slate-800 truncate">{deleteTarget.slug}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Target Sites</span>
                <div className="flex items-center gap-1 flex-wrap justify-end">
                  {(deleteTarget.targetSites || []).map((s) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-100"
                    >
                      {SITE_LABELS[s] || s}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              Once deleted, this campaign will immediately stop rendering across its target websites.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
