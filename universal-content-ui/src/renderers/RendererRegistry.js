export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeUri(uri, allowDataImage = false) {
  const s = String(uri ?? '').trim();
  if (!s) return '';
  if (/^(https?:|blob:)/i.test(s)) return s;
  if (
    allowDataImage &&
    /^data:image\/(?:png|jpe?g|gif|webp|svg\+xml|bmp|ico|avif)[;,]/i.test(s)
  )
    return s;
  if (/^data:audio\/(?:wav|mpeg|mp3|ogg|webm)[;,]/i.test(s)) return s;
  return '';
}

export function sanitizeHtml(html) {
  return String(html ?? '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '')
    .replace(/\son\w+='[^']*'/gi, '')
    .replace(/javascript:/gi, '');
}

export class RendererRegistry {
  constructor() {
    this._renderers = new Map();
    this._registerDefaults();
  }

  has(type) {
    return this._renderers.has(type);
  }

  register(type, rendererFn) {
    if (!type || typeof rendererFn !== 'function')
      throw TypeError('Expected renderer function');
    this._renderers.set(type, rendererFn);
    return this;
  }

  render(block, context) {
    const fn =
      this._renderers.get(block.type) ||
      (block.category === 'programming_language' &&
        this._renderers.get('code')) ||
      (block.metadata?.filename && this._renderers.get('file')) ||
      this._renderers.get('fallback');
    return fn(block, context);
  }

  _registerDefaults() {
    this.register('form', (block, ctx) =>
      ctx?.form ? ctx.form() : this._renderers.get('fallback')(block),
    );
    this.register(
      'text',
      (b) => `<div class="uc-text">${escapeHtml(b.payload?.data ?? '')}</div>`,
    );
    this.register(
      'markdown',
      (b) => `<div class="uc-text">${escapeHtml(b.payload?.data ?? '')}</div>`,
    );
    this.register(
      'sql',
      (b) =>
        `<pre class="uc-code" data-lang="sql"><code>${escapeHtml(b.payload?.data ?? '')}</code></pre>`,
    );
    this.register(
      'code',
      (b) =>
        `<pre class="uc-code" data-lang="${escapeHtml(b.format || 'code')}"><code>${escapeHtml(b.payload?.data ?? '')}</code></pre>`,
    );
    this.register('json', (b) => {
      const text =
        typeof b.payload?.data === 'string'
          ? b.payload.data
          : JSON.stringify(b.payload?.data, null, 2);
      return `<pre class="uc-code" data-lang="json"><code>${escapeHtml(text)}</code></pre>`;
    });
    this.register(
      'html',
      (b) => `<div class="uc-html">${escapeHtml(b.payload?.data ?? '')}</div>`,
    );
    this.register(
      'image',
      (b) =>
        `<img class="uc-image" src="${escapeHtml(safeUri(b.payload?.uri || b.payload?.data || '', true))}" alt="${escapeHtml(b.metadata?.filename || 'image')}" />`,
    );
    this.register(
      'audio',
      (b) =>
        `<audio class="uc-audio" controls src="${escapeHtml(safeUri(b.payload?.uri || b.payload?.data || ''))}"></audio>`,
    );
    this.register(
      'video',
      (b) =>
        `<video class="uc-video" controls src="${escapeHtml(safeUri(b.payload?.uri || b.payload?.data || ''))}"></video>`,
    );
    this.register(
      'pdf',
      (b) =>
        `<div class="uc-doc">📄 ${escapeHtml(b.metadata?.filename || 'Document.pdf')}</div>`,
    );
    this.register('file', (b) => {
      const name = b.metadata?.filename || b.payload?.data || 'File';
      const ext = (name.includes('.') ? name.split('.').pop() : 'FILE')
        .slice(0, 6)
        .toUpperCase();
      const bytes = b.metadata?.sizeBytes;
      const size =
        typeof bytes !== 'number'
          ? ''
          : bytes < 1024
            ? bytes + ' B'
            : bytes < 1048576
              ? Math.round(bytes / 1024) + ' KB'
              : (bytes / 1048576).toFixed(1) + ' MB';
      return (
        `<div class="uc-file">` +
        `<span class="uc-file-badge">${escapeHtml(ext)}</span>` +
        `<div class="uc-file-info"><strong>${escapeHtml(name)}</strong>` +
        (size ? `<small>${escapeHtml(size)}</small>` : '') +
        `</div></div>`
      );
    });
    this.register(
      'fallback',
      (b) =>
        `<div class="uc-fallback">[${escapeHtml(b.type)}] ${escapeHtml(JSON.stringify(b.payload?.data ?? b.payload?.uri ?? ''))}</div>`,
    );
  }
}
