export const LEAD_FIELD_OPTIONS = [
  { value: 'lead.name', label: 'Lead Full Name' },
  { value: 'lead.firstName', label: 'Lead First Name' },
  { value: 'lead.email', label: 'Lead Email' },
  { value: 'lead.phone', label: 'Lead Phone Number' },
  { value: 'lead.company', label: 'Lead Company / Organization' },
  { value: 'lead.subject', label: 'Lead Subject / Inquiry Type' },
  { value: 'lead.message', label: 'Lead Message Snippet' },
  { value: 'lead.channel', label: 'Website Channel (GyanVaniAi / Portfolio)' },
  { value: 'lead.source', label: 'Form Source' },
  { value: 'lead.referenceId', label: 'Lead Reference ID' },
  { value: 'static', label: 'Custom / Static Value' },
];

export function makeTemplateKey(name, language) {
  if (!name || !language) return '';
  return `${name}::${language}`;
}

export function parseTemplateKey(key) {
  if (!key || !key.includes('::')) return { name: '', language: '' };
  const idx = key.lastIndexOf('::');
  return {
    name: key.slice(0, idx),
    language: key.slice(idx + 2),
  };
}

/**
 * Generates sensible default variable mappings for a WhatsApp template's fields.
 */
export function buildDefaultMappingsForFields(fields = [], existingMappings = {}) {
  const next = { ...(existingMappings || {}) };
  if (!Array.isArray(fields)) return next;

  fields.forEach((field) => {
    if (!field?.key || next[field.key]) return;

    if (field.key === 'body.1') {
      next[field.key] = { source: 'lead.name', staticValue: '', fallbackValue: 'there' };
    } else if (field.key === 'body.2') {
      next[field.key] = { source: 'lead.referenceId', staticValue: '', fallbackValue: 'INQ-001' };
    } else if (field.key === 'body.3') {
      next[field.key] = { source: 'lead.company', staticValue: '', fallbackValue: 'Your Business' };
    } else if (field.key === 'header.mediaUrl') {
      next[field.key] = { source: 'static', staticValue: field.example || '', fallbackValue: '' };
    } else if (field.key.startsWith('button.')) {
      next[field.key] = { source: 'static', staticValue: field.example || 'confirm', fallbackValue: '' };
    } else {
      next[field.key] = {
        source: 'static',
        staticValue: field.example || '',
        fallbackValue: '',
      };
    }
  });

  return next;
}

/**
 * Extracts placeholders locally from Meta components if /templates/:name/:lang is unavailable.
 */
export function isFlowTemplate(template) {
  if (!template) return false;
  if (typeof template.hasFlowButton === 'boolean') return template.hasFlowButton;
  const comps = Array.isArray(template.components) ? template.components : [];
  const btnComp = comps.find((c) => String(c?.type || '').toUpperCase() === 'BUTTONS');
  return Array.isArray(btnComp?.buttons)
    ? btnComp.buttons.some((b) => String(b?.type || '').toUpperCase() === 'FLOW')
    : false;
}

export function extractLocalFieldsFromTemplate(template) {
  const fields = [];
  const components = template?.components;
  if (!Array.isArray(components)) return fields;

  for (const comp of components) {
    if (!comp) continue;
    const type = String(comp.type || '').toUpperCase();

    if (type === 'HEADER') {
      const format = String(comp.format || 'TEXT').toUpperCase();
      if (['IMAGE', 'VIDEO', 'DOCUMENT'].includes(format)) {
        fields.push({
          key: 'header.mediaUrl',
          type: 'https-url',
          required: true,
          example: comp.example?.header_handle?.[0] || '',
        });
      } else if (format === 'TEXT' && typeof comp.text === 'string') {
        const matches = [...comp.text.matchAll(/\{\{(\d+)\}\}/g)];
        for (const m of matches) {
          fields.push({
            key: `header.${m[1]}`,
            type: 'text',
            required: true,
            example: comp.example?.header_text?.[Number(m[1]) - 1] || '',
          });
        }
      }
    }

    if (type === 'BODY' && typeof comp.text === 'string') {
      const seen = new Set();
      const matches = [...comp.text.matchAll(/\{\{(\d+)\}\}/g)];
      const examples = Array.isArray(comp.example?.body_text?.[0]) ? comp.example.body_text[0] : [];
      for (const m of matches) {
        if (seen.has(m[1])) continue;
        seen.add(m[1]);
        fields.push({
          key: `body.${m[1]}`,
          type: 'text',
          required: true,
          example: examples[Number(m[1]) - 1] || '',
        });
      }
    }

    if (type === 'BUTTONS' && Array.isArray(comp.buttons)) {
      comp.buttons.forEach((btn, idx) => {
        if (btn?.type === 'URL' && typeof btn.url === 'string' && btn.url.includes('{{')) {
          fields.push({
            key: `button.${idx}`,
            type: 'url-suffix',
            required: true,
            example: btn.example?.[0] || '',
          });
        }
      });
    }
  }

  return fields;
}
