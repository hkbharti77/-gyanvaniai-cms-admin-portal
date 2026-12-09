import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import WhatsappPreviewBubble from '../components/whatsapp/WhatsappPreviewBubble';
import WhatsappManualSendModal from '../components/whatsapp/WhatsappManualSendModal';
import {
  LEAD_FIELD_OPTIONS,
  makeTemplateKey,
  parseTemplateKey,
  buildDefaultMappingsForFields,
  extractLocalFieldsFromTemplate,
  isFlowTemplate,
} from '../components/whatsapp/whatsappConstants';
import {
  MessageCircle,
  GitBranch,
  Layers,
  Send,
  History,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Clock,
  KeyRound,
  Loader2,
  Play,
  Ban,
  ChevronDown,
  ChevronUp,
  Search,
  Phone,
  Users,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Check,
  Server,
  SlidersHorizontal,
} from 'lucide-react';

const EMPTY_SLOT = (slotNum) => ({
  slot: slotNum,
  enabled: false,
  name: '',
  language: '',
  variableMappings: {},
  cachedSummary: null,
});

const STEP_DEFINITIONS = [
  {
    idx: 0,
    step: 1,
    num: '01',
    tag: 'Primary • Immediate',
    title: 'First Template',
    timing: 'Sent immediately on form submit',
    rule: 'Stops chain if sent',
  },
  {
    idx: 1,
    step: 2,
    num: '02',
    tag: 'Fallback 1',
    title: 'Second Template',
    timing: 'Waits gap if Step 1 fails',
    rule: 'Stops chain if sent',
  },
  {
    idx: 2,
    step: 3,
    num: '03',
    tag: 'Final Fallback',
    title: 'Third Template',
    timing: 'Waits gap if Step 2 fails',
    rule: 'Stops permanently if fails',
  },
];

const JOB_STATUS_BADGE = {
  completed: 'badge-emerald',
  scheduled: 'badge-amber',
  processing: 'badge-indigo',
  failed: 'badge-rose',
  cancelled: 'badge-slate',
  skipped_cooldown: 'badge-cyan',
};

function ToggleSwitch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
        checked ? 'bg-emerald-500' : 'bg-slate-300'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

export default function WhatsappAutomation() {
  const [activeTab, setActiveTab] = useState('pipeline'); // 'pipeline' | 'catalog' | 'manual' | 'logs' | 'settings'
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  // Config & Templates state
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  const [config, setConfig] = useState({
    enabled: false,
    apiBaseUrl: 'https://api.gyanvaniai.com/api/v1/external/whatsapp',
    hasApiKey: false,
    apiKeyMasked: '',
    apiKeySource: 'none',
    hasCustomApiKey: false,
    defaultCountryCode: '+91',
    retryGapMinutes: 10,
    cooldownHours: 24,
    channelScope: 'all',
    templates: [EMPTY_SLOT(1), EMPTY_SLOT(2), EMPTY_SLOT(3)],
  });
  const [newApiKeyInput, setNewApiKeyInput] = useState('');

  // Per-slot schema & preview state
  const [slotSchemas, setSlotSchemas] = useState({});
  const [slotPreviews, setSlotPreviews] = useState({});

  // Toast feedback
  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };

  // Catalog tab state
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogLangFilter, setCatalogLangFilter] = useState('all');
  const [catalogCompatFilter, setCatalogCompatFilter] = useState('all');
  const [selectedCatalogTemplate, setSelectedCatalogTemplate] = useState(null);
  const [catalogDetails, setCatalogDetails] = useState(null);
  const [catalogTestValues, setCatalogTestValues] = useState({});
  const [catalogPreview, setCatalogPreview] = useState({ components: [], error: null, loading: false });

  // Manual Send tab state
  const [leads, setLeads] = useState([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [leadSearch, setLeadSearch] = useState('');
  const [leadChannelFilter, setLeadChannelFilter] = useState('all');
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);
  const [manualModalOpen, setManualModalOpen] = useState(false);

  // Logs tab state
  const [jobs, setJobs] = useState([]);
  const [jobStats, setJobStats] = useState({ total: 0, completed: 0, scheduled: 0, failed: 0, cancelled: 0, dueNow: 0 });
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobStatusFilter, setJobStatusFilter] = useState('all');
  const [jobSearch, setJobSearch] = useState('');
  const [expandedJobId, setExpandedJobId] = useState(null);
  const [processingQueue, setProcessingQueue] = useState(false);

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [cfgRes, tmplRes, jobsRes] = await Promise.allSettled([
        api.getWhatsappConfig(),
        api.getWhatsappTemplates(),
        api.getWhatsappJobs({ limit: 25 }),
      ]);

      let loadedTemplates = [];
      if (tmplRes.status === 'fulfilled') {
        loadedTemplates = tmplRes.value.templates || [];
        setTemplates(loadedTemplates);
      }

      if (jobsRes.status === 'fulfilled') {
        setJobs(jobsRes.value.jobs || []);
        setJobStats(jobsRes.value.stats || {});
      }

      if (cfgRes.status === 'fulfilled' && cfgRes.value?.settings) {
        const s = cfgRes.value.settings;
        const normalizedSlots = [0, 1, 2].map((i) => s.templates?.[i] || EMPTY_SLOT(i + 1));
        setConfig({
          ...s,
          templates: normalizedSlots,
        });
        setDirty(false);

        normalizedSlots.forEach((slot, idx) => {
          if (slot.name && slot.language) {
            fetchSlotTemplateDetails(idx, slot.name, slot.language, loadedTemplates, false);
          }
        });
      }
    } catch (err) {
      showToast(err.message || 'Failed to load WhatsApp configuration.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const refreshTemplates = async () => {
    setLoadingTemplates(true);
    try {
      const res = await api.getWhatsappTemplates();
      setTemplates(res.templates || []);
      showToast(`Synced ${(res.templates || []).length} WhatsApp templates from GyanVaniAI API.`);
    } catch (err) {
      showToast(err.message || 'Failed to fetch templates.', 'error');
    } finally {
      setLoadingTemplates(false);
    }
  };

  const fetchSlotTemplateDetails = async (slotIdx, name, language, templatePool = templates, applyDefaults = true) => {
    if (!name || !language) return;
    setSlotSchemas((prev) => ({
      ...prev,
      [slotIdx]: { ...(prev[slotIdx] || {}), loading: true, warning: null },
    }));

    try {
      const data = await api.getWhatsappTemplateDetails(name, language);
      const fields = Array.isArray(data.fields) ? data.fields : [];

      setSlotSchemas((prev) => ({
        ...prev,
        [slotIdx]: {
          loading: false,
          fields,
          template: data.template || null,
          warning: data.unsupported ? (data.warning || 'Unsupported template component detected') : null,
        },
      }));

      setSlotPreviews((prev) => ({
        ...prev,
        [slotIdx]: {
          components: data.template?.components || [],
          error: null,
          loading: false,
          resolvedValues: {},
        },
      }));

      if (applyDefaults) {
        setConfig((prev) => {
          const nextTemplates = [...prev.templates];
          const current = nextTemplates[slotIdx] || EMPTY_SLOT(slotIdx + 1);
          nextTemplates[slotIdx] = {
            ...current,
            variableMappings: buildDefaultMappingsForFields(fields, {}),
          };
          return { ...prev, templates: nextTemplates };
        });
      }
    } catch (err) {
      const localMatch = templatePool.find((t) => t.name === name && t.language === language);
      const localFields = localMatch ? extractLocalFieldsFromTemplate(localMatch) : [];
      setSlotSchemas((prev) => ({
        ...prev,
        [slotIdx]: {
          loading: false,
          fields: localFields,
          template: localMatch || null,
          warning: err.message,
        },
      }));
      if (applyDefaults) {
        setConfig((prev) => {
          const nextTemplates = [...prev.templates];
          const current = nextTemplates[slotIdx] || EMPTY_SLOT(slotIdx + 1);
          nextTemplates[slotIdx] = {
            ...current,
            variableMappings: buildDefaultMappingsForFields(localFields, {}),
          };
          return { ...prev, templates: nextTemplates };
        });
      }
    }
  };

  const updateConfigField = (patch) => {
    setConfig((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const handleSelectSlotTemplate = (slotIdx, combinedKey) => {
    const { name, language } = parseTemplateKey(combinedKey);
    setConfig((prev) => {
      const nextTemplates = [...prev.templates];
      nextTemplates[slotIdx] = {
        slot: slotIdx + 1,
        enabled: Boolean(name && language),
        name,
        language,
        variableMappings: {},
        cachedSummary: null,
      };
      return { ...prev, templates: nextTemplates };
    });
    setDirty(true);

    if (name && language) {
      fetchSlotTemplateDetails(slotIdx, name, language, templates, true);
    } else {
      setSlotSchemas((prev) => {
        const copy = { ...prev };
        delete copy[slotIdx];
        return copy;
      });
      setSlotPreviews((prev) => {
        const copy = { ...prev };
        delete copy[slotIdx];
        return copy;
      });
    }
  };

  const handleSlotMappingChange = (slotIdx, fieldKey, patch) => {
    setConfig((prev) => {
      const nextTemplates = [...prev.templates];
      const slot = nextTemplates[slotIdx] || EMPTY_SLOT(slotIdx + 1);
      const currentMap = slot.variableMappings?.[fieldKey] || {
        source: 'lead.name',
        staticValue: '',
        fallbackValue: '',
      };
      nextTemplates[slotIdx] = {
        ...slot,
        variableMappings: {
          ...(slot.variableMappings || {}),
          [fieldKey]: { ...currentMap, ...patch },
        },
      };
      return { ...prev, templates: nextTemplates };
    });
    setDirty(true);
  };

  const handlePreviewSlot = async (slotIdx) => {
    const slot = config.templates[slotIdx];
    if (!slot?.name || !slot?.language) return;

    setSlotPreviews((prev) => ({
      ...prev,
      [slotIdx]: { ...(prev[slotIdx] || {}), loading: true, error: null },
    }));

    try {
      const res = await api.previewWhatsappTemplate(slot.name, slot.language, {
        variableMappings: slot.variableMappings || {},
      });
      setSlotPreviews((prev) => ({
        ...prev,
        [slotIdx]: {
          loading: false,
          components: res.components || [],
          resolvedValues: res.resolvedValues || {},
          error: null,
        },
      }));
    } catch (err) {
      setSlotPreviews((prev) => ({
        ...prev,
        [slotIdx]: {
          ...(prev[slotIdx] || {}),
          loading: false,
          error: err.message || 'Preview failed',
        },
      }));
    }
  };

  const handleSaveConfig = async (e) => {
    e?.preventDefault();
    setSaving(true);
    try {
      const payload = {
        enabled: config.enabled,
        apiBaseUrl: config.apiBaseUrl,
        defaultCountryCode: config.defaultCountryCode,
        retryGapMinutes: Number(config.retryGapMinutes) || 10,
        cooldownHours: Number.isFinite(Number(config.cooldownHours)) ? Number(config.cooldownHours) : 24,
        channelScope: config.channelScope,
        templates: config.templates.map((slot, idx) => ({
          ...slot,
          slot: idx + 1,
          cachedSummary: slotSchemas[idx]?.template
            ? {
                category: slotSchemas[idx].template.category,
                status: slotSchemas[idx].template.status,
                fields: slotSchemas[idx].fields || [],
                unsupportedReason: slotSchemas[idx].warning || null,
              }
            : slot.cachedSummary,
        })),
      };
      if (newApiKeyInput.trim()) {
        payload.apiKey = newApiKeyInput.trim();
      }

      const res = await api.updateWhatsappConfig(payload);
      if (res.settings) {
        setConfig({
          ...res.settings,
          templates: [0, 1, 2].map((i) => res.settings.templates?.[i] || EMPTY_SLOT(i + 1)),
        });
        setNewApiKeyInput('');
        setDirty(false);
      }
      showToast('WhatsApp 3-Template Fallback Configuration saved!');
    } catch (err) {
      showToast(err.message || 'Failed to save WhatsApp configuration.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleClearCustomKey = async () => {
    try {
      const res = await api.updateWhatsappConfig({
        ...config,
        clearCustomApiKey: true,
      });
      if (res.settings) {
        setConfig({
          ...res.settings,
          templates: [0, 1, 2].map((i) => res.settings.templates?.[i] || EMPTY_SLOT(i + 1)),
        });
      }
      showToast('Custom DB API key cleared — using server environment key.');
    } catch (err) {
      showToast(err.message || 'Failed to clear API key.', 'error');
    }
  };

  const compatibleTemplates = useMemo(() => templates.filter((t) => !isFlowTemplate(t)), [templates]);
  const flowTemplates = useMemo(() => templates.filter((t) => isFlowTemplate(t)), [templates]);

  // Catalog helpers
  const filteredCatalogTemplates = useMemo(() => {
    return templates.filter((t) => {
      const isFlow = isFlowTemplate(t);
      if (catalogCompatFilter === 'compatible' && isFlow) return false;
      if (catalogCompatFilter === 'flow' && !isFlow) return false;
      if (catalogLangFilter !== 'all' && t.language !== catalogLangFilter) return false;
      if (catalogSearch.trim()) {
        const q = catalogSearch.trim().toLowerCase();
        const body = JSON.stringify(t.components || []).toLowerCase();
        return (
          t.name.toLowerCase().includes(q) ||
          (t.category || '').toLowerCase().includes(q) ||
          body.includes(q)
        );
      }
      return true;
    });
  }, [templates, catalogSearch, catalogLangFilter, catalogCompatFilter]);

  const availableLanguages = useMemo(
    () => Array.from(new Set(templates.map((t) => t.language).filter(Boolean))),
    [templates]
  );

  const handleInspectCatalogTemplate = async (tmpl) => {
    setSelectedCatalogTemplate(tmpl);
    setCatalogDetails(null);
    setCatalogPreview({ components: tmpl.components || [], error: null, loading: true });

    try {
      const data = await api.getWhatsappTemplateDetails(tmpl.name, tmpl.language);
      const fields = Array.isArray(data.fields) ? data.fields : [];
      const initialVals = {};
      fields.forEach((f) => {
        initialVals[f.key] = f.example || (f.key === 'body.1' ? 'Alex' : '');
      });
      setCatalogTestValues(initialVals);
      setCatalogDetails({
        fields,
        warning: data.unsupported ? data.warning : null,
        template: data.template || tmpl,
      });
      setCatalogPreview({ components: data.template?.components || tmpl.components || [], error: null, loading: false });
    } catch (err) {
      const localFields = extractLocalFieldsFromTemplate(tmpl);
      setCatalogDetails({ fields: localFields, warning: err.message, template: tmpl });
      setCatalogPreview({ components: tmpl.components || [], error: err.message, loading: false });
    }
  };

  const handleRunCatalogPreview = async () => {
    if (!selectedCatalogTemplate) return;
    setCatalogPreview((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await api.previewWhatsappTemplate(selectedCatalogTemplate.name, selectedCatalogTemplate.language, {
        values: catalogTestValues,
      });
      setCatalogPreview({ components: res.components || [], error: null, loading: false });
    } catch (err) {
      setCatalogPreview((prev) => ({ ...prev, loading: false, error: err.message || 'Preview failed' }));
    }
  };

  const assignCatalogToSlot = (slotIdx) => {
    if (!selectedCatalogTemplate) return;
    handleSelectSlotTemplate(slotIdx, makeTemplateKey(selectedCatalogTemplate.name, selectedCatalogTemplate.language));
    setActiveStepIdx(slotIdx);
    setActiveTab('pipeline');
    showToast(`Assigned "${selectedCatalogTemplate.name}" as Step ${slotIdx + 1} template.`);
  };

  // Manual Lead Picker helpers
  const loadLeadsForPicker = async () => {
    setLeadsLoading(true);
    try {
      const res = await api.getLeads({
        limit: 100,
        search: leadSearch,
        channel: leadChannelFilter,
      });
      setLeads(res.leads || []);
    } catch (err) {
      showToast(err.message || 'Failed to load leads.', 'error');
    } finally {
      setLeadsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'manual') {
      loadLeadsForPicker();
    }
  }, [activeTab, leadChannelFilter]);

  const selectedLeadsObjects = useMemo(
    () => leads.filter((l) => selectedLeadIds.includes(l._id)),
    [leads, selectedLeadIds]
  );

  const toggleLeadSelection = (id) => {
    setSelectedLeadIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAllWithPhone = () => {
    const ids = leads.filter((l) => l.phone && String(l.phone).trim().length >= 7).map((l) => l._id);
    setSelectedLeadIds(ids);
  };

  // Logs & Queue helpers
  const loadJobs = async () => {
    setJobsLoading(true);
    try {
      const res = await api.getWhatsappJobs({
        limit: 50,
        status: jobStatusFilter,
        search: jobSearch,
      });
      setJobs(res.jobs || []);
      setJobStats(res.stats || {});
    } catch (err) {
      showToast(err.message || 'Failed to load WhatsApp dispatch logs.', 'error');
    } finally {
      setJobsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'logs') {
      loadJobs();
    }
  }, [activeTab, jobStatusFilter]);

  const handleProcessDueQueue = async (forceAllScheduled = false) => {
    setProcessingQueue(true);
    try {
      const res = await api.processWhatsappQueue(forceAllScheduled);
      const s = res.summary || {};
      showToast(
        `Queue processed: ${s.processed || 0} job(s) checked (${s.completed || 0} sent, ${s.rescheduled || 0} rescheduled, ${s.failed || 0} failed).`
      );
      loadJobs();
    } catch (err) {
      showToast(err.message || 'Failed to process queue.', 'error');
    } finally {
      setProcessingQueue(false);
    }
  };

  const handleCancelJob = async (jobId) => {
    try {
      await api.cancelWhatsappJob(jobId);
      showToast('Scheduled fallback retry cancelled.');
      loadJobs();
    } catch (err) {
      showToast(err.message || 'Failed to cancel job.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center card-enterprise">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mb-3" />
        <p className="text-sm text-slate-500 font-medium">Loading WhatsApp Automation Studio...</p>
      </div>
    );
  }

  // Active Step state for Master-Detail Editor
  const activeStepDef = STEP_DEFINITIONS[activeStepIdx];
  const activeSlot = config.templates[activeStepIdx] || EMPTY_SLOT(activeStepIdx + 1);
  const activeSchema = slotSchemas[activeStepIdx] || {};
  const activePreview = slotPreviews[activeStepIdx] || {};
  const activeSelectedKey = makeTemplateKey(activeSlot.name, activeSlot.language);
  const activeFields = activeSchema.fields || [];
  const activeTemplateObj = templates.find((t) => t.name === activeSlot.name && t.language === activeSlot.language);
  const isActiveSlotFlow =
    isFlowTemplate(activeTemplateObj) || Boolean(activeSchema.warning && activeSchema.warning.includes('FLOW'));
  const configuredSlotsCount = config.templates.filter((t) => t.name && t.enabled !== false).length;

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Floating Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 p-4 rounded-xl shadow-lg flex items-center gap-3 text-sm font-medium border animate-fade-in ${
            toast.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* ── Clean Single-Row Enterprise Page Header (Matches LeadsManager) ───── */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200/80 text-indigo-600 flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </span>
            <span>WhatsApp Template Automation</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            3-step automatic fallback ({config.retryGapMinutes || 10}m gap), {config.cooldownHours ?? 24}h same-template cooldown (up to 3 distinct templates/24h on forms), &amp; manual lead outreach.
          </p>
        </div>

        {/* Single Horizontal Action Bar — stays inline on desktop */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 shadow-xs whitespace-nowrap">
            <span className={`w-2 h-2 rounded-full ${config.enabled ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
            <span className="text-xs font-semibold text-slate-700">
              {config.enabled ? 'Auto-Send On' : 'Auto-Send Off'}
            </span>
            <ToggleSwitch
              checked={config.enabled}
              onChange={(val) => updateConfigField({ enabled: val })}
              label="Toggle Auto-Send WhatsApp on Form Submission"
            />
          </div>

          <button
            type="button"
            onClick={refreshTemplates}
            disabled={loadingTemplates}
            className="btn-secondary text-xs whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingTemplates ? 'animate-spin' : ''}`} />
            <span>Sync ({templates.length})</span>
          </button>

          <button
            type="button"
            onClick={handleSaveConfig}
            disabled={saving}
            className="btn-primary text-xs whitespace-nowrap"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            {dirty && <span title="Unsaved changes" className="w-2 h-2 rounded-full bg-amber-300 animate-pulse" />}
          </button>
        </div>
      </div>

      {/* ── 4 Balanced Executive KPI Cards ──────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-enterprise p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Fallback Chain</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center">
              <GitBranch className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-slate-900">{configuredSlotsCount} / 3</span>
            <span className={`badge ${config.enabled ? 'badge-emerald' : 'badge-slate'}`}>
              {config.enabled ? 'Active' : 'Paused'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            {config.retryGapMinutes || 10}m retry gap &bull; {config.channelScope === 'all' ? 'All forms' : config.channelScope === 'crm' ? 'CRM forms' : 'Portfolio'}
          </p>
        </div>

        <div className="card-enterprise p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Delivered</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-slate-900">{jobStats.completed || 0}</span>
            <span className="badge badge-emerald">Sent</span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5">Messages delivered across leads</p>
        </div>

        <div className="card-enterprise p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Scheduled Retries</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-slate-900">{jobStats.scheduled || 0}</span>
            <span className="badge badge-amber">{jobStats.dueNow || 0} Due</span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5">Pending Step 2 or Step 3 retry</p>
        </div>

        <div className="card-enterprise p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">API Templates</span>
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 border border-sky-100 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-slate-900">{compatibleTemplates.length} Ready</span>
            {config.hasApiKey ? (
              <span className="badge badge-indigo">Connected</span>
            ) : (
              <span className="badge badge-rose">No Key</span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            {flowTemplates.length > 0 ? `${flowTemplates.length} blocked (FLOW button)` : 'All templates compatible'}
          </p>
        </div>
      </div>

      {/* ── Clean Underline Navigation Tabs ──────────────────────────────────── */}
      <div className="border-b border-slate-200 flex items-center gap-6 overflow-x-auto">
        {[
          { id: 'pipeline', label: 'Fallback Pipeline', icon: GitBranch },
          { id: 'catalog', label: `Templates (${templates.length})`, icon: Layers },
          { id: 'manual', label: 'Manual Send', icon: Send },
          { id: 'logs', label: `Dispatch Logs (${jobStats.total || 0})`, icon: History },
          { id: 'settings', label: 'API Settings', icon: Settings },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 py-3 px-1 border-b-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ═════════════════════════════════════════════════════════════════════ */}
      {/* TAB 1: FALLBACK PIPELINE (UNIFIED STEPPER + SPLIT STUDIO)             */}
      {/* ═════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'pipeline' && (
        <div className="space-y-6">
          {/* Unified 3-Column Stepper Bar */}
          <div className="card-enterprise overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              {STEP_DEFINITIONS.map((def, idx) => {
                const slot = config.templates[idx] || EMPTY_SLOT(idx + 1);
                const isSelected = activeStepIdx === idx;
                const tmplObj = templates.find((t) => t.name === slot.name && t.language === slot.language);
                const slotHasFlow = isFlowTemplate(tmplObj);

                return (
                  <button
                    key={def.step}
                    type="button"
                    onClick={() => setActiveStepIdx(idx)}
                    className={`text-left p-5 transition-colors cursor-pointer relative ${
                      isSelected ? 'bg-indigo-50/60' : 'bg-white hover:bg-slate-50/70'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />
                    )}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                        {def.num} &bull; {def.tag}
                      </span>
                      <span
                        className={`badge text-[10px] py-0.5 px-2 ${
                          slot.name && slot.enabled !== false
                            ? slotHasFlow
                              ? 'badge-amber'
                              : 'badge-emerald'
                            : 'badge-slate'
                        }`}
                      >
                        {slot.name && slot.enabled !== false
                          ? slotHasFlow
                            ? 'FLOW Warning'
                            : 'Active'
                          : 'Skipped'}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {slot.name || `Select ${def.title}`}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {slot.name ? `${slot.language} • ${def.rule}` : def.timing}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Step Split Studio */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 cols: Step Template & Variable Mapper */}
            <div className="lg:col-span-7 card-enterprise p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Step {activeStepDef.step}: {activeStepDef.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeStepDef.timing} &bull; {activeStepDef.rule}
                  </p>
                </div>

                {activeSlot.name && (
                  <div className="flex items-center gap-2.5">
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-xs font-semibold text-slate-700">
                        {activeSlot.enabled ? 'Enabled' : 'Disabled'}
                      </span>
                      <ToggleSwitch
                        checked={activeSlot.enabled}
                        onChange={(checked) => {
                          setConfig((prev) => {
                            const next = [...prev.templates];
                            next[activeStepIdx] = { ...next[activeStepIdx], enabled: checked };
                            return { ...prev, templates: next };
                          });
                          setDirty(true);
                        }}
                        label={`Toggle Step ${activeStepDef.step}`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectSlotTemplate(activeStepIdx, '')}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Clear template from this step"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Template Dropdown */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  WhatsApp Template
                </label>
                <select
                  value={activeSelectedKey}
                  onChange={(e) => handleSelectSlotTemplate(activeStepIdx, e.target.value)}
                  className="input-field text-xs font-medium"
                >
                  <option value="">-- Not configured (skip this step) --</option>
                  {compatibleTemplates.length > 0 && (
                    <optgroup label="Compatible Templates (Supported by WhatsApp API)">
                      {compatibleTemplates.map((t) => (
                        <option key={makeTemplateKey(t.name, t.language)} value={makeTemplateKey(t.name, t.language)}>
                          {t.name} ({t.language}) &bull; {t.category}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {flowTemplates.length > 0 && (
                    <optgroup label="Unsupported (FLOW Button — Rejected HTTP 400 by External API)">
                      {flowTemplates.map((t) => (
                        <option key={makeTemplateKey(t.name, t.language)} value={makeTemplateKey(t.name, t.language)}>
                          ⚠️ {t.name} ({t.language}) &bull; FLOW unsupported
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              {activeSlot.name && isActiveSlotFlow && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold">FLOW Button Unsupported by External API</p>
                    <p className="text-amber-800 leading-relaxed">
                      <code className="font-mono">api.gyanvaniai.com</code> rejects templates with <code className="font-mono">FLOW</code> buttons (<code className="font-mono">HTTP 400</code>). Choose a compatible template above or allow fallback to advance to Step {activeStepDef.step < 3 ? activeStepDef.step + 1 : 'stop'}.
                    </p>
                  </div>
                </div>
              )}

              {/* Variable Mapping List */}
              {!activeSlot.name ? (
                <div className="p-8 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
                  <Sparkles className="w-6 h-6 text-indigo-400 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700">
                    Select a template above to map dynamic placeholders
                  </p>
                  <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                    Variables like <code className="font-mono">{'{{1}}'}</code> and <code className="font-mono">{'{{2}}'}</code> automatically populate from submitted form data.
                  </p>
                </div>
              ) : activeSchema.loading ? (
                <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                  Loading template fields...
                </div>
              ) : activeFields.length === 0 ? (
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>No dynamic placeholders required — template is ready to send as-is.</span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Variable Mapping ({activeFields.length})
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white">
                    {activeFields.map((field) => {
                      const mapVal = activeSlot.variableMappings?.[field.key] || {
                        source: 'lead.name',
                        staticValue: '',
                        fallbackValue: '',
                      };
                      return (
                        <div key={field.key} className="p-3.5 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono font-bold text-slate-800">{field.key}</span>
                            <span className="text-[11px] text-slate-400">
                              {field.type} &bull; {field.required ? 'Required' : 'Optional'}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <select
                              value={mapVal.source}
                              onChange={(e) => handleSlotMappingChange(activeStepIdx, field.key, { source: e.target.value })}
                              className="input-field text-xs py-2"
                            >
                              {LEAD_FIELD_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>

                            {mapVal.source === 'static' ? (
                              <input
                                type="text"
                                value={mapVal.staticValue}
                                onChange={(e) =>
                                  handleSlotMappingChange(activeStepIdx, field.key, { staticValue: e.target.value })
                                }
                                placeholder={field.example ? `e.g. ${field.example}` : 'Enter static value or URL'}
                                className="input-field text-xs py-2"
                              />
                            ) : (
                              <input
                                type="text"
                                value={mapVal.fallbackValue}
                                onChange={(e) =>
                                  handleSlotMappingChange(activeStepIdx, field.key, { fallbackValue: e.target.value })
                                }
                                placeholder="Fallback if lead field is empty"
                                className="input-field text-xs py-2"
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Right 5 cols: Sticky WhatsApp Mobile Preview */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <WhatsappPreviewBubble
                components={activePreview.components || activeSchema.template?.components || []}
                headerImageUrl={
                  activePreview.resolvedValues?.['header.mediaUrl'] ||
                  activeSlot.variableMappings?.['header.mediaUrl']?.staticValue ||
                  ''
                }
                warning={activeSchema.warning}
                error={activePreview.error}
                title={`Step ${activeStepDef.step}`}
                templateName={activeSlot.name}
                language={activeSlot.language}
                onPreviewClick={activeSlot.name ? () => handlePreviewSlot(activeStepIdx) : null}
                previewLoading={Boolean(activePreview.loading)}
              />
            </div>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: TEMPLATES CATALOG & LIVE PREVIEWER                             */}
      {/* ═════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left List */}
          <div className="lg:col-span-5 card-enterprise p-4 space-y-3">
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search templates by name or body..."
                  className="input-field pl-9 text-xs py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={catalogLangFilter}
                  onChange={(e) => setCatalogLangFilter(e.target.value)}
                  className="input-field text-xs py-2"
                >
                  <option value="all">All Languages</option>
                  {availableLanguages.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
                <select
                  value={catalogCompatFilter}
                  onChange={(e) => setCatalogCompatFilter(e.target.value)}
                  className="input-field text-xs py-2"
                >
                  <option value="all">All ({templates.length})</option>
                  <option value="compatible">Compatible ({compatibleTemplates.length})</option>
                  <option value="flow">FLOW Blocked ({flowTemplates.length})</option>
                </select>
              </div>
            </div>

            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto pr-1">
              {filteredCatalogTemplates.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No templates match the current filters.
                </div>
              ) : (
                filteredCatalogTemplates.map((tmpl) => {
                  const isSelected =
                    selectedCatalogTemplate?.name === tmpl.name &&
                    selectedCatalogTemplate?.language === tmpl.language;
                  const hasFlow = isFlowTemplate(tmpl);
                  return (
                    <button
                      key={makeTemplateKey(tmpl.name, tmpl.language)}
                      type="button"
                      onClick={() => handleInspectCatalogTemplate(tmpl)}
                      className={`w-full text-left p-3.5 rounded-xl transition-all cursor-pointer my-1 border ${
                        isSelected
                          ? 'bg-indigo-50/70 border-indigo-300 shadow-2xs'
                          : 'hover:bg-slate-50 border-transparent'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">{tmpl.name}</span>
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                          {tmpl.language}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <span className="badge badge-emerald text-[10px] py-0.5 px-2">{tmpl.status}</span>
                        <span className="badge badge-slate text-[10px] py-0.5 px-2">{tmpl.category}</span>
                        {hasFlow ? (
                          <span className="badge badge-amber text-[10px] py-0.5 px-2">FLOW Unsupported</span>
                        ) : (
                          <span className="badge badge-indigo text-[10px] py-0.5 px-2">API Ready</span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Inspector & Preview */}
          <div className="lg:col-span-7">
            {!selectedCatalogTemplate ? (
              <div className="card-enterprise p-16 text-center space-y-2">
                <Layers className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">Inspect Any WhatsApp Template</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Select a template from the left catalog to inspect its parameters, preview rendered variables, or assign it to Steps 1–3.
                </p>
              </div>
            ) : (
              <div className="card-enterprise p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900 truncate">{selectedCatalogTemplate.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {selectedCatalogTemplate.language} &bull; {selectedCatalogTemplate.category} &bull; ID:{' '}
                      <span className="font-mono">{selectedCatalogTemplate.id}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {[0, 1, 2].map((idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => assignCatalogToSlot(idx)}
                        className="btn-secondary text-[11px] py-1.5 px-2.5 whitespace-nowrap"
                      >
                        Set Step {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Test Values Form */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Test Variables
                    </span>
                    <button
                      type="button"
                      onClick={handleRunCatalogPreview}
                      disabled={catalogPreview.loading}
                      className="btn-primary text-xs py-1.5 px-3"
                    >
                      {catalogPreview.loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>Render Live Preview</span>
                    </button>
                  </div>

                  {!catalogDetails?.fields?.length ? (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500">
                      No dynamic parameters required for this template.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {catalogDetails.fields.map((f) => (
                        <div key={f.key} className="space-y-1">
                          <label className="block text-[11px] font-mono font-semibold text-slate-700">
                            {f.key} <span className="text-slate-400">({f.type})</span>
                          </label>
                          <input
                            type="text"
                            value={catalogTestValues[f.key] || ''}
                            onChange={(e) =>
                              setCatalogTestValues((prev) => ({ ...prev, [f.key]: e.target.value }))
                            }
                            placeholder={f.example || `Enter ${f.key}`}
                            className="input-field text-xs py-2"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <WhatsappPreviewBubble
                  components={catalogPreview.components}
                  headerImageUrl={catalogTestValues['header.mediaUrl'] || ''}
                  warning={catalogDetails?.warning}
                  error={catalogPreview.error}
                  title="Preview"
                  templateName={selectedCatalogTemplate.name}
                  language={selectedCatalogTemplate.language}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════════ */}
      {/* TAB 3: MANUAL OUTREACH TO SELECTED LEADS                              */}
      {/* ═════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'manual' && (
        <div className="space-y-4">
          <div className="card-enterprise p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={leadSearch}
                  onChange={(e) => setLeadSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') loadLeadsForPicker();
                  }}
                  placeholder="Search leads by name, email, or company..."
                  className="input-field pl-9 text-xs py-2"
                />
              </div>

              <select
                value={leadChannelFilter}
                onChange={(e) => setLeadChannelFilter(e.target.value)}
                className="input-field w-auto text-xs py-2"
              >
                <option value="all">All Channels</option>
                <option value="crm">SaaS CRM</option>
                <option value="portfolio">Portfolio</option>
              </select>

              <button
                type="button"
                onClick={loadLeadsForPicker}
                className="btn-secondary text-xs py-2 whitespace-nowrap"
              >
                Search
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={selectAllWithPhone}
                className="btn-secondary text-xs py-2 whitespace-nowrap"
              >
                Select All With Phone
              </button>
              {selectedLeadIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedLeadIds([])}
                  className="btn-secondary text-xs py-2 whitespace-nowrap"
                >
                  Clear ({selectedLeadIds.length})
                </button>
              )}
              <button
                type="button"
                disabled={selectedLeadsObjects.length === 0}
                onClick={() => setManualModalOpen(true)}
                className="btn-primary text-xs py-2 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send WhatsApp ({selectedLeadsObjects.length})</span>
              </button>
            </div>
          </div>

          <div className="table-container">
            <div className="overflow-x-auto">
              <table className="table-enterprise">
                <thead>
                  <tr>
                    <th className="w-10">
                      <Users className="w-4 h-4 text-slate-400" />
                    </th>
                    <th>Lead Prospect</th>
                    <th>Phone Number</th>
                    <th>Channel</th>
                    <th>WhatsApp Status</th>
                    <th>Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {leadsLoading ? (
                    <tr>
                      <td colSpan="6" className="text-center py-12 text-slate-400">
                        <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-600" />
                        Loading leads...
                      </td>
                    </tr>
                  ) : leads.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center py-12 text-slate-400">
                        No leads found matching your filters.
                      </td>
                    </tr>
                  ) : (
                    leads.map((lead) => {
                      const checked = selectedLeadIds.includes(lead._id);
                      return (
                        <tr
                          key={lead._id}
                          onClick={() => toggleLeadSelection(lead._id)}
                          className={`cursor-pointer ${checked ? 'bg-indigo-50/50' : ''}`}
                        >
                          <td onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleLeadSelection(lead._id)}
                              className="w-4 h-4 accent-indigo-600 cursor-pointer rounded"
                            />
                          </td>
                          <td>
                            <div className="font-bold text-slate-900 text-xs">{lead.name}</div>
                            <div className="text-[11px] text-slate-500 font-mono">{lead.email}</div>
                          </td>
                          <td className="font-mono text-xs">
                            {lead.phone ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                <Phone className="w-3 h-3" />
                                {lead.phone}
                              </span>
                            ) : (
                              <span className="text-slate-400 italic">No phone</span>
                            )}
                          </td>
                          <td>
                            <span className={`badge ${lead.channel === 'portfolio' ? 'badge-purple' : 'badge-indigo'}`}>
                              {lead.channel === 'portfolio' ? 'Portfolio' : 'SaaS CRM'}
                            </span>
                          </td>
                          <td>
                            {lead.whatsappStatus ? (
                              <span
                                className={`badge uppercase text-[10px] ${
                                  lead.whatsappStatus === 'sent'
                                    ? 'badge-emerald'
                                    : lead.whatsappStatus === 'retry_scheduled'
                                    ? 'badge-amber'
                                    : lead.whatsappStatus === 'skipped_cooldown'
                                    ? 'badge-cyan'
                                    : lead.whatsappStatus === 'failed'
                                    ? 'badge-rose'
                                    : 'badge-slate'
                                }`}
                              >
                                {lead.whatsappStatus}
                              </span>
                            ) : (
                              <span className="text-slate-400 text-xs">—</span>
                            )}
                          </td>
                          <td className="text-slate-500 text-xs">
                            {new Date(lead.createdAt).toLocaleDateString()}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════════ */}
      {/* TAB 4: QUEUE & DELIVERY LOGS                                          */}
      {/* ═════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'logs' && (
        <div className="space-y-4">
          <div className="card-enterprise p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') loadJobs();
                  }}
                  placeholder="Search lead, phone, or template..."
                  className="input-field pl-9 text-xs py-2"
                />
              </div>

              <select
                value={jobStatusFilter}
                onChange={(e) => setJobStatusFilter(e.target.value)}
                className="input-field w-auto text-xs py-2"
              >
                <option value="all">All Statuses</option>
                <option value="completed">Completed</option>
                <option value="scheduled">Retry Scheduled</option>
                <option value="skipped_cooldown">Skipped (24h Cooldown)</option>
                <option value="failed">Failed</option>
                <option value="cancelled">Cancelled</option>
              </select>

              <button type="button" onClick={loadJobs} className="btn-secondary text-xs py-2 whitespace-nowrap">
                <RefreshCw className={`w-3.5 h-3.5 ${jobsLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleProcessDueQueue(false)}
              disabled={processingQueue}
              className="btn-primary text-xs py-2 whitespace-nowrap"
            >
              {processingQueue ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>Run Due Retries Now ({jobStats.dueNow || 0})</span>
            </button>
          </div>

          <div className="table-container">
            <div className="overflow-x-auto">
              <table className="table-enterprise">
                <thead>
                  <tr>
                    <th>Lead &amp; Phone</th>
                    <th>Trigger Mode</th>
                    <th>Step / Outcome</th>
                    <th>Status</th>
                    <th>Next Attempt / Updated</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {jobsLoading ? (
                    <tr>
                      <td colSpan="6" className="text-center py-12 text-slate-400">
                        Loading dispatch history...
                      </td>
                    </tr>
                  ) : jobs.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center py-12 text-slate-400">
                        No WhatsApp dispatch jobs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    jobs.map((job) => {
                      const isExpanded = expandedJobId === job._id;
                      return (
                        <React.Fragment key={job._id}>
                          <tr>
                            <td>
                              <div className="font-bold text-slate-900 text-xs">{job.leadName || 'Lead'}</div>
                              <div className="font-mono text-[11px] text-emerald-700">{job.toPhone}</div>
                            </td>
                            <td>
                              <span className="badge badge-slate">
                                {job.mode === 'manual_single'
                                  ? 'Manual Single'
                                  : job.mode === 'manual_fallback'
                                  ? 'Manual Fallback'
                                  : 'Auto Form'}
                              </span>
                            </td>
                            <td className="text-xs">
                              {job.succeededTemplate ? (
                                <div className="text-emerald-700 font-semibold">
                                  {job.succeededTemplate.name} (Step {job.succeededTemplate.step}/{job.totalSteps})
                                </div>
                              ) : job.status === 'skipped_cooldown' ? (
                                <div className="text-cyan-800">
                                  {job.blockedTemplateName
                                    ? `Duplicate "${job.blockedTemplateName}" blocked (${job.cooldownHours || 24}h)`
                                    : `Cooldown blocked (${job.cooldownHours || 24}h per-template limit)`}
                                  {job.lastError && (
                                    <div className="text-[11px] text-slate-500 truncate max-w-xs" title={job.lastError}>
                                      {job.lastError}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="text-slate-700">
                                  Attempted {(job.attempts || []).length}/{job.totalSteps}
                                  {job.lastError && (
                                    <div className="text-[11px] text-rose-600 truncate max-w-xs" title={job.lastError}>
                                      {job.lastError}
                                    </div>
                                  )}
                                </div>
                              )}
                            </td>
                            <td>
                              <span className={`badge uppercase text-[10px] ${JOB_STATUS_BADGE[job.status] || 'badge-slate'}`}>
                                {job.status}
                              </span>
                            </td>
                            <td className="text-xs text-slate-500">
                              {job.status === 'scheduled' && job.nextAttemptAt ? (
                                <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                                  <Clock className="w-3.5 h-3.5" />
                                  {new Date(job.nextAttemptAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              ) : (
                                <span>{new Date(job.updatedAt || job.createdAt).toLocaleString()}</span>
                              )}
                            </td>
                            <td className="text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                {job.status === 'scheduled' && (
                                  <button
                                    type="button"
                                    onClick={() => handleCancelJob(job._id)}
                                    className="btn-danger text-[11px] py-1 px-2.5"
                                    title="Cancel upcoming fallback retry"
                                  >
                                    <Ban className="w-3 h-3" />
                                    Cancel
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setExpandedJobId(isExpanded ? null : job._id)}
                                  className="btn-secondary text-[11px] py-1 px-2.5"
                                >
                                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                  Timeline
                                </button>
                              </div>
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="bg-slate-50/80">
                              <td colSpan="6" className="px-6 py-4 space-y-2.5">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                  Step-by-Step Attempt Log
                                </div>
                                {(job.attempts || []).length === 0 ? (
                                  <div className="text-xs text-slate-400">No attempts recorded yet.</div>
                                ) : (
                                  <div className="space-y-2">
                                    {job.attempts.map((att, idx) => (
                                      <div
                                        key={idx}
                                        className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs shadow-2xs"
                                      >
                                        <div>
                                          <span className="font-bold text-slate-900">
                                            Step {att.step}: {att.templateName} ({att.language})
                                          </span>
                                          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                                            Payload Values: {JSON.stringify(att.values || {})}
                                          </div>
                                          {att.error && (
                                            <div className="text-[11px] text-rose-600 mt-0.5">
                                              Error: {att.error} {att.traceId ? `(traceId: ${att.traceId})` : ''}
                                            </div>
                                          )}
                                        </div>
                                        <div className="text-right shrink-0">
                                          <span
                                            className={`badge uppercase text-[10px] ${
                                              att.status === 'success' ? 'badge-emerald' : 'badge-rose'
                                            }`}
                                          >
                                            {att.status} {att.httpStatus ? `(${att.httpStatus})` : ''}
                                          </span>
                                          <div className="text-[10px] text-slate-400 mt-1">
                                            {new Date(att.attemptedAt).toLocaleString()}
                                          </div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════════ */}
      {/* TAB 5: API & GATEWAY SETTINGS (Matches Settings.jsx)                  */}
      {/* ═════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'settings' && (
        <form onSubmit={handleSaveConfig} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card 1: External API Connection */}
          <div className="card-enterprise p-6 space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Server className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">GyanVaniAI External API</h2>
                  <p className="text-xs text-slate-500">Base endpoint and X-Template-Key authentication</p>
                </div>
              </div>
              {config.hasApiKey ? (
                <span className="badge badge-emerald">Connected</span>
              ) : (
                <span className="badge badge-rose">Missing Key</span>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                WhatsApp Templates API Base URL
              </label>
              <input
                type="url"
                value={config.apiBaseUrl}
                onChange={(e) => updateConfigField({ apiBaseUrl: e.target.value })}
                className="input-field text-xs font-mono"
              />
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-indigo-600" />
                  X-Template-Key Credential
                </span>
                <span className="badge badge-indigo">
                  {config.apiKeySource === 'database' ? 'DB Override' : config.apiKeySource === 'env' ? 'Server .env' : 'Not Set'}
                </span>
              </div>
              {config.apiKeyMasked && (
                <p className="text-[11px] font-mono text-slate-500">
                  Active Key: {config.apiKeyMasked}
                </p>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={newApiKeyInput}
                  onChange={(e) => {
                    setNewApiKeyInput(e.target.value);
                    setDirty(true);
                  }}
                  placeholder="Enter new X-Template-Key to override..."
                  className="input-field text-xs font-mono flex-1"
                />
                {config.hasCustomApiKey && (
                  <button
                    type="button"
                    onClick={handleClearCustomKey}
                    className="btn-danger text-xs py-2 px-3 whitespace-nowrap"
                  >
                    Reset to .env
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Card 2: Retry & Scope Rules */}
          <div className="card-enterprise p-6 space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Fallback &amp; Phone Policy</h2>
                  <p className="text-xs text-slate-500">Retry timing, phone formatting, and form triggers</p>
                </div>
              </div>
              <span className="badge badge-cyan">
                <ShieldCheck className="w-3 h-3" />
                Enforced
              </span>
            </div>

            <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <p className="text-xs font-bold text-slate-900">Auto-Trigger on Website Form Submission</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Automatically send Step 1 when a lead submits any form with a phone number.
                </p>
              </div>
              <ToggleSwitch
                checked={config.enabled}
                onChange={(val) => updateConfigField({ enabled: val })}
                label="Enable Form Auto-Send"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Retry Gap (Minutes)
                </label>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={config.retryGapMinutes}
                  onChange={(e) => updateConfigField({ retryGapMinutes: Number(e.target.value) })}
                  className="input-field text-xs"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">Default: 10m before Step 2 &amp; 3</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Same-Template Cooldown (Hours)
                </label>
                <input
                  type="number"
                  min={0}
                  max={720}
                  value={config.cooldownHours ?? 24}
                  onChange={(e) => updateConfigField({ cooldownHours: Number(e.target.value) })}
                  className="input-field text-xs"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">Blocks same template 24h; allows 3 distinct templates</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Default Country Code
                </label>
                <input
                  type="text"
                  value={config.defaultCountryCode}
                  onChange={(e) => updateConfigField({ defaultCountryCode: e.target.value })}
                  placeholder="+91"
                  className="input-field text-xs font-mono"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">For 10-digit numbers</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Form Channel Scope
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: 'all', label: 'All Forms' },
                  { value: 'crm', label: 'SaaS CRM Only' },
                  { value: 'portfolio', label: 'Portfolio Only' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updateConfigField({ channelScope: opt.value })}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      config.channelScope === opt.value
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button type="submit" disabled={saving} className="btn-primary text-xs">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{saving ? 'Saving...' : 'Save Settings'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Manual WhatsApp Send Modal */}
      <WhatsappManualSendModal
        isOpen={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        selectedLeads={selectedLeadsObjects}
        initialTemplates={templates}
        onSent={() => {
          loadLeadsForPicker();
          loadJobs();
        }}
      />
    </div>
  );
}
