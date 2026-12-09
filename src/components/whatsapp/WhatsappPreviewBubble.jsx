import React from 'react';
import {
  ExternalLink,
  Phone,
  CornerDownRight,
  Image as ImageIcon,
  FileText,
  Video,
  AlertTriangle,
  CheckCheck,
  BadgeCheck,
  MessageCircle,
  Eye,
  Loader2,
} from 'lucide-react';

/**
 * Parses WhatsApp inline formatting (*bold*, _italic_, ~strikethrough~)
 * and highlights unresolved {{1}} template tokens cleanly.
 */
function formatInlineSegment(segment, keyPrefix) {
  const tokenRegex = /(\{\{\d+\}\}|\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~)/g;
  const parts = segment.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    const key = `${keyPrefix}-${idx}`;

    if (/^\{\{\d+\}\}$/.test(part)) {
      return (
        <span
          key={key}
          className="inline-block px-1.5 py-0.2 mx-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono text-[11px] font-semibold"
        >
          {part}
        </span>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <strong key={key} className="font-bold text-slate-900">
          {part.slice(1, -1)}
        </strong>
      );
    }
    if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
      return (
        <em key={key} className="italic text-slate-700">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('~') && part.endsWith('~') && part.length > 2) {
      return (
        <del key={key} className="line-through text-slate-400">
          {part.slice(1, -1)}
        </del>
      );
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

function renderWhatsappFormattedText(text) {
  if (!text) return null;
  const lines = String(text).split('\n');
  return lines.map((line, idx) => (
    <React.Fragment key={idx}>
      {formatInlineSegment(line, `line-${idx}`)}
      {idx < lines.length - 1 && <br />}
    </React.Fragment>
  ));
}

export default function WhatsappPreviewBubble({
  components = [],
  headerImageUrl = '',
  warning = null,
  error = null,
  title = 'WhatsApp Live Preview',
  templateName = '',
  language = '',
  onPreviewClick = null,
  previewLoading = false,
}) {
  const headerComp = components.find((c) => String(c.type || '').toUpperCase() === 'HEADER');
  const bodyComp = components.find((c) => String(c.type || '').toUpperCase() === 'BODY');
  const footerComp = components.find((c) => String(c.type || '').toUpperCase() === 'FOOTER');
  const buttonsComp = components.find((c) => String(c.type || '').toUpperCase() === 'BUTTONS');

  const resolvedMediaUrl =
    headerImageUrl ||
    headerComp?.link ||
    headerComp?.mediaUrl ||
    headerComp?.example?.header_handle?.[0] ||
    '';

  const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
      {/* Device / Preview Top Bar */}
      <div className="px-4 py-2.5 bg-slate-900 text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
            <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-xs font-bold truncate">
              <span>GyanVaniAi</span>
              <BadgeCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {templateName ? `${templateName}${language ? ` (${language})` : ''}` : title}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onPreviewClick && templateName && (
            <button
              type="button"
              onClick={onPreviewClick}
              disabled={previewLoading}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-400/30 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {previewLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Eye className="w-3 h-3" />}
              <span>{previewLoading ? 'Loading...' : 'Live Preview'}</span>
            </button>
          )}
          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
            {title}
          </span>
        </div>
      </div>

      {/* Notices */}
      {(warning || error) && (
        <div className="p-3 bg-slate-50 border-b border-slate-200 space-y-2">
          {warning && (
            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <span className="font-bold block">External API Compatibility Warning</span>
                <span>{warning}</span>
              </div>
            </div>
          )}
          {error && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>
      )}

      {/* Authentic WhatsApp Canvas */}
      <div
        className="p-4 min-h-[220px] flex flex-col justify-center"
        style={{
          backgroundColor: '#efeae2',
          backgroundImage:
            'radial-gradient(rgba(15, 23, 42, 0.04) 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
      >
        {components.length === 0 ? (
          <div className="mx-auto max-w-xs p-5 bg-white/95 rounded-xl border border-slate-200/80 shadow-xs text-center space-y-1.5">
            <MessageCircle className="w-6 h-6 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-700">No Template Selected</p>
            <p className="text-[11px] text-slate-500">
              Select a template to inspect its layout and run a live API preview.
            </p>
          </div>
        ) : (
          <div className="max-w-[340px] w-full bg-white rounded-xl rounded-tl-xs shadow-sm border border-slate-200/70 overflow-hidden">
            {/* Header */}
            {headerComp && (
              <div className="border-b border-slate-100">
                {String(headerComp.format || '').toUpperCase() === 'IMAGE' ? (
                  resolvedMediaUrl ? (
                    <img
                      src={resolvedMediaUrl}
                      alt="Template Header"
                      className="w-full max-h-44 object-cover bg-slate-100"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="h-28 bg-slate-100 flex items-center justify-center gap-2 text-xs text-slate-500">
                      <ImageIcon className="w-4 h-4" />
                      <span>Image Header Placeholder</span>
                    </div>
                  )
                ) : String(headerComp.format || '').toUpperCase() === 'VIDEO' ? (
                  <div className="h-24 bg-slate-900 text-white flex items-center justify-center gap-2 text-xs">
                    <Video className="w-4 h-4 text-emerald-400" />
                    <span>Video Header</span>
                  </div>
                ) : String(headerComp.format || '').toUpperCase() === 'DOCUMENT' ? (
                  <div className="p-3 bg-slate-50 flex items-center gap-2 text-xs text-slate-700 font-medium">
                    <FileText className="w-4 h-4 text-indigo-600" />
                    <span>Document Attachment</span>
                  </div>
                ) : headerComp.text ? (
                  <div className="px-3.5 pt-3 pb-1.5 font-bold text-[13px] text-slate-900 leading-snug">
                    {renderWhatsappFormattedText(headerComp.text)}
                  </div>
                ) : null}
              </div>
            )}

            {/* Body */}
            {bodyComp?.text && (
              <div className="px-3.5 pt-2.5 pb-1.5 text-[12.5px] text-slate-800 leading-relaxed break-words">
                {renderWhatsappFormattedText(bodyComp.text)}
              </div>
            )}

            {/* Footer & Timestamp */}
            <div className="px-3.5 pb-2 flex items-end justify-between gap-2">
              <span className="text-[11px] text-slate-400 leading-tight">
                {footerComp?.text || ''}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 shrink-0 ml-auto">
                {nowTime}
                <CheckCheck className="w-3.5 h-3.5 text-sky-500" />
              </span>
            </div>

            {/* Interactive Action Buttons */}
            {Array.isArray(buttonsComp?.buttons) && buttonsComp.buttons.length > 0 && (
              <div className="border-t border-slate-100 divide-y divide-slate-100 bg-slate-50/70">
                {buttonsComp.buttons.map((btn, i) => (
                  <div
                    key={i}
                    className={`px-3 py-2 text-center text-xs font-semibold flex items-center justify-center gap-1.5 ${
                      btn.type === 'FLOW' ? 'text-amber-700 bg-amber-50/60' : 'text-sky-600'
                    }`}
                  >
                    {btn.type === 'URL' && <ExternalLink className="w-3.5 h-3.5" />}
                    {btn.type === 'PHONE_NUMBER' && <Phone className="w-3.5 h-3.5" />}
                    {(btn.type === 'QUICK_REPLY' || btn.type === 'FLOW') && (
                      <CornerDownRight className="w-3.5 h-3.5" />
                    )}
                    <span>{btn.text}</span>
                    {btn.type === 'FLOW' && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 bg-amber-100 text-amber-800 border border-amber-300 rounded-full">
                        FLOW (Unsupported)
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
