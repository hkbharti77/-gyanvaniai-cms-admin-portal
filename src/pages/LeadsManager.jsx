import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
  Inbox,
  Search,
  Filter,
  Download,
  RefreshCw,
  Trash2,
  CheckCircle,
  AlertTriangle,
  Clock,
  Building,
  Mail,
  Phone,
  MessageSquare,
  ShieldCheck,
  ChevronRight,
  X,
  ExternalLink,
  Flame,
  Send,
  User,
  PlusCircle,
  Eye,
  Check,
  FileText,
  Scale,
  Sparkles,
  MessageCircle,
} from 'lucide-react';
import WhatsappManualSendModal from '../components/whatsapp/WhatsappManualSendModal';

const EMAIL_TEMPLATES = {
  project_pitch: {
    id: 'project_pitch',
    label: '🚀 Project Pitch & Next Steps',
    getSubject: (lead) => {
      if (lead.channel === 'portfolio') {
        return `Re: Technical Consultation & Project Inquiry — Himanshu Bharti [Ref: ${lead.subject || lead.company || 'Inquest'}]`;
      }
      return `Next Steps & Project Discussion — GyanVaniAi [Ref: ${lead.subject || lead.company || 'Inquiry'}]`;
    },
    getBody: (lead) => {
      if (lead.channel === 'portfolio') {
        return `Hi ${lead.name || 'there'},

Thank you for reaching out via my portfolio website regarding your engineering and systems development requirements.

I reviewed your inquiry and would be delighted to collaborate. I specialize in fullstack architectures, high-performance backends, AI agents, and production web applications.

Could you share a bit more context regarding the project scope, timeline, and preferred deliverables? Or if you prefer, let me know a convenient time for a brief 15-minute call or Google Meet this week to discuss details.

Looking forward to connecting!`;
      }
      return `Hi ${lead.name || 'there'},

Thank you for reaching out to GyanVaniAi regarding your project requirements. We reviewed your inquiry and would be delighted to collaborate with you.

At GyanVaniAi, we specialize in building scalable software systems, AI-powered automation, and custom cloud architectures designed for rapid growth.

Could you share a bit more detail about your target timeline and desired launch date? Alternatively, let us know a convenient time for a quick 15-minute discovery call this week to talk through your requirements in detail.

Looking forward to speaking with you!`;
    },
  },
  requirements_discovery: {
    id: 'requirements_discovery',
    label: '📋 Requirements Discovery',
    getSubject: (lead) => `Project Scope & Requirement Discovery — ${lead.company || lead.name}`,
    getBody: (lead) =>
`Hi ${lead.name || 'there'},

Thank you for connecting with us! To help our solutions engineering team assess your architecture and prepare an accurate proposal and roadmap, could you please provide a few more details on:

1. Target timeline & ideal launch milestone
2. Key must-have features and deliverables
3. Preferred technology stack, hosting, or existing integrations
4. Estimated team size or budget parameters

Feel free to reply directly to this email, or share your availability for a brief consultation call.`,
  },
  nda_bilateral: {
    id: 'nda_bilateral',
    label: '⚖️ Mutual NDA Protocol',
    getSubject: (lead) => `Mutual Non-Disclosure Agreement (NDA) Execution — ${lead.company || lead.name}`,
    getBody: (lead) =>
`Hi ${lead.name || 'there'},

Thank you for submitting your project inquest. We noted your request for a Mutual Non-Disclosure Agreement (NDA) prior to disclosing confidential technical architecture and codebase specifications.

We take intellectual property and confidentiality with utmost priority. We are ready to execute our standard bilateral mutual NDA, or alternatively review your organization's standard draft.

Please reply with your preferred corporate details or counter-signatory info so we can execute the agreement and transition immediately into deep-dive technical discovery.`,
  },
  custom: {
    id: 'custom',
    label: '✍️ Custom Reply',
    getSubject: (lead) => `Re: ${lead.subject || (lead.channel === 'portfolio' ? 'Technical Inquest via hkbharti77.website' : 'Inquiry regarding GyanVaniAi')}`,
    getBody: (lead) =>
`Hi ${lead.name || 'there'},

Thank you for contacting us regarding your inquiry.

`,
  },
};

const STATUS_CONFIG = {
  new: { label: 'New', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  contacted: { label: 'Contacted', bg: 'bg-blue-50 text-blue-700 border-blue-200', dot: 'bg-blue-500' },
  client_replied: { label: '💬 Client Replied', bg: 'bg-teal-50 text-teal-800 border-teal-300 font-bold', dot: 'bg-teal-500' },
  in_progress: { label: 'In Progress', bg: 'bg-indigo-50 text-indigo-700 border-indigo-200', dot: 'bg-indigo-500' },
  qualified: { label: 'Qualified', bg: 'bg-purple-50 text-purple-700 border-purple-200', dot: 'bg-purple-500' },
  converted: { label: 'Converted', bg: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  closed: { label: 'Closed', bg: 'bg-slate-100 text-slate-700 border-slate-200', dot: 'bg-slate-400' },
  spam: { label: 'Spam', bg: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500' },
};

const PRIORITY_CONFIG = {
  urgent: { label: 'Urgent', bg: 'bg-rose-100 text-rose-800' },
  high: { label: 'High', bg: 'bg-amber-100 text-amber-800' },
  medium: { label: 'Medium', bg: 'bg-indigo-100 text-indigo-800' },
  low: { label: 'Low', bg: 'bg-slate-100 text-slate-700' },
};

/**
 * Strips raw RFC 822 MIME headers, ARC-Seal/DKIM base64 lines, and trailing quoted history
 * so that only the human-written client message is displayed.
 */
function formatCleanDisplayMessage(rawText) {
  if (!rawText) return '(Empty message)';
  let text = String(rawText);

  // If raw email headers are at the beginning, strip everything before the actual message body
  if (text.includes('Received:') || text.includes('ARC-Seal:') || text.includes('DKIM-Signature:') || text.includes('Content-Type:')) {
    const lines = text.split('\n');
    const cleanLines = [];
    let inHeader = true;

    for (const l of lines) {
      const trimmed = l.trim();
      const isHeaderLine = /^(?:Received|ARC-[A-Za-z]+|DKIM-[A-Za-z]+|Authentication-Results|X-[A-Za-z-]+|Content-[A-Za-z-]+|MIME-Version|Return-Path|Delivered-To|Message-ID|In-Reply-To|References|From|To|Subject|Date):/i.test(trimmed);
      const isBlob = /^[A-Za-z0-9+/=]{40,}$/.test(trimmed) || /^(?:b|s|bh)=[A-Za-z0-9+/=;]+$/i.test(trimmed);
      const isBoundary = /^--+[A-Za-z0-9_-]+(?:--)?$/.test(trimmed);

      if (inHeader) {
        if (isHeaderLine || isBlob || isBoundary || trimmed.startsWith('for <') || trimmed.startsWith('by ') || trimmed === '') {
          continue;
        }
        inHeader = false;
        cleanLines.push(l);
      } else {
        if (!isBoundary && !isBlob && !isHeaderLine) {
          cleanLines.push(l);
        }
      }
    }
    text = cleanLines.join('\n');
  }

  // Strip trailing quote markers (e.g. "On ... wrote:")
  const wroteIdx = text.search(/\n(?:On\s+.+wrote:|\s*-+\s*Original Message\s*-+)/i);
  if (wroteIdx !== -1) {
    text = text.substring(0, wroteIdx);
  }

  // Strip lines starting with >
  text = text.split('\n').filter((l) => !/^\s*>+/.test(l)).join('\n');

  // Strip any accidental raw HTML tags
  text = text.replace(/<[^>]+>/g, '');

  return text.trim() || '(No plain text message content)';
}

export default function LeadsManager() {
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    new: 0,
    contacted: 0,
    inProgress: 0,
    qualified: 0,
    converted: 0,
    closed: 0,
    spam: 0,
    todayCount: 0,
    last30Days: 0,
    conversionRate: 0,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedChannel, setSelectedChannel] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedPriority, setSelectedPriority] = useState('all');
  const [selectedNda, setSelectedNda] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1, limit: 20 });
  const [actionError, setActionError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);

  // Detail Drawer State
  const [selectedLead, setSelectedLead] = useState(null);
  const [newNoteText, setNewNoteText] = useState('');
  const [addingNote, setAddingNote] = useState(false);
  const [quickReplyText, setQuickReplyText] = useState('');
  const [quickReplySending, setQuickReplySending] = useState(false);

  // Email Reply Modal State
  const [replyModalOpen, setReplyModalOpen] = useState(false);
  const [replyLead, setReplyLead] = useState(null);
  const [replySubject, setReplySubject] = useState('');
  const [replyMessage, setReplyMessage] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [replyStatus, setReplyStatus] = useState('contacted');
  const [replyTemplate, setReplyTemplate] = useState('project_pitch');

  // WhatsApp Selection & Manual Send Modal State
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);
  const [whatsappModalOpen, setWhatsappModalOpen] = useState(false);
  const [whatsappTargetLeads, setWhatsappTargetLeads] = useState([]);

  // Load leads and stats
  const loadData = async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    setActionError(null);

    try {
      const [statsData, listData] = await Promise.all([
        api.getLeadStats({ channel: selectedChannel }),
        api.getLeads({
          page,
          limit: 20,
          search: searchTerm,
          channel: selectedChannel,
          status: selectedStatus,
          priority: selectedPriority,
          ndaRequired: selectedNda === 'nda' ? 'true' : undefined,
        }),
      ]);

      setStats(statsData || {});
      setLeads(listData.leads || []);
      setPagination(listData.pagination || { total: 0, totalPages: 1, limit: 20 });
    } catch (err) {
      console.error('Failed to load leads:', err);
      setActionError(err.message || 'Failed to load leads.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [page, selectedChannel, selectedStatus, selectedPriority, selectedNda]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadData();
  };

  const handleStatusChange = async (leadId, nextStatus) => {
    try {
      await api.updateLead(leadId, { status: nextStatus });
      setLeads((prev) =>
        prev.map((l) => (l._id === leadId ? { ...l, status: nextStatus, updatedAt: new Date().toISOString() } : l))
      );
      if (selectedLead && selectedLead._id === leadId) {
        setSelectedLead((prev) => ({ ...prev, status: nextStatus }));
      }
      setActionSuccess('Lead status updated.');
      setTimeout(() => setActionSuccess(null), 2500);
      // Reload stats silently
      api.getLeadStats({ channel: selectedChannel }).then((s) => setStats(s || {}));
    } catch (err) {
      setActionError(err.message || 'Failed to update status.');
    }
  };

  const handlePriorityChange = async (leadId, nextPriority) => {
    try {
      await api.updateLead(leadId, { priority: nextPriority });
      setLeads((prev) =>
        prev.map((l) => (l._id === leadId ? { ...l, priority: nextPriority } : l))
      );
      if (selectedLead && selectedLead._id === leadId) {
        setSelectedLead((prev) => ({ ...prev, priority: nextPriority }));
      }
      setActionSuccess('Priority updated.');
      setTimeout(() => setActionSuccess(null), 2500);
    } catch (err) {
      setActionError(err.message || 'Failed to update priority.');
    }
  };

  const handleDelete = async (lead) => {
    if (!window.confirm(`Permanently delete inquiry from "${lead.name}" (${lead.email})? This action cannot be undone.`)) {
      return;
    }

    try {
      await api.deleteLead(lead._id);
      setActionSuccess(`Deleted lead from ${lead.name}.`);
      if (selectedLead && selectedLead._id === lead._id) {
        setSelectedLead(null);
      }
      setTimeout(() => setActionSuccess(null), 3000);
      loadData(true);
    } catch (err) {
      setActionError(err.message || 'Failed to delete lead.');
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newNoteText.trim() || !selectedLead) return;

    setAddingNote(true);
    try {
      const res = await api.addLeadNote(selectedLead._id, newNoteText.trim());
      if (res.note) {
        setSelectedLead((prev) => ({
          ...prev,
          notes: [...(prev.notes || []), res.note],
        }));
        setNewNoteText('');
        setActionSuccess('Note added successfully.');
        setTimeout(() => setActionSuccess(null), 2500);
      }
    } catch (err) {
      setActionError(err.message || 'Failed to add note.');
    } finally {
      setAddingNote(false);
    }
  };

  const handleOpenLeadDrawer = async (lead) => {
    setSelectedLead(lead);
    setQuickReplyText('');
    if (lead.unreadClientReplies > 0) {
      try {
        await api.markLeadMessagesRead(lead._id);
        setLeads((prev) =>
          prev.map((l) => (l._id === lead._id ? { ...l, unreadClientReplies: 0 } : l))
        );
        setSelectedLead((prev) => (prev ? { ...prev, unreadClientReplies: 0 } : null));
      } catch (err) {
        console.warn('Failed to mark lead messages read:', err);
      }
    }
  };

  const handleSendQuickReply = async (e) => {
    e.preventDefault();
    if (!quickReplyText.trim() || !selectedLead) return;

    setQuickReplySending(true);
    setActionError(null);
    try {
      const subject = `Re: ${selectedLead.subject || (selectedLead.channel === 'portfolio' ? 'Technical Consultation & Architecture' : 'GyanVaniAi Solutions Discussion')}`;
      const res = await api.replyToLead(selectedLead._id, {
        subject,
        message: quickReplyText.trim(),
        newStatus: 'contacted',
      });

      if (res.lead) {
        setSelectedLead(res.lead);
        setLeads((prev) => prev.map((l) => (l._id === res.lead._id ? res.lead : l)));
      }
      setQuickReplyText('');
      setActionSuccess(`Reply dispatched to ${selectedLead.name} (${selectedLead.email}).`);
      setTimeout(() => setActionSuccess(null), 3000);
      loadData(true);
    } catch (err) {
      setActionError(err.message || 'Failed to send reply.');
    } finally {
      setQuickReplySending(false);
    }
  };

  const openReplyModal = (lead, defaultTemplate = 'project_pitch') => {
    setReplyLead(lead);
    const tmpl = lead.ndaRequired ? 'nda_bilateral' : defaultTemplate;
    setReplyTemplate(tmpl);
    const chosen = EMAIL_TEMPLATES[tmpl] || EMAIL_TEMPLATES.project_pitch;
    setReplySubject(chosen.getSubject(lead));
    setReplyMessage(chosen.getBody(lead));
    setReplyStatus(lead.status === 'new' ? 'contacted' : lead.status);
    setReplyModalOpen(true);
  };

  const handleTemplateChange = (templateId) => {
    setReplyTemplate(templateId);
    const chosen = EMAIL_TEMPLATES[templateId];
    if (chosen && replyLead) {
      setReplySubject(chosen.getSubject(replyLead));
      setReplyMessage(chosen.getBody(replyLead));
    }
  };

  const handleSendEmailReply = async (e) => {
    e.preventDefault();
    if (!replyLead || !replySubject.trim() || !replyMessage.trim()) return;

    setSendingReply(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const res = await api.replyToLead(replyLead._id, {
        subject: replySubject.trim(),
        message: replyMessage.trim(),
        newStatus: replyStatus,
      });

      if (res.success) {
        setActionSuccess(`Email successfully sent to ${replyLead.name} (${replyLead.email})!`);
        setTimeout(() => setActionSuccess(null), 4000);

        // Update lead in local state
        setLeads((prev) =>
          prev.map((l) => (l._id === replyLead._id ? res.lead : l))
        );

        // If drawer is currently open for this lead, update it
        if (selectedLead && selectedLead._id === replyLead._id) {
          setSelectedLead(res.lead);
        }

        setReplyModalOpen(false);
        setReplyLead(null);
        // Silently reload stats
        api.getLeadStats({ channel: selectedChannel }).then((s) => setStats(s || {}));
      } else {
        setActionError(res.error || 'Failed to send email.');
      }
    } catch (err) {
      setActionError(err.message || 'Failed to dispatch email.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleExportCsv = () => {
    const exportUrl = api.getExportLeadsUrl(selectedStatus, selectedChannel);
    window.open(exportUrl, '_blank');
  };

  const toggleLeadSelect = (leadId) => {
    setSelectedLeadIds((prev) =>
      prev.includes(leadId) ? prev.filter((id) => id !== leadId) : [...prev, leadId]
    );
  };

  const allOnPageSelected =
    leads.length > 0 && leads.every((l) => selectedLeadIds.includes(l._id));

  const toggleSelectAllOnPage = () => {
    if (allOnPageSelected) {
      const pageIds = new Set(leads.map((l) => l._id));
      setSelectedLeadIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const merged = new Set([...selectedLeadIds, ...leads.map((l) => l._id)]);
      setSelectedLeadIds(Array.from(merged));
    }
  };

  const openWhatsappForLeads = (targetList) => {
    if (!targetList || targetList.length === 0) return;
    setWhatsappTargetLeads(targetList);
    setWhatsappModalOpen(true);
  };

  const openWhatsappForSelected = () => {
    const chosen = leads.filter((l) => selectedLeadIds.includes(l._id));
    openWhatsappForLeads(chosen);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
            <Inbox className="w-7 h-7 text-indigo-600" />
            Leads &amp; Customer Inquiries
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Enterprise-grade inbound lead ingestion, deduplication telemetry, and DPDP Act 2023 consent records.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              setRefreshing(true);
              loadData(true);
            }}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 shadow-xs"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-sm transition-all"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Notifications */}
      {actionSuccess && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {actionError && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Leads</span>
            <div className="w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
              <Inbox className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{stats.total || 0}</span>
            <span className="text-xs text-slate-500 font-medium">all-time inquiries</span>
          </div>
        </div>

        <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">New / Unread</span>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600">
              <Flame className="w-5 h-5 text-emerald-600" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-600">{stats.new || 0}</span>
            <span className="text-xs text-slate-500 font-medium">awaiting response</span>
          </div>
        </div>

        <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">In Progress</span>
            <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-blue-600">{(stats.contacted || 0) + (stats.inProgress || 0)}</span>
            <span className="text-xs text-slate-500 font-medium">active dialogue</span>
          </div>
        </div>

        <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Converted</span>
            <div className="w-9 h-9 rounded-lg bg-purple-50 flex items-center justify-center text-purple-600">
              <Check className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-purple-600">{stats.converted || 0}</span>
            <span className="text-xs text-slate-500 font-medium">won deals</span>
          </div>
        </div>

        <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Conversion Rate</span>
            <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-amber-600">{stats.conversionRate || 0}%</span>
            <span className="text-xs text-slate-500 font-medium">pipeline velocity</span>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full md:max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by prospect name, email, company or message..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </form>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Channel Filter */}
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={selectedChannel}
              onChange={(e) => {
                setSelectedChannel(e.target.value);
                setPage(1);
              }}
              className="text-sm font-medium border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            >
              <option value="all">All Channels</option>
              <option value="portfolio">💼 Portfolio Website</option>
              <option value="crm">🏢 SaaS CRM Portal</option>
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            >
              <option value="all">All Statuses</option>
              <option value="new">New</option>
              <option value="client_replied">💬 Client Replied</option>
              <option value="contacted">Contacted</option>
              <option value="in_progress">In Progress</option>
              <option value="qualified">Qualified</option>
              <option value="converted">Converted</option>
              <option value="closed">Closed</option>
              <option value="spam">Spam</option>
            </select>
          </div>

          {/* Priority Filter */}
          <div>
            <select
              value={selectedPriority}
              onChange={(e) => {
                setSelectedPriority(e.target.value);
                setPage(1);
              }}
              className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            >
              <option value="all">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          {/* NDA Agreement Filter */}
          <div>
            <select
              value={selectedNda}
              onChange={(e) => {
                setSelectedNda(e.target.value);
                setPage(1);
              }}
              className={`text-sm border rounded-lg px-3 py-2 font-medium transition-colors focus:outline-hidden focus:ring-2 ${
                selectedNda === 'nda'
                  ? 'bg-amber-50 text-amber-900 border-amber-300 ring-amber-500/20'
                  : 'bg-white text-slate-700 border-slate-200 focus:ring-indigo-500/20 focus:border-indigo-500'
              }`}
            >
              <option value="all">All Agreements</option>
              <option value="nda">⚖️ NDA Required Only {stats.ndaCount ? `(${stats.ndaCount})` : ''}</option>
            </select>
          </div>

          {(searchTerm || selectedChannel !== 'all' || selectedStatus !== 'all' || selectedPriority !== 'all' || selectedNda !== 'all') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedChannel('all');
                setSelectedStatus('all');
                setSelectedPriority('all');
                setSelectedNda('all');
                setPage(1);
              }}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Bulk WhatsApp Selection Bar */}
      {selectedLeadIds.length > 0 && (
        <div className="p-3.5 bg-indigo-50/90 border border-indigo-200 rounded-xl shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-bold text-indigo-950">
            <MessageCircle className="w-4 h-4 text-indigo-600" />
            <span>{selectedLeadIds.length} lead{selectedLeadIds.length === 1 ? '' : 's'} selected</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openWhatsappForSelected}
              className="btn-primary text-xs py-1.5 px-3.5"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Send WhatsApp Template ({selectedLeadIds.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedLeadIds([])}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Leads Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-semibold text-slate-500 tracking-wider">
              <tr>
                <th className="pl-5 pr-2 py-3.5 w-10">
                  <input
                    type="checkbox"
                    checked={allOnPageSelected}
                    onChange={toggleSelectAllOnPage}
                    title="Select all leads on this page"
                    className="w-4 h-4 accent-emerald-600 cursor-pointer rounded"
                  />
                </th>
                <th className="px-6 py-3.5">Prospect</th>
                <th className="px-6 py-3.5">Company &amp; Phone</th>
                <th className="px-6 py-3.5">Inquiry Details</th>
                <th className="px-6 py-3.5">Priority</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Received</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && leads.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-6 py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-500" />
                    Loading leads database...
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-6 py-12 text-center text-slate-400">
                    <Inbox className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    No customer leads match the current criteria.
                  </td>
                </tr>
              ) : (
                leads.map((lead) => {
                  const statusInfo = STATUS_CONFIG[lead.status] || STATUS_CONFIG.new;
                  const priorityInfo = PRIORITY_CONFIG[lead.priority] || PRIORITY_CONFIG.medium;
                  const isRowSelected = selectedLeadIds.includes(lead._id);
                  return (
                    <tr key={lead._id} className={`transition-colors ${isRowSelected ? 'bg-emerald-50/50' : 'hover:bg-slate-50/70'}`}>
                      <td className="pl-5 pr-2 py-4">
                        <input
                          type="checkbox"
                          checked={isRowSelected}
                          onChange={() => toggleLeadSelect(lead._id)}
                          aria-label={`Select ${lead.name}`}
                          className="w-4 h-4 accent-emerald-600 cursor-pointer rounded"
                        />
                      </td>
                      {/* Prospect */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-slate-900">{lead.name}</span>
                          {lead.unreadClientReplies > 0 && (
                            <span
                              title={`${lead.unreadClientReplies} unread client reply`}
                              className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-600 text-white animate-pulse shadow-xs"
                            >
                              💬 {lead.unreadClientReplies} New Reply
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              lead.channel === 'portfolio'
                                ? 'bg-purple-100 text-purple-700 border border-purple-200'
                                : 'bg-blue-100 text-blue-700 border border-blue-200'
                            }`}
                          >
                            {lead.channel === 'portfolio' ? 'Portfolio' : 'SaaS CRM'}
                          </span>
                          {lead.ndaRequired && (
                            <span
                              title="Mutual Non-Disclosure Agreement (NDA) requested by prospect prior to review"
                              className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1 shrink-0 shadow-2xs"
                            >
                              <Scale className="w-2.5 h-2.5 text-amber-700" />
                              NDA Required
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 font-mono mt-0.5">{lead.email}</div>
                        <span className="inline-block mt-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {lead.source === 'website_demo_modal' ? 'Demo Modal' : lead.source === 'portfolio_contact_form' ? 'Portfolio Form' : 'Contact Form'}
                        </span>
                      </td>

                      {/* Company & Phone */}
                      <td className="px-6 py-4 text-slate-600">
                        {lead.company ? (
                          <div className="flex items-center gap-1.5 font-medium text-slate-800 text-xs">
                            <Building className="w-3.5 h-3.5 text-slate-400" />
                            {lead.company}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs italic">Individual</span>
                        )}
                        {lead.phone && (
                          <a
                            href={`https://wa.me/${lead.phone.replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 text-xs text-emerald-600 hover:text-emerald-700 mt-1 font-mono font-medium"
                          >
                            <Phone className="w-3 h-3 text-emerald-500" />
                            {lead.phone}
                          </a>
                        )}
                      </td>

                      {/* Message Preview */}
                      <td className="px-6 py-4">
                        <div
                          onClick={() => handleOpenLeadDrawer(lead)}
                          className="text-xs text-slate-700 max-w-xs truncate cursor-pointer hover:text-indigo-600"
                          title="Click to view full message & conversation stream"
                        >
                          {lead.message}
                        </div>
                        {lead.dedupeHits > 0 && (
                          <span className="text-[10px] text-amber-600 font-semibold mt-0.5 block">
                            ↻ {lead.dedupeHits} duplicate submit prevented
                          </span>
                        )}
                      </td>

                      {/* Priority */}
                      <td className="px-6 py-4">
                        <select
                          value={lead.priority || 'medium'}
                          onChange={(e) => handlePriorityChange(lead._id, e.target.value)}
                          className={`text-xs font-semibold px-2 py-1 rounded-md border-0 cursor-pointer ${priorityInfo.bg}`}
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                          <option value="urgent">Urgent</option>
                        </select>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4">
                        <select
                          value={lead.status}
                          onChange={(e) => handleStatusChange(lead._id, e.target.value)}
                          className={`text-xs font-semibold px-2.5 py-1 rounded-full border cursor-pointer ${statusInfo.bg}`}
                        >
                          <option value="new">New</option>
                          <option value="client_replied">💬 Client Replied</option>
                          <option value="contacted">Contacted</option>
                          <option value="in_progress">In Progress</option>
                          <option value="qualified">Qualified</option>
                          <option value="converted">Converted</option>
                          <option value="closed">Closed</option>
                          <option value="spam">Spam</option>
                        </select>
                      </td>

                      {/* Received Date & DPDP */}
                      <td className="px-6 py-4 text-xs text-slate-500 whitespace-nowrap">
                        <div>{new Date(lead.createdAt).toLocaleDateString()}</div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(lead.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        {lead.consent?.granted && (
                          <span
                            className="inline-flex items-center gap-1 text-[10px] text-emerald-600 font-medium mt-0.5"
                            title={`DPDP Act 2023 Consent Recorded: ${new Date(lead.consent.recordedAt).toLocaleString()}`}
                          >
                            <ShieldCheck className="w-3 h-3" /> DPDP
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openWhatsappForLeads([lead])}
                            className="p-1.5 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            title="Send WhatsApp Template to Lead"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openReplyModal(lead)}
                            className="p-1.5 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg transition-colors"
                            title="Reply to Lead via Email"
                          >
                            <Send className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenLeadDrawer(lead)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                            title="View Lead Details & Conversation Stream"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(lead)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Delete Lead Record"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {pagination.totalPages > 1 && (
          <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <div>
              Showing {leads.length} of {pagination.total} leads (Page {pagination.page} of {pagination.totalPages})
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white disabled:opacity-50 hover:bg-slate-50"
              >
                Previous
              </button>
              <button
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white disabled:opacity-50 hover:bg-slate-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Slide-over Detail Modal */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col overflow-y-auto">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
                  {selectedLead.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-bold text-lg text-slate-900">{selectedLead.name}</h3>
                  <p className="text-xs text-slate-500">{selectedLead.company || 'Individual Prospect'}</p>
                </div>
              </div>


              <button
                onClick={() => setSelectedLead(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/60"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 flex-1">
              {/* Channel and Source Indicator */}
              <div className="flex items-center justify-between p-3 bg-slate-100/80 border border-slate-200 rounded-xl text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-medium">Channel:</span>
                  <span
                    className={`font-bold px-2.5 py-0.5 rounded-full text-[11px] ${
                      selectedLead.channel === 'portfolio'
                        ? 'bg-purple-100 text-purple-700 border border-purple-200'
                        : 'bg-blue-100 text-blue-700 border border-blue-200'
                    }`}
                  >
                    {selectedLead.channel === 'portfolio' ? '💼 Portfolio Website' : '🏢 SaaS CRM Portal'}
                  </span>
                </div>
                <div className="text-slate-500">
                  Source: <strong className="font-mono text-slate-700">{selectedLead.source || 'Website'}</strong>
                </div>
              </div>



              {/* Quick Contact & Status Bar */}
              <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                <div>
                  <span className="text-slate-400 font-medium block">Email:</span>
                  <a href={`mailto:${selectedLead.email}`} className="text-indigo-600 font-mono font-medium hover:underline">
                    {selectedLead.email}
                  </a>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Phone / WhatsApp:</span>
                  {selectedLead.phone ? (
                    <a
                      href={`https://wa.me/${selectedLead.phone.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-600 font-mono font-medium hover:underline flex items-center gap-1"
                    >
                      {selectedLead.phone} ↗
                    </a>
                  ) : (
                    <span className="text-slate-400 italic">Not provided</span>
                  )}
                </div>
              </div>

              {/* Quick Actions: Direct Email Reply & Manual WhatsApp Template */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => openReplyModal(selectedLead)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white rounded-xl text-xs font-bold shadow-xs hover:shadow-md transition-all cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  Reply via Email
                </button>
                <button
                  type="button"
                  onClick={() => openWhatsappForLeads([selectedLead])}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white rounded-xl text-xs font-bold shadow-xs hover:shadow-md transition-all cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  Send WhatsApp Template
                </button>
              </div>

              {/* WhatsApp Delivery Telemetry */}
              {selectedLead.whatsappStatus && (
                <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                      WhatsApp Automation Status
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-white border border-emerald-300 text-emerald-800">
                      {selectedLead.whatsappStatus}
                    </span>
                  </div>
                  {selectedLead.whatsappNextRetryAt && (
                    <div className="text-[11px] text-amber-800">
                      Next fallback attempt scheduled at:{' '}
                      <strong>{new Date(selectedLead.whatsappNextRetryAt).toLocaleString()}</strong>
                    </div>
                  )}
                  {selectedLead.whatsappLastSentAt && (
                    <div className="text-[11px] text-emerald-700">
                      Last delivered: {new Date(selectedLead.whatsappLastSentAt).toLocaleString()}
                    </div>
                  )}
                </div>
              )}

              {/* Status and Priority Changers */}
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Status</label>
                  <select
                    value={selectedLead.status}
                    onChange={(e) => handleStatusChange(selectedLead._id, e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white"
                  >
                    <option value="new">New</option>
                    <option value="client_replied">💬 Client Replied</option>
                    <option value="contacted">Contacted</option>
                    <option value="in_progress">In Progress</option>
                    <option value="qualified">Qualified</option>
                    <option value="converted">Converted</option>
                    <option value="closed">Closed</option>
                    <option value="spam">Spam</option>
                  </select>
                </div>

                <div className="flex-1">
                  <label className="text-xs font-semibold text-slate-600 block mb-1">Priority</label>
                  <select
                    value={selectedLead.priority || 'medium'}
                    onChange={(e) => handlePriorityChange(selectedLead._id, e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>

              {/* Mutual NDA Callout Card */}
              {selectedLead.ndaRequired && (
                <div className="p-4 bg-amber-50/90 border border-amber-200 rounded-xl text-xs space-y-1.5 text-amber-950 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-amber-900 text-sm">
                      <Scale className="w-4 h-4 text-amber-700 shrink-0" />
                      Mutual Non-Disclosure Agreement (NDA) Requested
                    </div>
                    <span className="px-2 py-0.5 bg-amber-200 border border-amber-300 text-amber-900 font-mono text-[10px] font-bold uppercase rounded">
                      Action Required
                    </span>
                  </div>
                  <p className="text-amber-800 text-xs leading-relaxed">
                    The prospect explicitly checked the <strong>Mutual NDA option</strong> on the portfolio inquest form. They require a bilateral non-disclosure agreement to be executed before disclosing full proprietary architecture or inspecting codebase assets.
                  </p>
                </div>
              )}

              {/* Two-Way Email Conversation Stream */}
              <div className="space-y-3 pt-3 border-t border-slate-200">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-indigo-600" />
                    Two-Way Email Conversation Stream
                  </h4>
                  <div className="flex items-center gap-1.5">
                    {selectedLead.unreadClientReplies > 0 && (
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-full animate-pulse border border-emerald-300">
                        {selectedLead.unreadClientReplies} New Reply
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openReplyModal(selectedLead)}
                      className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-indigo-500" />
                      Use Templates
                    </button>
                  </div>
                </div>

                {/* Messages Stream Container */}
                <div className="space-y-3 max-h-80 overflow-y-auto p-2 bg-slate-50/70 border border-slate-200 rounded-xl">
                  {/* Origin 1: Initial Inbound Inquiry from Prospect */}
                  <div className="p-3.5 bg-white border border-emerald-200 rounded-xl text-xs space-y-1.5 shadow-2xs">
                    <div className="flex items-center justify-between text-slate-500 border-b border-emerald-100 pb-1.5">
                      <span className="font-bold text-emerald-800 flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-emerald-600" />
                        {selectedLead.name} (Initial Inquiry)
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(selectedLead.createdAt).toLocaleDateString()} {new Date(selectedLead.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-slate-800 leading-relaxed whitespace-pre-wrap font-sans">
                      {selectedLead.message}
                    </p>
                  </div>

                  {/* Message History (Outbound & Inbound) */}
                  {(selectedLead.messages || []).map((msg, idx) => {
                    const isInbound = msg.direction === 'inbound';
                    const cleanMessage = formatCleanDisplayMessage(msg.bodyText);
                    return (
                      <div
                        key={msg._id || idx}
                        className={`p-4 rounded-xl text-xs space-y-2 shadow-xs transition-all ${
                          isInbound
                            ? 'bg-emerald-50/80 border border-emerald-300/80 text-slate-900 ml-0 mr-3'
                            : 'bg-indigo-50/80 border border-indigo-200/80 text-slate-900 ml-3 mr-0'
                        }`}
                      >
                        <div className="flex items-center justify-between border-b pb-2 border-slate-200/70">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                isInbound
                                  ? 'bg-emerald-200/70 text-emerald-900 border border-emerald-300'
                                  : 'bg-indigo-200/70 text-indigo-900 border border-indigo-300'
                              }`}
                            >
                              {isInbound ? <User className="w-3 h-3 text-emerald-800" /> : <Send className="w-3 h-3 text-indigo-800" />}
                              {isInbound ? 'Client Reply' : 'Outreach Reply'}
                            </span>
                            <span className="font-semibold text-slate-800 text-xs">
                              {isInbound ? (msg.fromName || selectedLead.name) : (msg.authorName || 'Administrator')}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {new Date(msg.createdAt).toLocaleDateString()} {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        {msg.subject && (
                          <div className="font-semibold text-slate-700 text-[11px] bg-white/60 px-2 py-1 rounded border border-slate-200/50">
                            Subject: {msg.subject}
                          </div>
                        )}
                        <div className="text-slate-800 leading-relaxed whitespace-pre-wrap font-sans text-xs sm:text-sm pt-0.5">
                          {cleanMessage}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Inline Quick Reply Composer */}
                <form onSubmit={handleSendQuickReply} className="space-y-2 pt-1">
                  <div className="relative">
                    <textarea
                      rows={3}
                      value={quickReplyText}
                      onChange={(e) => setQuickReplyText(e.target.value)}
                      placeholder={`Type your next email reply to ${selectedLead.name}...`}
                      className="w-full text-xs border border-slate-300 rounded-xl p-3 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">
                      Dispatched to <strong>{selectedLead.email}</strong>
                    </span>
                    <button
                      type="submit"
                      disabled={quickReplySending || !quickReplyText.trim()}
                      className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white rounded-lg text-xs font-bold shadow-xs hover:shadow-md transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {quickReplySending ? 'Sending...' : 'Send Direct Reply'}
                    </button>
                  </div>
                </form>
              </div>



              {/* DPDP Consent & Audit Record */}
              <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-xl text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 text-emerald-800 font-semibold">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  India DPDP Act, 2023 Consent Audit Trail
                </div>
                <div className="text-emerald-700">
                  Consent version: <strong>{selectedLead.consent?.version || 'DPDP-2023-v1'}</strong>
                </div>
                <div className="text-emerald-700">
                  Recorded at: {new Date(selectedLead.consent?.recordedAt || selectedLead.createdAt).toLocaleString()}
                </div>
                <div className="text-emerald-700 font-mono text-[11px]">
                  IP: {selectedLead.metadata?.ip || 'N/A'} • Agent: {selectedLead.metadata?.userAgent?.slice(0, 50) || 'N/A'}
                </div>
              </div>



              {/* Internal Staff Notes & Timeline */}
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4" />
                    Staff Activity &amp; Internal Notes
                  </h4>
                  <span className="text-xs text-slate-400">{(selectedLead.notes || []).length} notes</span>
                </div>

                {/* Notes Thread */}
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {(selectedLead.notes || []).length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No notes added yet. Add a note below.</p>
                  ) : (
                    selectedLead.notes.map((n, i) => {
                      const isEmail = n.type === 'email_outreach';
                      const isWhatsapp = n.type === 'whatsapp_outreach';
                      return (
                        <div
                          key={i}
                          className={`p-3 rounded-lg text-xs space-y-1.5 ${
                            isWhatsapp
                              ? 'bg-emerald-50/70 border border-emerald-200 text-emerald-950 shadow-2xs'
                              : isEmail
                              ? 'bg-indigo-50/70 border border-indigo-200 text-indigo-950 shadow-2xs'
                              : 'bg-slate-50 border border-slate-200 text-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between text-slate-500">
                            <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                              {isWhatsapp ? <MessageCircle className="w-3.5 h-3.5 text-emerald-600" /> : isEmail ? <Mail className="w-3.5 h-3.5 text-indigo-600" /> : null}
                              {n.authorName}
                              {isEmail && (
                                <span className="px-1.5 py-0.2 bg-indigo-100 text-indigo-700 text-[10px] font-bold rounded">
                                  Outreach Email
                                </span>
                              )}
                              {isWhatsapp && (
                                <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-700 text-[10px] font-bold rounded">
                                  WhatsApp
                                </span>
                              )}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {new Date(n.createdAt).toLocaleDateString()} {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="font-medium text-slate-800">{n.note}</p>
                          {n.emailMessage && (
                            <details className="mt-1 cursor-pointer">
                              <summary className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 select-none">
                                View Sent Email Body
                              </summary>
                              <div className="mt-1.5 p-2.5 bg-white/80 border border-indigo-100 rounded text-[11px] leading-relaxed whitespace-pre-wrap text-slate-700 font-sans">
                                {formatCleanDisplayMessage(n.emailMessage)}
                              </div>
                            </details>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Add Note Form */}
                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    type="text"
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    placeholder="Add follow-up notes (e.g. Scheduled demo for Thursday)..."
                    className="flex-1 text-xs border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="submit"
                    disabled={addingNote || !newNoteText.trim()}
                    className="px-3 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Post Note
                  </button>
                </form>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <button
                onClick={() => handleDelete(selectedLead)}
                className="text-xs text-rose-600 hover:text-rose-800 font-semibold flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Lead
              </button>
              <button
                onClick={() => setSelectedLead(null)}
                className="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Email Reply Outreach Modal */}
      {replyModalOpen && replyLead && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                    Reply to Lead / Outreach Email
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        replyLead.channel === 'portfolio'
                          ? 'bg-purple-100 text-purple-700 border border-purple-200'
                          : 'bg-blue-100 text-blue-700 border border-blue-200'
                      }`}
                    >
                      {replyLead.channel === 'portfolio' ? '💼 Portfolio' : '🏢 SaaS CRM'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    To: <strong className="text-slate-800">{replyLead.name}</strong> &lt;{replyLead.email}&gt;
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReplyModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/60"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSendEmailReply} className="flex-1 flex flex-col overflow-hidden">
              <div className="p-6 space-y-5 overflow-y-auto flex-1">
                
                {/* Client's Original Inquiry Message Snippet */}
                <details className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
                  <summary className="font-semibold text-slate-700 cursor-pointer select-none flex items-center justify-between">
                    <span>Prospect's Original Inquiry ({new Date(replyLead.createdAt).toLocaleDateString()}):</span>
                    <span className="text-[11px] text-indigo-600 font-normal">Click to view</span>
                  </summary>
                  <p className="mt-2 text-slate-600 italic whitespace-pre-wrap leading-relaxed border-t border-slate-200 pt-2">
                    "{replyLead.message}"
                  </p>
                </details>

                {/* Quick Template Preset Buttons */}
                <div>
                  <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5 mb-2">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    Quick Response Templates:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.values(EMAIL_TEMPLATES).map((tmpl) => (
                      <button
                        key={tmpl.id}
                        type="button"
                        onClick={() => handleTemplateChange(tmpl.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium text-left transition-all border cursor-pointer ${
                          replyTemplate === tmpl.id
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-700 font-semibold shadow-2xs'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {tmpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Subject Field */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Email Subject <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={replySubject}
                    onChange={(e) => setReplySubject(e.target.value)}
                    placeholder="Enter email subject line..."
                    className="w-full text-xs font-medium border border-slate-200 rounded-lg px-3 py-2.5 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                {/* Message Body Field */}
                <div className="flex-1 flex flex-col">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Email Message Body <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[11px] text-slate-400">
                      Sent via AWS SES SMTP • Client can reply directly
                    </span>
                  </div>
                  <textarea
                    required
                    rows={8}
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    placeholder="Type your message to explain about the project, architecture, timeline, and discuss requirements..."
                    className="w-full text-xs border border-slate-200 rounded-lg p-3 bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 font-sans leading-relaxed resize-y"
                  />
                </div>

                {/* Update Lead Status Selector */}
                <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                  <div>
                    <span className="font-semibold text-slate-800 block">Lead Pipeline Status:</span>
                    <span className="text-slate-500 text-[11px]">Automatically updates pipeline when email is sent.</span>
                  </div>
                  <select
                    value={replyStatus}
                    onChange={(e) => setReplyStatus(e.target.value)}
                    className="text-xs font-semibold border border-slate-200 rounded-lg px-3 py-1.5 bg-white text-slate-700 shadow-2xs"
                  >
                    <option value="contacted">Contacted (Recommended)</option>
                    <option value="in_progress">In Progress</option>
                    <option value="qualified">Qualified</option>
                    <option value="converted">Converted</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
                <button
                  type="button"
                  disabled={sendingReply}
                  onClick={() => setReplyModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 bg-white text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-100 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingReply || !replySubject.trim() || !replyMessage.trim()}
                  className="px-5 py-2 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white rounded-lg text-xs font-bold shadow-sm hover:shadow flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sendingReply ? 'Sending Email...' : `Send Email to ${replyLead.name}`}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* Manual WhatsApp Send Modal */}
      <WhatsappManualSendModal
        isOpen={whatsappModalOpen}
        onClose={() => setWhatsappModalOpen(false)}
        selectedLeads={whatsappTargetLeads}
        onSent={(res) => {
          if (res?.sentCount > 0 || res?.scheduledCount > 0) {
            setActionSuccess(
              `WhatsApp dispatch: ${res.sentCount || 0} sent, ${res.scheduledCount || 0} fallback scheduled, ${res.failedCount || 0} failed, ${res.skippedCount || 0} skipped.`
            );
            setTimeout(() => setActionSuccess(null), 5000);
          }
          loadData(true);
          if (selectedLead) {
            api.getLeadById(selectedLead._id).then((fresh) => {
              if (fresh?._id) setSelectedLead(fresh);
            }).catch(() => {});
          }
        }}
      />
    </div>
  );
}
