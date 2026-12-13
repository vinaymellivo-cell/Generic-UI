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
    const p = { id: uid(), name };
    this.current.projects.push(p);
    return { ...p };
  }
  async createChat(title, projectId = null) {
    if (projectId && !this.current.projects.some((p) => p.id === projectId))
      throw Error('Unknown project');
    const c = { id: uid(), title, projectId };
    this.current.chats.unshift(c);
    this.current.messages.set(c.id, []);
    return { ...c };
  }
  history(id) {
    const log = this.current.messages.get(id);
    if (!log) throw Error('Unknown chat');
    return log;
  }
  async getMessages(id) {
    return structuredClone(this.history(id));
  }
  async sendMessage(id, msg) {
    const log = this.history(id);
    const text = msg.blocks.map((b) => b.payload.data).join(' ');
    const chat = this.current.chats.find((c) => c.id === id);
    const key = Object.keys(this.forms).find((k) =>
      text.toLowerCase().includes(k.toLowerCase()),
    );
    const example = this.examples.find((item) => item.match.test(text));
    let reply;
    if (msg.context?.editedBlockId)
      reply = say('Draft updated. Review the details before submitting.');
    else if (example) reply = message([exampleBlock(example, uid())]);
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
    } else
      reply = say(
        'This is a mock workspace. Try a form — ' +
          Object.keys(this.forms).join(', ') +
          '.',
      );
    if (!log.length) chat.title = text.slice(0, 48) || chat.title;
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
