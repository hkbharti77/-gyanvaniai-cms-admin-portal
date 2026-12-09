
import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../../services/api';
import Modal from '../Modal';
import WhatsappPreviewBubble from './WhatsappPreviewBubble';
import {
  LEAD_FIELD_OPTIONS,
  makeTemplateKey,
  parseTemplateKey,
  buildDefaultMappingsForFields,
  extractLocalFieldsFromTemplate,
  isFlowTemplate,
} from './whatsappConstants';
import {
  MessageCircle,
  Send,
  Eye,
  AlertTriangle,
  Loader2,
  Phone,
  GitBranch,
  RefreshCw,
  Clock,
  CheckCircle2,
} from 'lucide-react';

export default function WhatsappManualSendModal({
  isOpen,
  onClose,
  selectedLeads = [],
  initialTemplates = [],
  onSent,
}) {
  const [templates, setTemplates] = useState(initialTemplates);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [mode, setMode] = useState('single'); // 'single' | 'fallback_chain'
  const [selectedTemplateKey, setSelectedTemplateKey] = useState('');
  const [templateDetails, setTemplateDetails] = useState(null);
  const [templateFields, setTemplateFields] = useState([]);
  const [templateWarning, setTemplateWarning] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const [variableMappings, setVariableMappings] = useState({});
  const [newStatus, setNewStatus] = useState('');

  const [previewing, setPreviewing] = useState(false);
  const [previewComponents, setPreviewComponents] = useState([]);
  const [previewValues, setPreviewValues] = useState({});
  const [previewError, setPreviewError] = useState(null);

  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const [sendResult, setSendResult] = useState(null);
  const [enforceCooldown, setEnforceCooldown] = useState(true);
  const [cooldownInfo, setCooldownInfo] = useState({ cooldownHours: 24, maxTemplatesPer24h: 3, statuses: {} });

  const leadsWithPhone = useMemo(
    () => selectedLeads.filter((l) => l.phone && String(l.phone).trim().length >= 7),
    [selectedLeads]
  );
  const leadsWithoutPhone = useMemo(
    () => selectedLeads.filter((l) => !l.phone || String(l.phone).trim().length < 7),
    [selectedLeads]
  );

  const compatibleTemplates = useMemo(
    () => templates.filter((t) => !isFlowTemplate(t)),
    [templates]
  );
  const flowTemplates = useMemo(
    () => templates.filter((t) => isFlowTemplate(t)),
    [templates]
  );
  const selectedTemplateObj = useMemo(() => {
    const { name, language } = parseTemplateKey(selectedTemplateKey);
    return templates.find((t) => t.name === name && t.language === language) || null;
  }, [templates, selectedTemplateKey]);
  const isSelectedUnsupportedFlow =
    mode === 'single' && (isFlowTemplate(selectedTemplateObj) || Boolean(templateWarning && templateWarning.includes('FLOW')));

  const loadTemplates = async () => {
    setLoadingTemplates(true);
    try {
      const data = await api.getWhatsappTemplates();
      const list = data.templates || [];
      setTemplates(list);
      if (list.length > 0 && !selectedTemplateKey) {
        const firstSafe =
          list.find((t) => t.status === 'APPROVED' && !isFlowTemplate(t)) ||
          list[0];
        setSelectedTemplateKey(makeTemplateKey(firstSafe.name, firstSafe.language));
      }
    } catch (err) {
      setSendError(err.message || 'Failed to load WhatsApp templates.');
    } finally {
      setLoadingTemplates(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setSendResult(null);
    setSendError(null);
    setPreviewError(null);
    setEnforceCooldown(true);

    const leadIds = selectedLeads.map((l) => l._id).filter(Boolean);
    if (leadIds.length > 0) {
      api.checkWhatsappCooldown(leadIds)
        .then((res) => {
          if (res) {
            setCooldownInfo({
              cooldownHours: res.cooldownHours ?? 24,
              maxTemplatesPer24h: res.maxTemplatesPer24h ?? 3,
              statuses: res.statuses || {},
            });
          }
        })
        .catch(() => {});
    } else {
      setCooldownInfo({ cooldownHours: 24, maxTemplatesPer24h: 3, statuses: {} });
    }

    if (initialTemplates.length > 0) {
      setTemplates(initialTemplates);
      if (!selectedTemplateKey) {
        const firstApproved =
          initialTemplates.find((t) => t.status === 'APPROVED' && !isFlowTemplate(t)) ||
          initialTemplates[0];
        if (firstApproved) {
          setSelectedTemplateKey(makeTemplateKey(firstApproved.name, firstApproved.language));
        }
      }
    } else {
      loadTemplates();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !selectedTemplateKey || mode !== 'single') return;
    const { name, language } = parseTemplateKey(selectedTemplateKey);
    if (!name || !language) return;

    let cancelled = false;
    async function fetchDetails() {
      setLoadingDetails(true);
      setTemplateWarning(null);
      setPreviewError(null);
      try {
        const data = await api.getWhatsappTemplateDetails(name, language);
        if (cancelled) return;
        const fields = Array.isArray(data.fields) ? data.fields : [];
        setTemplateDetails(data.template || null);
        setTemplateFields(fields);
        setTemplateWarning(data.unsupported ? (data.warning || 'Template uses unsupported components.') : null);
        setPreviewComponents(data.template?.components || []);
        setVariableMappings(buildDefaultMappingsForFields(fields));
      } catch (err) {
        if (cancelled) return;
        const fallback = templates.find((t) => t.name === name && t.language === language);
        const localFields = fallback ? extractLocalFieldsFromTemplate(fallback) : [];
        setTemplateDetails(fallback || null);
        setTemplateFields(localFields);
        setPreviewComponents(fallback?.components || []);
        setVariableMappings(buildDefaultMappingsForFields(localFields));
        setTemplateWarning(err.message);
      } finally {
        if (!cancelled) setLoadingDetails(false);
      }
    }

    fetchDetails();
    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedTemplateKey, mode]);

  const handleMappingChange = (fieldKey, patch) => {
    setVariableMappings((prev) => ({
      ...prev,
      [fieldKey]: {
        source: 'lead.name',
        staticValue: '',
        fallbackValue: '',
        ...(prev[fieldKey] || {}),
        ...patch,
      },
    }));
  };

  const handlePreview = async () => {
    const { name, language } = parseTemplateKey(selectedTemplateKey);
    if (!name || !language) return;

    setPreviewing(true);
    setPreviewError(null);
    try {
      const sampleLead = leadsWithPhone[0] || selectedLeads[0] || null;
      const res = await api.previewWhatsappTemplate(name, language, {
        variableMappings,
        leadId: sampleLead?._id || null,
        sampleLead,
      });
      setPreviewComponents(res.components || []);
      setPreviewValues(res.resolvedValues || {});
    } catch (err) {
      setPreviewError(err.message || 'Preview failed');
    } finally {
      setPreviewing(false);
    }
  };

  const handleSend = async () => {
    if (selectedLeads.length === 0) return;

    const { name, language } = parseTemplateKey(selectedTemplateKey);
    if (mode === 'single' && (!name || !language)) {
      setSendError('Please select a WhatsApp template.');
      return;
    }

    setSending(true);
    setSendError(null);
    setSendResult(null);
    try {
      const payload = {
        leadIds: selectedLeads.map((l) => l._id),
        mode,
        templateName: mode === 'single' ? name : '',
        language: mode === 'single' ? language : '',
        variableMappings: mode === 'single' ? variableMappings : {},
        newStatus: newStatus || null,
        enforceCooldown,
      };
      const res = await api.sendManualWhatsapp(payload);
      setSendResult(res);
      onSent?.(res);
    } catch (err) {
      setSendError(err.message || 'Failed to send WhatsApp messages.');
    } finally {
      setSending(false);
    }
  };

  const parsedSelected = parseTemplateKey(selectedTemplateKey);
  const selectedTemplateFullKey = parsedSelected?.name
    ? makeTemplateKey(parsedSelected.name, parsedSelected.language || 'en_US')
    : '';

  const leadCooldownSummary = useMemo(() => {
    const statuses = cooldownInfo.statuses || {};
    const maxPer24h = cooldownInfo.maxTemplatesPer24h || 3;
    const perLead = {};
    let blockedCount = 0;
    let otherHistoryCount = 0;

    for (const lead of leadsWithPhone) {
      const cd = statuses[lead._id];
      const sentTemplates = cd?.sentTemplates || [];
      const sameTemplateSent =
        mode === 'single' &&
        Boolean(selectedTemplateFullKey) &&
        sentTemplates.some(
          (t) =>
            t.key === selectedTemplateFullKey ||
            (t.name === parsedSelected.name && t.language === parsedSelected.language)
        );
      const fallbackBlocked =
        mode === 'fallback_chain' &&
        Boolean(cd?.hasActivePendingJob || (cd?.fallbackSentCount24h || 0) >= maxPer24h);
      const blocked = sameTemplateSent || fallbackBlocked;
      const otherSent = sentTemplates.length > 0 && !blocked;

      if (blocked) blockedCount++;
      if (otherSent) otherHistoryCount++;

      perLead[lead._id] = {
        cd,
        sentTemplates,
        sameTemplateSent,
        fallbackBlocked,
        blocked,
        otherSent,
      };
    }

    return { perLead, blockedCount, otherHistoryCount, maxPer24h };
  }, [cooldownInfo, leadsWithPhone, mode, selectedTemplateFullKey, parsedSelected.name, parsedSelected.language]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Manual WhatsApp Template Dispatch"
      subtitle={`Send WhatsApp messages to ${selectedLeads.length} selected lead${selectedLeads.length === 1 ? '' : 's'}`}
      icon={MessageCircle}
      maxWidth="max-w-4xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary text-xs"
          >
            {sendResult ? 'Close' : 'Cancel'}
          </button>
          {!sendResult && (
            <button
              type="button"
              disabled={sending || leadsWithPhone.length === 0 || (mode === 'single' && (!selectedTemplateKey || isSelectedUnsupportedFlow))}
              onClick={handleSend}
              className="btn-primary text-xs"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {sending
                ? 'Dispatching...'
                : mode === 'fallback_chain'
                ? `Run 3-Step Fallback Chain (${leadsWithPhone.length})`
                : `Send WhatsApp Now (${leadsWithPhone.length})`}
            </button>
          )}
        </>
      }
    >
      {/* Selected Recipients Summary */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-bold text-slate-800">
            <Phone className="w-4 h-4 text-indigo-600" />
            <span>
              {leadsWithPhone.length} lead{leadsWithPhone.length === 1 ? '' : 's'} with phone
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {leadCooldownSummary.blockedCount > 0 && (
              <span className="badge badge-amber">
                <Clock className="w-3 h-3" />
                {leadCooldownSummary.blockedCount} duplicate in {cooldownInfo.cooldownHours}h
              </span>
            )}
            {leadCooldownSummary.otherHistoryCount > 0 && (
              <span className="badge badge-cyan">
                <CheckCircle2 className="w-3 h-3" />
                {leadCooldownSummary.otherHistoryCount} other template sent (new allowed)
              </span>
            )}
            {leadsWithoutPhone.length > 0 && (
              <span className="badge badge-amber">
                {leadsWithoutPhone.length} missing phone (skipped)
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
          {selectedLeads.map((lead) => {
            const info = leadCooldownSummary.perLead[lead._id];
            const sentNames = (info?.sentTemplates || []).map((t) => t.name).join(', ');
            return (
              <span
                key={lead._id}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] border ${
                  !lead.phone
                    ? 'bg-slate-100 border-slate-200 text-slate-400 line-through'
                    : info?.blocked
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : info?.otherSent
                    ? 'bg-cyan-50/70 border-cyan-200 text-cyan-900'
                    : 'bg-white border-slate-200 text-slate-800 shadow-2xs'
                }`}
                title={
                  info?.sameTemplateSent
                    ? `Same template "${parsedSelected.name}" already sent within ${cooldownInfo.cooldownHours}h`
                    : info?.fallbackBlocked
                    ? `Already reached ${info?.cd?.fallbackSentCount24h || 0}/${leadCooldownSummary.maxPer24h} form template sends (or active job running)`
                    : info?.otherSent
                    ? `Previously sent in 24h: ${sentNames}. Selecting a different template will send immediately.`
                    : undefined
                }
              >
                <span className="font-semibold">{lead.name}</span>
                <span className="font-mono text-[10px] text-slate-500">{lead.phone || 'No phone'}</span>
                {info?.blocked ? (
                  <span className="text-[9px] font-bold uppercase px-1 rounded bg-amber-200/80 text-amber-900">
                    {info.sameTemplateSent ? 'Same Sent' : '24h Limit'}
                  </span>
                ) : info?.otherSent ? (
                  <span className="text-[9px] font-bold uppercase px-1 rounded bg-cyan-200/70 text-cyan-900">
                    {info.sentTemplates.length} Sent · Diff OK
                  </span>
                ) : null}
              </span>
            );
          })}
        </div>

        {cooldownInfo.cooldownHours > 0 && (leadCooldownSummary.blockedCount > 0 || leadCooldownSummary.otherHistoryCount > 0) && !sendResult && (
          <label className="flex items-center gap-2 pt-2 border-t border-slate-200 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={enforceCooldown}
              onChange={(e) => setEnforceCooldown(e.target.checked)}
              className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
            />
            <span>
              {mode === 'single' ? (
                <>
                  <strong>Skip duplicate of &ldquo;{parsedSelected?.name || 'selected template'}&rdquo; within {cooldownInfo.cooldownHours}h</strong>{' '}
                  (other templates still send immediately — uncheck to resend the same template)
                </>
              ) : (
                <>
                  <strong>Skip already-sent fallback templates &amp; {leadCooldownSummary.maxPer24h}-send 24h limit</strong>{' '}
                  (uncheck to override manually)
                </>
              )}
            </span>
          </label>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setMode('single')}
          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
            mode === 'single'
              ? 'bg-indigo-50/70 border-indigo-400 ring-2 ring-indigo-500/20'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2 font-bold text-xs text-slate-900">
            <MessageCircle className="w-4 h-4 text-indigo-600" />
            Send Specific Template Now
          </div>
          <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
            Pick an approved template, map lead variables, preview live, and send immediately.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setMode('fallback_chain')}
          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
            mode === 'fallback_chain'
              ? 'bg-indigo-50/70 border-indigo-400 ring-2 ring-indigo-500/20'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2 font-bold text-xs text-slate-900">
            <GitBranch className="w-4 h-4 text-indigo-600" />
            Run 3-Template Fallback Chain
          </div>
          <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
            Starts configured Step 1 now; triggers Step 2 &amp; Step 3 at 10-min intervals only on failure.
          </p>
        </button>
      </div>

      {sendError && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{sendError}</span>
        </div>
      )}

      {/* Results Display After Dispatch */}
      {sendResult && (
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="badge badge-emerald">Sent: {sendResult.sentCount || 0}</span>
            {sendResult.scheduledCount > 0 && (
              <span className="badge badge-amber">Retry Scheduled (10m): {sendResult.scheduledCount}</span>
            )}
            {sendResult.failedCount > 0 && (
              <span className="badge badge-rose">Failed: {sendResult.failedCount}</span>
            )}
            {sendResult.skippedCount > 0 && (
              <span className="badge badge-slate">
                Skipped: {sendResult.skippedCount}
                {sendResult.skippedCooldownCount > 0 ? ` (${sendResult.skippedCooldownCount} cooldown)` : ''}
              </span>
            )}
          </div>

          <div className="max-h-48 overflow-y-auto divide-y divide-slate-200 bg-white rounded-xl border border-slate-200">
            {(sendResult.results || []).map((r, idx) => (
              <div key={idx} className="p-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-900">{r.name}</span>
                  <span className="ml-2 font-mono text-[11px] text-slate-500">{r.phone || 'No phone'}</span>
                  {r.error && <div className="text-[11px] text-rose-600 mt-0.5">{r.error}</div>}
                </div>
                <span
                  className={`badge uppercase text-[10px] ${
                    r.status === 'sent'
                      ? 'badge-emerald'
                      : r.status === 'retry_scheduled'
                      ? 'badge-amber'
                      : r.status === 'failed'
                      ? 'badge-rose'
                      : 'badge-slate'
                  }`}
                >
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Single Template Configurator */}
      {!sendResult && mode === 'single' && (
        <div className="space-y-4">
          <div className="flex items-end gap-2.5">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Select WhatsApp Template
              </label>
              <select
                value={selectedTemplateKey}
                onChange={(e) => setSelectedTemplateKey(e.target.value)}
                disabled={loadingTemplates}
                className="input-field text-xs"
              >
                <option value="">-- Choose a template --</option>
                {compatibleTemplates.length > 0 && (
                  <optgroup label="Compatible Templates (Supported by WhatsApp API)">
                    {compatibleTemplates.map((t) => (
                      <option key={makeTemplateKey(t.name, t.language)} value={makeTemplateKey(t.name, t.language)}>
                        {t.name} ({t.language}) • {t.category} • {t.status}
                      </option>
                    ))}
                  </optgroup>
                )}
                {flowTemplates.length > 0 && (
                  <optgroup label="Unsupported Templates (Contains FLOW Button — Rejected by API)">
                    {flowTemplates.map((t) => (
                      <option key={makeTemplateKey(t.name, t.language)} value={makeTemplateKey(t.name, t.language)} disabled>
                        {t.name} ({t.language}) • FLOW button unsupported by API
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
            <button
              type="button"
              onClick={loadTemplates}
              disabled={loadingTemplates}
              className="btn-secondary text-xs py-2.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingTemplates ? 'animate-spin' : ''}`} />
              Sync
            </button>
          </div>

          {isSelectedUnsupportedFlow && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Template Blocked: Unsupported button type FLOW</div>
                <div>
                  The external API (<code className="font-mono">api.gyanvaniai.com</code>) rejects templates containing WhatsApp <strong>FLOW</strong> buttons. Select a compatible template above (e.g. <code className="font-mono">whatsapp_automation_20_discount_v1</code>, <code className="font-mono">twenty_percent_off_promo_v1</code>, or <code className="font-mono">hello_world</code>).
                </div>
              </div>
            </div>
          )}

          {loadingDetails ? (
            <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              Loading template variable schema...
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Field Mapping */}
              <div className="lg:col-span-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Template Variables ({templateFields.length})
                  </h4>
                  <button
                    type="button"
                    onClick={handlePreview}
                    disabled={previewing || !selectedTemplateKey}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {previewing ? 'Rendering...' : 'Render Live Preview'}
                  </button>
                </div>

                {templateFields.length === 0 ? (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                    This template has no dynamic placeholders.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {templateFields.map((field) => {
                      const mapVal = variableMappings[field.key] || {
                        source: 'lead.name',
                        staticValue: '',
                        fallbackValue: '',
                      };
                      return (
                        <div key={field.key} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-mono font-bold text-slate-800">{field.key}</span>
                            <span className="text-slate-400">
                              {field.type} • {field.required ? 'Required' : 'Optional'}
                            </span>
                          </div>
                          <select
                            value={mapVal.source}
                            onChange={(e) => handleMappingChange(field.key, { source: e.target.value })}
                            className="input-field text-xs py-1.5"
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
                              onChange={(e) => handleMappingChange(field.key, { staticValue: e.target.value })}
                              placeholder={field.example ? `e.g. ${field.example}` : 'Enter custom text or URL...'}
                              className="input-field text-xs py-1.5"
                            />
                          ) : (
                            <input
                              type="text"
                              value={mapVal.fallbackValue}
                              onChange={(e) => handleMappingChange(field.key, { fallbackValue: e.target.value })}
                              placeholder="Fallback if lead field is empty (optional)"
                              className="input-field text-xs py-1.5"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Optional Lead Status Update */}
                <div className="pt-1">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                    Update Lead Status After Send (Optional)
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="input-field text-xs py-2"
                  >
                    <option value="">Keep current lead status</option>
                    <option value="contacted">Mark as Contacted</option>
                    <option value="in_progress">Mark as In Progress</option>
                    <option value="qualified">Mark as Qualified</option>
                  </select>
                </div>
              </div>

              {/* Right: Live WhatsApp Preview */}
              <div className="lg:col-span-6">
                <WhatsappPreviewBubble
                  components={previewComponents}
                  headerImageUrl={previewValues['header.mediaUrl'] || variableMappings['header.mediaUrl']?.staticValue || ''}
                  warning={templateWarning}
                  error={previewError}
                  title="1st Lead Preview"
                  templateName={parsedSelected.name}
                  language={parsedSelected.language}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
