import { UniversalChatUI } from './components/UniversalChatUI.js';

// Register explicitly to avoid side effects when importing the SDK in Node.
export function defineUniversalChat(tag = 'universal-chat') {
  if (customElements.get(tag)) return customElements.get(tag);
  class ChatElement extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this.options ??= {};
    }
    use(plugin) {
      this.chat?.use(plugin);
      this.options = {
        ...this.options,
        plugins: [...(this.options.plugins ?? []), plugin],
      };
      return this;
    }
    connectedCallback() {
      const endpoint = this.getAttribute('api-url');
      const height = this.getAttribute('height');
      if (height && CSS.supports('height', height)) this.style.height = height;
      const container = document.createElement('div');
      container.className = 'uc-host';
      this.shadowRoot.replaceChildren(container);
      this.chat = new UniversalChatUI({
        appName: this.getAttribute('app-name') || undefined,
        api: endpoint ? { baseUrl: endpoint } : undefined,
        theme: this.getAttribute('theme') || 'light',
        plugins: this.hasAttribute('plugins')
          ? this.getAttribute('plugins').split(/[, ]+/).filter(Boolean)
          : ['highlight', 'markdown', 'chart', 'table', 'pdf', 'editor'],
        ...this.options,
        container,
      });
      const chat = this.chat;
      this.ready = chat.mount().catch((error) => {
        if (this.chat === chat) throw error;
      });
    }
    disconnectedCallback() {
      this.chat?.destroy();
      this.chat = null;
    }
  }
  customElements.define(tag, ChatElement);
  return ChatElement;
}
