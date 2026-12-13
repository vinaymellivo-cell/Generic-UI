export class StorageProvider {
  async put(_key, _data) {
    throw new Error('Not implemented');
  }
  async get(_key) {
    throw new Error('Not implemented');
  }
  async delete(_key) {
    throw new Error('Not implemented');
  }
}

export class MemoryStorageProvider extends StorageProvider {
  constructor() {
    super();
    this._store = new Map();
  }
  async put(key, data) {
    this._store.set(key, data);
    return `memory://${key}`;
  }
  async get(key) {
    const cleanKey = key.replace(/^memory:\/\//, '');
    return this._store.get(cleanKey) ?? null;
  }
  async delete(key) {
    const cleanKey = key.replace(/^memory:\/\//, '');
    return this._store.delete(cleanKey);
  }
}
