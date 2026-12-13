import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createUniversalMessage,
  createContentBlock,
  createPayload,
  createDefaultTypeRegistry,
  detectTextContent,
  detectBinarySignature,
  parseMixedTextToBlocks,
  serializeUniversalMessage,
  deserializeUniversalMessage,
  MemoryStorageProvider,
  ContentResolver,
} from '../src/index.js';

describe('universal-content-core', () => {
  it('builds and serializes a multimodal UniversalMessage', () => {
    const blocks = parseMixedTextToBlocks('Here is a query:\n```sql\nSELECT * FROM users;\n```');
    const msg = createUniversalMessage({ role: 'user', blocks });
    assert.equal(msg.specVersion, '1.0.0');
    assert.equal(msg.blocks.length, 2);
    assert.equal(msg.blocks[0].type, 'text');
    assert.equal(msg.blocks[1].type, 'sql');

    const roundtrip = deserializeUniversalMessage(serializeUniversalMessage(msg));
    assert.equal(roundtrip.id, msg.id);
    assert.equal(roundtrip.blocks[1].payload.data, 'SELECT * FROM users;');
  });

  it('supports custom plugin type registration and unknown types', () => {
    const reg = createDefaultTypeRegistry();
    reg.register('geojson', { type: 'geojson', category: 'other', mimeType: 'application/geo+json' });
    assert.equal(reg.has('geojson'), true);

    const unknownBlock = createContentBlock({
      category: 'unknown',
      type: 'custom/quantum-blob',
      payload: createPayload({ kind: 'inline', data: 'opaque' }),
    });
    assert.equal(unknownBlock.type, 'custom/quantum-blob');
  });

  it('detects SQL, JSON, and PDF magic bytes with confidence', () => {
    assert.equal(detectTextContent('SELECT id FROM orders WHERE total > 10;').type, 'sql');
    assert.equal(detectTextContent('{"ok": true}').type, 'json');
    const pdfSig = detectBinarySignature(new Uint8Array([0x25, 0x50, 0x44, 0x46]));
    assert.equal(pdfSig.type, 'pdf');
  });

  it('resolves external_ref payloads via optional StorageProvider', async () => {
    const storage = new MemoryStorageProvider();
    const uri = await storage.put('doc1.txt', 'hello external');
    const resolver = new ContentResolver(storage);
    const block = createContentBlock({
      type: 'text',
      payload: createPayload({ kind: 'external_ref', uri }),
    });
    assert.equal(await resolver.resolve(block), 'hello external');
  });
});
