import { examples, exampleBlock, saveExample } from './examples.js';
export class ApiAdapter {
  async performAction(_chatId, _action) {
    throw new Error('Not implemented');
  }
  async getCurrentUser() {
    throw new Error('Not implemented');
  }
  async listProjects() {
    throw new Error('Not implemented');
  }
  async createProject(_name) {
    throw new Error('Not implemented');
  }
  async listChats() {
    throw new Error('Not implemented');
  }
  async createChat(_title, _projectId) {
    throw new Error('Not implemented');
  }
  async getMessages(_chatId) {
    throw new Error('Not implemented');
  }
  async sendMessage(_chatId, _universalMessage) {
    throw new Error('Not implemented');
  }
}

const MIME_CATEGORY_MAP = {
  image: 'image',
  audio: 'audio',
  video: 'video',
  text: 'text',
};

function resolveFileType(file) {
  const mime = (file.type || '').toLowerCase();
  const [primary, rawSub] = mime.split('/');
  const subtype = rawSub ? rawSub.split('+')[0].replace(/^x-/, '') : '';
  const ext = (file.name?.split('.').pop() || '').toLowerCase();

  const type = subtype || ext || 'unknown';
  const category =
    MIME_CATEGORY_MAP[primary] || (type === 'pdf' ? 'document' : 'other');

  return { type, category, mimeType: mime || 'application/octet-stream' };
}

// Optional integration adapter: accepts any Core-compatible object without importing Project 1
export class CoreIntegrationAdapter {
  constructor(coreSdk, detectors) {
    this.detectors = detectors;
    this.core = coreSdk;
  }
  buildUserMessage(text, files = []) {
    const fileBlocks = files.map((f, i) => {
      const { type, category, mimeType } = resolveFileType(f);
      return {
        id: `blk_f_${i}_${Date.now()}`,
        order: i,
        category,
        type,
        mimeType,
        payload: { kind: 'inline', data: f.name },
        metadata: { filename: f.name, sizeBytes: f.size },
      };
    });

    if (
      this.core?.parseMixedTextToBlocks &&
      this.core?.createUniversalMessage
    ) {
      const textBlocks = text
        ? this.core.parseMixedTextToBlocks(text, this.detectors)
        : [];
      return this.core.createUniversalMessage({
        role: 'user',
        blocks: [...textBlocks, ...fileBlocks],
      });
    }

    return {
      specVersion: '1.0.0',
      id: `msg_${Date.now()}`,
      role: 'user',
      timestamp: new Date().toISOString(),
      blocks: [
        ...(text
          ? [
              {
                id: `blk_${Date.now()}`,
                order: 0,
                category: 'text',
                type: 'text',
                ...this.detectors?.detect(text),
                payload: { kind: 'inline', data: text },
              },
            ]
          : []),
        ...fileBlocks,
      ],
    };
  }
}

import { Draft } from '../forms.js';
let seq = 0;
const uid = () => 'mock_' + ++seq;
const field = (id, label, type = 'text', value = '', props = {}) => ({
  id,
  label,
  type,
  value,
  required: true,
  ...props,
});
export const templates = {
  employee: {
    title: 'Employee information',
    fields: [
      field('name', 'Name'),
      field('department', 'Department', 'select', 'IT', {
        options: ['IT', 'Finance', 'HR', 'Sales', 'Engineering'],
      }),
      field('joiningDate', 'Joining date', 'date'),
      field('salary', 'Salary', 'number', '', { min: 0 }),
    ],
  },
  meeting: {
    title: 'Schedule a meeting',
    fields: [
      field('topic', 'Topic', 'text', 'Team sync'),
      field('date', 'Date', 'date'),
      field('time', 'Time', 'time'),
      field('email', 'Guest email', 'email'),
    ],
  },
  feedback: {
    title: 'Share feedback',
    fields: [
      field('rating', 'Rating', 'number', 5, { min: 1, max: 5 }),
      field('comments', 'Comments', 'textarea'),
      field('contact', 'Contact me', 'checkbox', false, { required: false }),
    ],
  },
  question: {
    title: 'Quick question',
    isrequired: false,
    fields: [
      field('preference', 'Which theme do you prefer?', 'select', '', {
        options: ['Light', 'Dark', 'System'],
        required: false,
        isrequired: false,
      }),
    ],
  },
  controls: {
    title: 'All 90 Form Controls',
    fields: [
      'text', 'password', 'email', 'number', 'tel', 'url', 'search',
      'date', 'time', 'datetime-local', 'month', 'week', 'checkbox', 'radio',
      'range', 'color', 'file', 'hidden', 'button', 'submit', 'reset', 'image',
      'textarea', 'select', 'multi-select', 'datalist', 'output', 'progress', 'meter',
      'form', 'label', 'fieldset', 'legend', 'option', 'optgroup',
      'toggle-switch', 'autocomplete', 'combobox', 'searchable-dropdown', 'multi-select-dropdown',
      'checkbox-group', 'radio-group', 'rich-text-editor', 'markdown-editor', 'code-editor',
      'json-editor', 'date-range-picker', 'time-range-picker', 'datetime-range-picker', 'calendar',
      'rating', 'tag-input', 'otp-input', 'pin-input', 'tree-select', 'cascading-dropdown',
      'drag-drop-upload', 'signature-pad', 'image-picker', 'image-cropper', 'transfer-list',
      'location-picker', 'address-picker', 'data-grid', 'editable-table', 'audio-recorder',
      'video-recorder', 'drawing-canvas', 'dual-range-slider', 'currency-input', 'percentage-input',
      'masked-input', 'phone-number-input', 'country-picker', 'language-picker', 'timezone-picker',
      'number-stepper', 'segmented-control', 'chip-selector', 'repeater', 'nested-form',
      'form-array', 'key-value-editor', 'captcha', 'emoji-picker', 'icon-picker', 'font-picker',
      'color-gradient-picker', 'duration-picker', 'cron-builder',
    ].map((t, i) => ({
      id: 'c_' + i + '_' + t.replace(/[^a-z0-9]/gi, '_'),
      label: `${i + 1}. ${t}`,
      type: t,
      value: t === 'checkbox' || t === 'toggle-switch' ? false : '',
      required: false,
      ...(t === 'select' ? { options: ['Option 1', 'Option 2', 'Option 3'] } : {}),
    })),
  },
};
function message(blocks, interaction) {
  return {
    specVersion: interaction ? '1.1.0' : '1.0.0',
    id: uid(),
    timestamp: new Date().toISOString(),
    role: 'assistant',
    blocks,
    ...(interaction ? { interaction } : {}),
  };
}
function say(data) {
  return message([
    {
      id: uid(),
      order: 0,
      category: 'text',
      type: 'text',
      payload: { kind: 'inline', data },
    },
  ]);
}

export class MockApiAdapter extends ApiAdapter {
  constructor(forms = templates) {
    super();
    this.forms = forms;
    this.examples = examples;
    this.accounts = ['Alex Morgan', 'Priya Shah'].map((name, i) => ({
      id: 'usr_' + i,
      name,
      email: name.split(' ')[0].toLowerCase() + '@example.com',
      projects: [{ id: uid(), name: i ? 'Personal' : 'Workspace' }],
      chats: [],
      messages: new Map(),
      submissions: [],
    }));
    this.current = this.accounts[0];
  }
  // Keep plugin definitions local even when multiple widgets share mock data.
  withControls(controls) {
    const view = Object.create(this);
    view.controls = controls;
    return view;
  }
  async listAccounts() {
    return this.accounts.map(({ id, name, email }) => ({ id, name, email }));
  }
  async switchAccount(id) {
    const account = this.accounts.find((a) => a.id === id);
    if (!account) throw Error('Unknown account');
    this.current = account;
  }
  async getCurrentUser() {
    return (await this.listAccounts()).find((a) => a.id === this.current.id);
  }
  async listProjects() {
    return structuredClone(this.current.projects);
  }
  async listChats() {
    return structuredClone(this.current.chats);
  }
  async createProject(name) {
    const p = { id: uid(), name, pinned: false };
    this.current.projects.push(p);
    return { ...p };
  }
  async updateProject(id, patch = {}) {
    const p = this.current.projects.find((x) => x.id === id);
    if (!p) throw Error('Unknown project');
    if (typeof patch.name === 'string' && patch.name.trim())
      p.name = patch.name.trim();
    if (typeof patch.pinned === 'boolean') p.pinned = patch.pinned;
    return { ...p };
  }
  async deleteProject(id) {
    const idx = this.current.projects.findIndex((x) => x.id === id);
    if (idx === -1) throw Error('Unknown project');
    this.current.projects.splice(idx, 1);
    for (const c of this.current.chats) if (c.projectId === id) c.projectId = null;
  }
  async createChat(title, projectId = null) {
    if (projectId && !this.current.projects.some((p) => p.id === projectId))
      throw Error('Unknown project');
    const c = { id: uid(), title, projectId, pinned: false };
    this.current.chats.unshift(c);
    this.current.messages.set(c.id, []);
    return { ...c };
  }
  async updateChat(id, patch = {}) {
    const c = this.current.chats.find((x) => x.id === id);
    if (!c) throw Error('Unknown chat');
    if (typeof patch.title === 'string' && patch.title.trim())
      c.title = patch.title.trim();
    if (typeof patch.pinned === 'boolean') c.pinned = patch.pinned;
    if ('projectId' in patch) {
      if (
        patch.projectId &&
        !this.current.projects.some((p) => p.id === patch.projectId)
      )
        throw Error('Unknown project');
      c.projectId = patch.projectId ?? null;
    }
    return { ...c };
  }
  async deleteChat(id) {
    const idx = this.current.chats.findIndex((x) => x.id === id);
    if (idx === -1) throw Error('Unknown chat');
    this.current.chats.splice(idx, 1);
    this.current.messages.delete(id);
  }
  history(id) {
    const log = this.current.messages.get(id);
    if (!log) throw Error('Unknown chat');
    return log;
  }
  async getMessages(id) {
    return structuredClone(this.history(id));
  }
  async truncateMessages(id, count) {
    const log = this.history(id);
    log.length = Math.max(0, Math.min(log.length, count));
  }
  async sendMessage(id, msg) {
    const log = this.history(id);
    const text = msg.blocks
      .filter((b) => !b.metadata?.filename)
      .map((b) => b.payload.data)
      .join(' ');
    const uploadedNames = msg.blocks
      .filter((b) => b.metadata?.filename)
      .map((b) => b.metadata.filename);
    const chat = this.current.chats.find((c) => c.id === id);
    const key = text
      ? Object.keys(this.forms).find((k) =>
          text.toLowerCase().includes(k.toLowerCase()),
        )
      : null;
    const askMatch = text.match(/^(?:ask|question)\s+([a-z0-9-]+)(?:\s+(required))?$/i);
    const askType = askMatch?.[1]?.toLowerCase();
    const askReq = Boolean(askMatch?.[2]);
    const example = text
      ? this.examples.find((item) => item.match.test(text))
      : null;
    let reply;
    const chartMatch = text.match(/\b(scatter|radar|funnel|gauge)\b/i);
    if (msg.context?.editedBlockId)
      reply = say('Draft updated. Review the details before submitting.');
    else if (chartMatch) {
      const kind = chartMatch[1].toLowerCase();
      const options = {
        scatter: {
          title: 'Scatter chart',
          option: {
            tooltip: { trigger: 'item' },
            xAxis: {},
            yAxis: {},
            series: [{ type: 'scatter', symbolSize: 12, data: [[10, 8], [15, 14], [20, 18], [28, 24], [35, 30]] }],
          },
        },
        radar: {
          title: 'Radar chart',
          option: {
            tooltip: {},
            radar: {
              indicator: [
                { name: 'Speed', max: 100 },
                { name: 'Quality', max: 100 },
                { name: 'Reliability', max: 100 },
                { name: 'UX', max: 100 },
                { name: 'Cost', max: 100 },
              ],
            },
            series: [{ type: 'radar', data: [{ value: [85, 92, 88, 90, 75], name: 'Score' }] }],
          },
        },
        funnel: {
          title: 'Funnel chart',
          option: {
            tooltip: { trigger: 'item' },
            series: [{
              type: 'funnel',
              data: [
                { value: 100, name: 'Visits' },
                { value: 65, name: 'Signups' },
                { value: 40, name: 'Trials' },
                { value: 22, name: 'Orders' },
              ],
            }],
          },
        },
        gauge: {
          title: 'Gauge chart',
          option: {
            tooltip: { formatter: '{b}: {c}%' },
            series: [{ type: 'gauge', progress: { show: true }, data: [{ value: 72, name: 'CPU' }] }],
          },
        },
      };
      reply = message([
        {
          id: uid(),
          order: 0,
          category: 'visual',
          type: 'chart',
          payload: { kind: 'inline', data: options[kind] },
        },
      ]);
    } else if (askType && this.controls?.has(askType)) {
      const block = {
        id: uid(),
        order: 0,
        category: 'interactive',
        type: 'form',
        payload: {
          kind: 'inline',
          data: {
            title: 'Question: ' + askType,
            isrequired: askReq,
            fields: [
              {
                id: 'answer',
                label: 'Enter ' + askType,
                type: askType,
                value: askType === 'checkbox' || askType === 'toggle-switch' ? false : '',
                required: askReq,
                isrequired: askReq,
                ...(askType === 'select' ? { options: ['Option 1', 'Option 2', 'Option 3'] } : {}),
              },
            ],
          },
        },
        actions: [
          { id: 'cancel', label: 'Cancel', type: 'cancel' },
          { id: 'save', label: 'Submit', type: 'submit' },
        ],
      };
      reply = message([block], {
        targetBlockId: block.id,
        targetFieldId: 'answer',
        allowFreeText: true,
      });
    } else if (/\b(all formats|show all)\b/i.test(text)) {
      const blocks = [
        {
          id: uid(),
          category: 'text',
          type: 'text',
          payload: {
            kind: 'inline',
            data: 'Plain text block: All supported content types in one session.',
          },
        },
        ...this.examples.map((item) => exampleBlock(item, uid())),
        {
          id: uid(),
          category: 'programming_language',
          type: 'code',
          format: 'javascript',
          payload: {
            kind: 'inline',
            data: 'function greet(name) {\n  return `Hello, ${name}!`;\n}\nconsole.log(greet("Universal UI"));',
          },
        },
        {
          id: uid(),
          category: 'programming_language',
          type: 'sql',
          payload: {
            kind: 'inline',
            data: 'SELECT id, title, category FROM content_blocks ORDER BY id;',
          },
        },
        {
          id: uid(),
          category: 'data',
          type: 'json',
          payload: {
            kind: 'inline',
            data: {
              workspace: 'Universal Chat',
              formats: [
                'text',
                'markdown',
                'code',
                'sql',
                'json',
                'html',
                'image',
                'chart',
                'table',
                'pdf',
                'code-editor',
                'form',
              ],
            },
          },
        },
        {
          id: uid(),
          category: 'text',
          type: 'html',
          payload: {
            kind: 'inline',
            data: 'HTML block: <b>escaped</b> safely by default.',
          },
        },
        {
          id: uid(),
          category: 'image',
          type: 'image',
          metadata: { filename: 'sample-diagram.svg' },
          payload: {
            kind: 'inline',
            uri:
              'data:image/svg+xml;utf8,' +
              encodeURIComponent(
                '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="120" viewBox="0 0 360 120"><rect width="360" height="120" rx="14" fill="#eef6f4"/><text x="180" y="66" text-anchor="middle" font-family="system-ui" font-size="18" fill="#17675d">Sample Image Block (SVG)</text></svg>',
              ),
          },
        },
        {
          id: uid(),
          category: 'audio',
          type: 'audio',
          payload: {
            kind: 'inline',
            uri: 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=',
          },
        },
        {
          id: uid(),
          category: 'video',
          type: 'video',
          payload: {
            kind: 'inline',
            uri: '',
          },
        },
        {
          id: uid(),
          category: 'text',
          type: 'plain',
          mimeType: 'text/plain',
          metadata: { filename: 'sample-notes.txt', sizeBytes: 76 },
          payload: {
            kind: 'inline',
            data: 'Sample text file.\nClick this file card to open and edit it on the right!',
          },
        },
        {
          id: uid(),
          category: 'data',
          type: 'csv',
          mimeType: 'text/csv',
          metadata: { filename: 'sample-metrics.csv', sizeBytes: 49 },
          payload: {
            kind: 'inline',
            data: 'Region,Orders,Target\nWest,180,150\nEast,120,130\n',
          },
        },
        {
          id: uid(),
          category: 'interactive',
          type: 'form',
          payload: {
            kind: 'inline',
            data: {
              title: 'All form control types',
              fields: [
                field('fullName', 'Text', 'text', 'Alex Morgan'),
                field('email', 'Email', 'email', 'alex@example.com'),
                field('phone', 'Tel', 'tel', '+1 555-0100'),
                field('website', 'URL', 'url', 'https://example.com'),
                field('count', 'Number', 'number', 5, { min: 1, max: 100 }),
                field('startDate', 'Date', 'date', '2026-12-14'),
                field('startTime', 'Time', 'time', '09:30'),
                field('role', 'Select', 'select', 'Engineering', {
                  options: ['Engineering', 'Design', 'Product'],
                }),
                field('notes', 'Textarea', 'textarea', 'Sample notes'),
                field('agree', 'Checkbox', 'checkbox', true, { required: false }),
              ],
            },
          },
          actions: [
            { id: 'cancel', label: 'Cancel', type: 'cancel' },
            { id: 'save', label: 'Submit', type: 'submit' },
          ],
        },
      ].map((b, order) => ({ ...b, order }));
      reply = message(blocks);
    } else if (example) reply = message([exampleBlock(example, uid())]);
    else if (key) {
      const data = structuredClone(this.forms[key]);
      if (key === 'employee') {
        const name = text.match(
          /\bnamed\s+(.+?)(?=\s+(?:working|in|with|and)\b|[,.\n]|$)/i,
        )?.[1];
        const dept = data.fields.find((f) => f.id === 'department');
        const department = text.match(
          /(?:working in|department(?: is)?|in)\s+(\w+)/i,
        )?.[1];
        if (name && data.fields.some((f) => f.id === 'name'))
          data.fields.find((f) => f.id === 'name').value = name;
        if (dept?.options)
          dept.value =
            dept.options.find(
              (o) => o.toLowerCase() === department?.toLowerCase(),
            ) ?? dept.value;
      }
      const block = {
        id: uid(),
        order: 0,
        category: 'interactive',
        type: 'form',
        payload: { kind: 'inline', data },
        actions: [
          { id: 'cancel', label: 'Cancel', type: 'cancel' },
          { id: 'save', label: 'Submit', type: 'submit' },
        ],
      };
      const draft =
        this.controls && data.fields.some((f) => !this.controls.has(f.type))
          ? null
          : new Draft(block, null, this.controls);
      reply = message([block], {
        targetBlockId: block.id,
        targetFieldId: (draft?.next() ?? data.fields[0]).id,
        allowFreeText: true,
      });
    } else if (uploadedNames.length && !text.trim()) {
      reply = say(
        'Received ' +
          uploadedNames.join(', ') +
          '. Click any file to preview or edit it.',
      );
    } else
      reply = say(
        'This is a mock workspace. Try a form — ' +
          Object.keys(this.forms).join(', ') +
          '.',
      );
    if (!log.length)
      chat.title = (text || uploadedNames.join(', ')).slice(0, 48) || chat.title;
    log.push(structuredClone(msg), reply);
    return structuredClone(reply);
  }
  async performAction(chatId, { blockId, actionId, values }) {
    const log = this.history(chatId);
    const block = log
      .filter((m) => m.role === 'assistant')
      .flatMap((m) => m.blocks)
      .find((b) => b.id === blockId);
    if (block && block.type !== 'form') {
      const result = saveExample(block, actionId, values);
      log.push(say(result));
      return;
    }
    const action = block?.actions.find((a) => a.id === actionId);
    if (!action || block.status) throw Error('Action unavailable');
    const d = new Draft(block, null, this.controls);
    for (const f of d.fields) {
      const v = values[f.id];
      if (action.type === 'submit' && d.controls.validate(f, v))
        throw Error('Invalid ' + f.label);
      d.values[f.id] = v;
    }
    if (action.type === 'submit')
      this.current.submissions.push({ chatId, blockId, values: d.result() });
    block.status = action.type === 'submit' ? 'Submitted' : 'Cancelled';
    for (const f of d.fields) f.value = d.values[f.id];
    log.push(
      say(block.payload.data.title + ' — ' + block.status.toLowerCase() + '.'),
    );
  }
}
