import { ApiAdapter } from './ApiAdapter.js';

let sequence = 0;
function uid() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    'local-' + Date.now() + '-' + ++sequence
  );
}

function normalize(reply) {
  if (typeof reply === 'string') reply = { text: reply };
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
    const project = { name, id: uid() };
    this.projects.push(project);
    return project;
  }
  async listChats() {
    return [...this.chats];
  }
  async createChat(title, projectId = null) {
    const chat = { id: uid(), title, projectId };
    this.chats.unshift(chat);
    this.logs.set(chat.id, []);
    return chat;
  }
  async getMessages(id) {
    return structuredClone(this.logs.get(id) ?? []);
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
  constructor({ baseUrl, headers = {}, user }) {
    if (!baseUrl) throw Error('Provide a chat endpoint URL');
    async function post(body) {
      const res = await fetch(baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw Error('Chat request failed (HTTP ' + res.status + ')');
      if (res.status === 204) return null;
      return res.headers.get('content-type')?.includes('json')
        ? res.json()
        : res.text();
    }
    super({
      user,
      onSendMessage: (message, { chatId }) =>
        post({ type: 'message', chatId, message }),
      onAction: (action, { chatId }) =>
        post({ type: 'action', chatId, action }),
    });
  }
}
