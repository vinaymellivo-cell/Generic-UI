import { CallbackAdapter, RestAdapter } from '../adapters/CallbackAdapter.js';
import { ensureStyles } from '../styles.js';
import { highlightPlugin } from '../../plugins/highlight/index.js';
import { richPlugins } from '../../plugins/rich.js';
import {
  MockApiAdapter,
  CoreIntegrationAdapter,
} from '../adapters/ApiAdapter.js';
import {
  RendererRegistry,
  escapeHtml as e,
} from '../renderers/RendererRegistry.js';
import { Draft, renderForm, ControlRegistry } from '../forms.js';

import { TextDetectors } from '../plugins.js';
const paths = {
  panel: 'M3 4h18v16H3z M9 4v16',
  new: 'M12 4H4v16h16v-8 M10 14l1-4 9-9 3 3-9 9z',
  folder: 'M2 6q0-2 2-2h6l2 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M16 16l6 6',
  plus: 'M4 12h16M12 4v16',
  send: 'M12 20V4M5 11l7-7 7 7',
};
const icon = (k) =>
  '<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[k] +
  '"/></svg>';
export class UniversalChatUI {
  constructor({
    container,
    apiAdapter,
    api,
    onSendMessage,
    onAction,
    user,
    features = {},
    theme = {},
    height,
    rendererRegistry = new RendererRegistry(),
    coreSdk = null,
    plugins = [],
    detectorRegistry,
    controlRegistry = new ControlRegistry(),
    appName = 'Universal Chat',
  }) {
    this.root =
      typeof container === 'string'
        ? document.querySelector(container)
        : container;
    this.api =
      apiAdapter ??
      (onSendMessage
        ? new CallbackAdapter({ onSendMessage, onAction, user })
        : api
          ? new RestAdapter({ ...api, user: user ?? api.user })
          : new MockApiAdapter());
    this.features = {
      projects: true,
      chatHistory: true,
      attachments: true,
      adaptiveComposer: true,
      ...features,
    };
    this.theme = typeof theme === 'string' ? { mode: theme } : theme;
    this.height = height;
    this.renderers = rendererRegistry;
    this.detectors =
      detectorRegistry ??
      coreSdk?.createDefaultDetectorRegistry?.() ??
      new TextDetectors();
    this.controls = controlRegistry;
    if (this.api instanceof MockApiAdapter)
      this.api = this.api.withControls(this.controls);
    this.core = new CoreIntegrationAdapter(coreSdk, this.detectors);
    this.plugins = new Map();
    this.rendererState = new Map();
    this.cleanups = [];
    for (const plugin of plugins) this.use(plugin);
    this.name = appName;
    this.q = (s) => this.root.querySelector(s);
    this.drafts = new Map();
  }
  use(plugin) {
    if (typeof plugin === 'string') {
      if (plugin === 'form') return this;
      const name = plugin === 'editor' ? 'code-editor' : plugin;
      plugin =
        name === 'highlight'
          ? highlightPlugin()
          : richPlugins().find((p) => p.id === name);
      if (!plugin) throw Error('Unknown plugin: ' + name);
    }
    if (!plugin?.id || typeof plugin.install !== 'function')
      throw TypeError('Expected plugin id and install');
    if (this.plugins.has(plugin.id)) return this;
    const dispose = plugin.install({
      controls: this.controls,
      renderers: this.renderers,
      detectors: this.detectors,
    });
    this.plugins.set(
      plugin.id,
      typeof dispose === 'function' ? dispose : () => plugin.dispose?.(),
    );
    return this;
  }
  clearRows() {
    for (const cleanup of this.cleanups.splice(0)) cleanup();
  }
  async mount() {
    const q = this.q;
    ensureStyles(this.root);
    this.root.innerHTML =
      '<div class="uc-shell"><aside><header><b>' +
      e(this.name) +
      '</b><button data-toggle aria-label="Close sidebar">' +
      icon('panel') +
      '</button></header><button data-new>' +
      icon('new') +
      'New chat</button><label class="search">' +
      icon('search') +
      '<input type="search" placeholder="Search chats" aria-label="Search chats"></label><nav></nav><div class="account"></div></aside><main><header><button data-toggle aria-label="Toggle sidebar">' +
      icon('panel') +
      '</button><strong></strong><small>Mock</small></header><article></article><div class="dock"><div role="alert"></div><form novalidate></form><div class="note"></div></div></main><dialog><form method="dialog"><h3>New project</h3><input required maxlength="70" placeholder="Project name" aria-label="Project name"><footer><button type="button">Cancel</button><button class="solid">Create</button></footer></form></dialog></div>';
    const shell = q('.uc-shell');
    shell.dataset.theme = this.theme.mode ?? 'light';
    if (
      this.theme.primaryColor &&
      CSS.supports('color', this.theme.primaryColor)
    )
      shell.style.setProperty('--uc-primary', this.theme.primaryColor);
    if (this.height && CSS.supports('height', this.height))
      shell.style.height = this.height;
    if (!this.features.chatHistory) shell.classList.add('no-history');
    let narrow;
    const resize = () => {
      const next = shell.clientWidth < 760;
      if (narrow !== next) shell.classList.toggle('closed', next);
      narrow = next;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(shell);
    this.destroy = () => {
      this.destroyed = true;
      observer.disconnect();
      this.clearRows();
      for (const dispose of this.plugins.values()) dispose();
      this.plugins.clear();
      this.rendererState.clear();
      this.root.replaceChildren();
    };
    q('main small').hidden = !(this.api instanceof MockApiAdapter);
    q('.note').textContent =
      this.api instanceof MockApiAdapter
        ? 'Mock workspace · Data resets on reload'
        : 'Review your details before submitting.';
    this.root
      .querySelectorAll('[data-toggle]')
      .forEach(
        (b) => (b.onclick = () => q('.uc-shell').classList.toggle('closed')),
      );
    q('[data-new]').onclick = () => this.run(() => this.open(null));
    q('.search input').oninput = () => this.nav();
    q('dialog button').onclick = () => q('dialog').close();
    q('dialog form').onsubmit = (ev) => {
      ev.preventDefault();
      const input = q('dialog input');
      if (!input.value.trim()) return;
      this.run(async () => {
        const p = await this.api.createProject(input.value.trim());
        input.value = '';
        q('dialog').close();
        await this.open(null, p.id);
      });
    };
    q('.dock form').onsubmit = (ev) => {
      ev.preventDefault();
      this.run(() => this.send());
    };
    await this.account();
  }
  async run(fn) {
    if (this.busy || this.destroyed) return;
    this.busy = true;
    this.q('[role=alert]').textContent = '';
    this.q('.uc-shell').inert = true;
    try {
      await fn();
    } catch (err) {
      if (!this.destroyed) this.q('[role=alert]').textContent = err.message;
    } finally {
      this.busy = false;
      if (!this.destroyed) this.q('.uc-shell').inert = false;
    }
  }
  async account() {
    this.user = await this.api.getCurrentUser();
    const accounts = (await this.api.listAccounts?.()) ?? [this.user];
    if (this.destroyed) return;
    this.q('.account').innerHTML =
      '<b>' +
      e(this.user.name.slice(0, 1)) +
      '</b><select aria-label="Account" ' +
      (accounts.length === 1 ? 'disabled' : '') +
      '>' +
      accounts
        .map(
          (a) =>
            '<option value="' +
            e(a.id) +
            '" ' +
            (a.id === this.user.id ? 'selected' : '') +
            '>' +
            e(a.name) +
            '</option>',
        )
        .join('') +
      '</select>';
    this.q('.account select').onchange = (ev) =>
      this.run(async () => {
        await this.api.switchAccount(ev.target.value);
        await this.account();
      });
    await this.open(null);
  }
  async open(id, project = null) {
    if (this.destroyed) return;
    this.id = id;
    this.project = project;
    this.active = null;
    this.files = [];
    this.text = '';
    this.q('.search input').value = '';
    if (this.q('.uc-shell').clientWidth < 760)
      this.q('.uc-shell').classList.add('closed');
    await this.refresh();
  }
  nav() {
    const nav = this.q('nav');
    const search = this.q('.search input').value.toLowerCase();
    const list = (id) =>
      this.chats
        .filter(
          (c) =>
            (!this.features.projects || c.projectId == id) &&
            c.title.toLowerCase().includes(search),
        )
        .map(
          (c) =>
            '<button data-chat="' +
            e(c.id) +
            '" class="' +
            (c.id === this.id ? 'selected' : '') +
            '"><span>' +
            e(c.title) +
            '</span></button>',
        )
        .join('');
    nav.innerHTML =
      '<h4>Projects</h4><button data-project>' +
      icon('plus') +
      'New project</button>' +
      this.projects
        .map(
          (p) =>
            '<details open><summary>' +
            icon('folder') +
            '<span>' +
            e(p.name) +
            '</span></summary><button data-start="' +
            e(p.id) +
            '">+ New chat</button>' +
            list(p.id) +
            '</details>',
        )
        .join('') +
      '<h4>Your chats</h4>' +
      (list(null) ||
        '<small>' + (search ? 'No matches' : 'No chats yet') + '</small>');
    if (!this.features.projects) {
      nav.querySelector('h4').remove();
      nav.querySelector('[data-project]').remove();
    }
    nav.onclick = (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-project')) return this.q('dialog').showModal();
      this.run(() => this.open(b.dataset.chat ?? null, b.dataset.start));
    };
  }
  async refresh() {
    if (this.destroyed) return;
    this.projects = this.features.projects ? await this.api.listProjects() : [];
    this.chats = this.features.chatHistory ? await this.api.listChats() : [];
    if (this.destroyed) return;
    const chat = this.chats.find((c) => c.id === this.id);
    this.project = chat?.projectId ?? this.project;
    const project = this.projects.find((p) => p.id === this.project);
    this.q('main strong').textContent = [
      project?.name,
      chat?.title ?? this.name,
    ]
      .filter(Boolean)
      .join(' / ');
    this.nav();
    const messages = this.id ? await this.api.getMessages(this.id) : [];
    if (this.destroyed) return;
    const box = this.q('article');
    this.q('main').classList.toggle('welcome', !messages.length);
    for (const draft of this.drafts.values()) draft.row = null;
    this.clearRows();
    box.innerHTML = '';
    this.active = null;
    if (!messages.length) {
      box.innerHTML = '<h1>What can I help with?</h1>';
      if (this.api instanceof MockApiAdapter) {
        const prompts = {
          employee: 'Create an employee named Rahul working in IT',
          meeting: 'Schedule a meeting',
          feedback: 'Share feedback',
        };
        for (const k of Object.keys(this.api.forms)) {
          const b = document.createElement('button');
          b.textContent = this.api.forms[k].title;
          b.onclick = () => this.run(() => this.send(prompts[k] ?? k));
          box.append(b);
        }
        for (const item of this.api.examples) {
          if (!this.plugins.has(item.type)) continue;
          const choice = document.createElement('button');
          choice.textContent = item.title;
          choice.onclick = () =>
            this.run(() => this.send('Show ' + item.title));
          box.append(choice);
        }
      }
    }
    // Keep the latest reply visible as lazy renderers acquire their final height.
    let follow = true;
    let previous = 0;
    const onScroll = () => {
      if (box.scrollTop < previous) follow = false;
      if (box.scrollHeight - box.clientHeight - box.scrollTop < 16)
        follow = true;
      previous = box.scrollTop;
    };
    box.addEventListener('scroll', onScroll);
    const layout = new ResizeObserver(() => {
      if (follow) box.scrollTop = box.scrollHeight;
    });
    this.cleanups.push(() => {
      layout.disconnect();
      box.removeEventListener('scroll', onScroll);
    });
    for (const m of messages)
      for (const b of m.blocks) {
        const row = document.createElement('div');
        row.className = m.role === 'user' ? 'user' : 'answer';
        box.append(row);
        layout.observe(row);
        // Preserve explicit block types. Only untyped inline strings need detection.
        const block =
          (!b.type || b.type === 'unknown') &&
          typeof b.payload?.data === 'string'
            ? { ...b, ...this.detectors.detect(b.payload.data) }
            : b;
        // Older registries may only contain display renderers and drop context.
        if (block.type === 'form' && !this.renderers.has?.('form')) {
          this.mountForm(row, block, m);
          continue;
        }
        const stateKey = JSON.stringify([this.user.id, this.id, m.id, b.id]);
        if (!this.rendererState.has(stateKey))
          this.rendererState.set(stateKey, {});
        const output = this.renderers.render(block, {
          state: this.rendererState.get(stateKey),
          form: () => this.mountForm(row, b, m),
          onDispose: (fn) => this.cleanups.push(fn),
          action: (actionId, values) =>
            this.run(async () => {
              await this.api.performAction(this.id, {
                blockId: b.id,
                actionId,
                values,
              });
              this.rendererState.delete(stateKey);
              await this.refresh();
            }),
        });
        if (output instanceof Node) row.append(output);
        else if (output != null) row.innerHTML = output;
      }
    this.compose();
    box.scrollTop = box.scrollHeight;
  }
  mountForm(row, b, m) {
    if (
      m.role !== 'assistant' ||
      !Array.isArray(b.actions) ||
      !Array.isArray(b.payload?.data?.fields) ||
      !b.payload.data.fields.every((f) => this.controls.has(f?.type))
    ) {
      row.textContent =
        'Unsupported form � ' + (b.payload?.data?.title ?? 'unknown fields');
      return;
    }
    const key = JSON.stringify([this.user.id, this.id, b.id]);
    const d =
      this.drafts.get(key) ??
      new Draft(
        b,
        m.interaction?.targetBlockId === b.id ? m.interaction : null,
        this.controls,
      );
    this.drafts.set(key, d);
    d.status = b.status ?? d.status;
    if (
      d.status === 'draft' &&
      (!this.active || m.interaction?.targetBlockId === b.id || !m.interaction)
    )
      this.active = d;
    this.bindCard(row, d);
  }
  bindCard(row, d) {
    row.innerHTML = renderForm(d);
    const labels = [...row.querySelectorAll('label')];
    labels.forEach((l, i) => {
      const f = d.fields[i],
        el = l.querySelector('[data-control],input,select,textarea');
      el.required = !!f.required;
      el.onfocus = () => {
        this.active = d;
        d.target = f;
        this.compose();
      };
      el.oninput = () => {
        d.values[f.id] = this.controls.read(f, el);
        l.querySelector('small').textContent = this.controls.validate(
          f,
          d.values[f.id],
        );
        this.active = d;
        d.target = f;
        this.compose();
      };
      el.onchange = () => {
        if (!this.controls.validate(f, d.values[f.id])) {
          d.target = d.next() ?? (d.free ? null : f);
          this.compose();
        }
      };
    });
    row.querySelectorAll('[data-action]').forEach(
      (btn, i) =>
        (btn.onclick = () =>
          this.run(async () => {
            const a = d.block.actions[i];
            if (a.type === 'submit' && d.next()) {
              labels.forEach(
                (l, j) =>
                  (l.querySelector('small').textContent =
                    this.controls.validate(
                      d.fields[j],
                      d.values[d.fields[j].id],
                    )),
              );
              labels[d.fields.indexOf(d.next())].scrollIntoView({
                block: 'center',
              });
              this.active = d;
              d.target = d.next();
              this.compose();
              return;
            }
            await this.api.performAction(this.id, {
              blockId: d.block.id,
              actionId: a.id,
              values: a.type === 'submit' ? d.result() : d.values,
            });
            d.status = a.type === 'submit' ? 'Submitted' : 'Cancelled';
            await this.refresh();
          })),
    );
    d.row = row;
  }
  compose() {
    if (!this.features.adaptiveComposer) this.active = null;
    const d = this.active,
      f = d?.target,
      form = this.q('.dock form');
    form.innerHTML =
      (f
        ? '<div class="guide"><b>' +
          e(f.label) +
          '</b>' +
          (d.free
            ? '<button type="button" data-mode>Type a message</button>'
            : '') +
          '</div>'
        : d
          ? '<div class="guide">Edit by label, e.g. ' +
            e(d.fields[0].label) +
            ': … <button type="button" data-mode>Use controls</button></div>'
          : '') +
      '<div class="entry">' +
      (f
        ? this.controls.render(f, d.values[f.id])
        : '<button type="button" aria-label="Attach files">' +
          icon('plus') +
          '</button><input hidden type="file" multiple><textarea rows="1" placeholder="Ask anything">' +
          e(this.text) +
          '</textarea>') +
      '<button class="solid send" aria-label="' +
      (f ? 'Apply field' : 'Send') +
      '">' +
      icon('send') +
      '</button></div><small></small>';
    const field = form.querySelector(
      '.entry [data-control],.entry input:not([hidden]),textarea,select',
    );
    field.setAttribute('aria-label', f?.label ?? 'Message');
    if (form.querySelector('[data-mode]'))
      form.querySelector('[data-mode]').onclick = () => {
        d.target = f ? null : (d.next() ?? d.fields[0]);
        this.compose();
      };
    if (!f) {
      field.oninput = () => (this.text = field.value);
      const file = form.querySelector('[type=file]');
      if (this.features.attachments)
        form.querySelector('.entry button').onclick = () => file.click();
      else {
        form.querySelector('.entry button').remove();
        file.remove();
      }
      const show = () =>
        (form.querySelector('small').textContent = this.files
          .map((x) => x.name)
          .join(', '));
      file.onchange = () => {
        this.files = [...file.files];
        show();
      };
      show();
    }
    field.onkeydown = (ev) => {
      if (
        ev.key === 'Enter' &&
        !ev.shiftKey &&
        !ev.isComposing &&
        field.tagName !== 'SELECT'
      ) {
        ev.preventDefault();
        form.requestSubmit();
      }
    };
  }
  async send(prompt) {
    const d = this.active,
      f = d?.target;
    if (f) {
      const el = this.q(
        '.entry [data-control],.entry input,.entry select,.entry textarea',
      );
      const v = this.controls.read(f, el);
      const err = this.controls.validate(f, v);
      if (err || el.validity?.badInput)
        throw Error(err || 'Enter a valid value');
      d.values[f.id] = v;
      d.target = d.next() ?? (d.free ? null : f);
      this.bindCard(d.row, d);
      this.compose();
      d.row.scrollIntoView({ block: 'nearest' });
      return;
    }
    const text = prompt ?? this.text.trim();
    if (!text && !this.files.length) return;
    const msg = this.core.buildUserMessage(text, this.files);
    if (d && d.apply(text)) {
      msg.context = { ...msg.context, editedBlockId: d.block.id };
      this.bindCard(d.row, d);
    }
    if (!this.id)
      this.id = (
        await this.api.createChat(text.slice(0, 48) || 'New chat', this.project)
      ).id;
    await this.api.sendMessage(this.id, msg);
    this.text = '';
    this.files = [];
    await this.refresh();
  }
}
