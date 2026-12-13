class BaseRegistry {
  constructor() {
    this._items = new Map();
  }
  register(key, item) {
    this._items.set(key, item);
    return this;
  }
  get(key) {
    return this._items.get(key);
  }
  has(key) {
    return this._items.has(key);
  }
  list() {
    return Array.from(this._items.values());
  }
}

export class ContentTypeRegistry extends BaseRegistry {}
export class ContentParserRegistry extends BaseRegistry {}
export class ContentProcessorRegistry extends BaseRegistry {}
export class ContentValidatorRegistry extends BaseRegistry {}
export class ContentSerializerRegistry extends BaseRegistry {}

export class ContentResolver {
  constructor(storageProvider = null) {
    this.storageProvider = storageProvider;
  }
  async resolve(block) {
    if (block.payload?.kind === 'inline') return block.payload.data;
    if (block.payload?.kind === 'external_ref' && this.storageProvider && block.payload.uri) {
      return this.storageProvider.get(block.payload.uri);
    }
    return null;
  }
}

export function createDefaultTypeRegistry() {
  const reg = new ContentTypeRegistry();
  const defaults = [
    { type: 'string', category: 'primitive', mimeType: 'text/plain' },
    { type: 'json', category: 'structured_data', mimeType: 'application/json', format: 'json' },
    { type: 'xml', category: 'structured_data', mimeType: 'application/xml', format: 'xml' },
    { type: 'yaml', category: 'structured_data', mimeType: 'application/yaml', format: 'yaml' },
    { type: 'csv', category: 'structured_data', mimeType: 'text/csv', format: 'csv' },
    { type: 'text', category: 'text', mimeType: 'text/plain', format: 'txt' },
    { type: 'markdown', category: 'text', mimeType: 'text/markdown', format: 'md' },
    { type: 'html', category: 'text', mimeType: 'text/html', format: 'html' },
    { type: 'sql', category: 'programming_language', mimeType: 'application/sql', format: 'sql' },
    { type: 'javascript', category: 'programming_language', mimeType: 'text/javascript', format: 'js' },
    { type: 'python', category: 'programming_language', mimeType: 'text/x-python', format: 'py' },
    { type: 'png', category: 'image', mimeType: 'image/png', format: 'png' },
    { type: 'jpeg', category: 'image', mimeType: 'image/jpeg', format: 'jpg' },
    { type: 'mp3', category: 'audio', mimeType: 'audio/mpeg', format: 'mp3' },
    { type: 'mp4', category: 'video', mimeType: 'video/mp4', format: 'mp4' },
    { type: 'pdf', category: 'document', mimeType: 'application/pdf', format: 'pdf' },
  ];
  defaults.forEach((d) => reg.register(d.type, d));
  return reg;
}
