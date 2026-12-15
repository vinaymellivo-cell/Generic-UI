import { ApiAdapter } from './ApiAdapter.js';

let sequence = 0;
function uid() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    'local-' + Date.now() + '-' + ++sequence
  );
}

function extractReply(reply) {
  if (typeof reply === 'string') return { text: reply };
  if (!reply || typeof reply !== 'object') return reply;
  if (Array.isArray(reply.blocks) || typeof reply.text === 'string')
    return reply;
  const candidate =
    reply.choices?.[0]?.message?.content ??
    reply.candidates?.[0]?.content?.parts?.[0]?.text ??
    reply.message ??
    reply.answer ??
    reply.response ??
    reply.output ??
    reply.content;
  if (typeof candidate === 'string') return { text: candidate };
  if (candidate && Array.isArray(candidate.blocks)) return candidate;
  return reply;
}

function normalize(reply) {
  reply = extractReply(reply);
  if (
    !reply ||
    (!Array.isArray(reply.blocks) && typeof reply.text !== 'string')
  )
    throw Error('Expected text or a message with blocks');
  const blocks = reply.blocks ?? [
    {
      type: 'text',
      category: 'text',
      payload: { kind: 'inline', data: reply.text },
    },
  ];
  return {
    id: reply.id ?? uid(),
    timestamp: reply.timestamp ?? new Date().toISOString(),
    specVersion: reply.specVersion ?? '1.1.0',
    role: 'assistant',
    interaction: reply.interaction,
    blocks: blocks.map((block, order) => {
      if (!block?.payload || typeof block.type !== 'string')
        throw Error('Expected a typed block with a payload');
      return { ...block, id: block.id ?? uid(), order };
    }),
  };
}

export class CallbackAdapter extends ApiAdapter {
  constructor({
    onSendMessage,
    onAction,
    user = { id: 'local', name: 'You' },
  }) {
    super();
    this.send = onSendMessage;
    this.act = onAction;
    this.user = user;
    this.projects = [];
    this.chats = [];
    this.logs = new Map();
  }
  async getCurrentUser() {
    return this.user;
  }
  async listProjects() {
    return [...this.projects];
  }
  async createProject(name) {
    const project = { name, id: uid(), pinned: false };
    this.projects.push(project);
    return project;
  }
  async updateProject(id, patch = {}) {
    const project = this.projects.find((p) => p.id === id);
    if (!project) throw Error('Unknown project');
    if (typeof patch.name === 'string' && patch.name.trim())
      project.name = patch.name.trim();
    if (typeof patch.pinned === 'boolean') project.pinned = patch.pinned;
    return { ...project };
  }
  async deleteProject(id) {
    const idx = this.projects.findIndex((p) => p.id === id);
    if (idx === -1) throw Error('Unknown project');
    this.projects.splice(idx, 1);
    for (const c of this.chats) if (c.projectId === id) c.projectId = null;
  }
  async listChats() {
    return [...this.chats];
  }
  async createChat(title, projectId = null) {
    const chat = { id: uid(), title, projectId, pinned: false };
    this.chats.unshift(chat);
    this.logs.set(chat.id, []);
    return chat;
  }
  async updateChat(id, patch = {}) {
    const chat = this.chats.find((c) => c.id === id);
    if (!chat) throw Error('Unknown chat');
    if (typeof patch.title === 'string' && patch.title.trim())
      chat.title = patch.title.trim();
    if (typeof patch.pinned === 'boolean') chat.pinned = patch.pinned;
    if ('projectId' in patch) chat.projectId = patch.projectId ?? null;
    return { ...chat };
  }
  async deleteChat(id) {
    const idx = this.chats.findIndex((c) => c.id === id);
    if (idx === -1) throw Error('Unknown chat');
    this.chats.splice(idx, 1);
    this.logs.delete(id);
  }
  async getMessages(id) {
    return structuredClone(this.logs.get(id) ?? []);
  }
  async truncateMessages(id, count) {
    const log = this.logs.get(id);
    if (log) log.length = Math.max(0, Math.min(log.length, count));
  }
  async sendMessage(chatId, message) {
    const reply = normalize(await this.send(message, { chatId }));
    this.logs.get(chatId).push(structuredClone(message), reply);
    return reply;
  }
  async performAction(chatId, action) {
    const log = this.logs.get(chatId);
    const block = log
      .filter((m) => m.role === 'assistant')
      .flatMap((m) => m.blocks)
      .find((b) => b.id === action.blockId);
    if (!block || block.status) throw Error('Action unavailable');
    const type = block.actions?.find((a) => a.id === action.actionId)?.type;
    if (!this.act && type !== 'cancel')
      throw Error('Configure onAction to save changes.');
    const result = await this.act?.(structuredClone(action), { chatId });
    const reply = result == null ? null : normalize(result);
    if (block.type === 'form') {
      block.status = type === 'cancel' ? 'Cancelled' : 'Submitted';
      for (const f of block.payload.data.fields) f.value = action.values[f.id];
    } else if (action.actionId === 'save-code')
      block.payload.data.code = action.values.code;
    else if (action.actionId === 'save-rows')
      block.payload.data.rows = action.values.rows;
    if (reply) log.push(reply);
  }
}

export class RestAdapter extends CallbackAdapter {
  constructor({
    baseUrl,
    headers = {},
    user,
    formatRequest,
    parseResponse,
  }) {
    if (!baseUrl) throw Error('Provide a chat endpoint URL');
    async function post(payload) {
      const body = formatRequest ? formatRequest(payload) : payload;
      const res = await fetch(baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw Error('Chat request failed (HTTP ' + res.status + ')');
      if (res.status === 204) return null;
      const raw = res.headers.get('content-type')?.includes('json')
        ? await res.json()
        : await res.text();
      return parseResponse ? parseResponse(raw, payload) : raw;
    }
    super({
      user,
      onSendMessage: (message, { chatId }) => {
        const text = message.blocks
          .filter((b) => typeof b.payload?.data === 'string' && !b.metadata?.filename)
          .map((b) => b.payload.data)
          .join('\n');
        return post(
          formatRequest
            ? { type: 'message', chatId, message, text }
            : { type: 'message', chatId, message },
        );
      },
      onAction: (action, { chatId }) =>
        post({ type: 'action', chatId, action }),
    });
  }
}
