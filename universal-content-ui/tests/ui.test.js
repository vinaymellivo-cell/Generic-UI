import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  RendererRegistry,
  sanitizeHtml,
  MockApiAdapter,
  CoreIntegrationAdapter,
} from '../src/index.js';
import * as coreSdk from '../../universal-content-core/src/index.js';

describe('universal-content-ui', () => {
  it('renders built-in and custom renderers and sanitizes HTML', () => {
    const reg = new RendererRegistry();
    reg.register('chart', (b) => `<div class="chart">${b.payload.data.title}</div>`);

    assert.match(reg.render({ type: 'sql', payload: { data: 'SELECT 1;' } }), /data-lang="sql"/);
    assert.match(reg.render({ type: 'chart', payload: { data: { title: 'Sales' } } }), /Sales/);
    assert.match(reg.render({ type: 'unknown_xyz', payload: { data: 'hi' } }), /uc-fallback/);
    assert.equal(sanitizeHtml('<p onclick="alert(1)">ok</p><script>bad()</script>'), '<p>ok</p>');
  });

  it('works independently with MockApiAdapter', async () => {
    const api = new MockApiAdapter();
    const chat = await api.createChat('Test Chat');
    const reply = await api.sendMessage(chat.id, {
      specVersion: '1.0.0',
      id: 'm1',
      role: 'user',
      timestamp: new Date().toISOString(),
      blocks: [],
    });
    assert.equal(reply.role, 'assistant');
    assert.equal(reply.specVersion, '1.0.0');
  });

  it('optionally integrates with universal-content-core via CoreIntegrationAdapter', () => {
    const adapter = new CoreIntegrationAdapter(coreSdk);
    const msg = adapter.buildUserMessage('Check:\n```sql\nSELECT * FROM users;\n```');
    assert.equal(msg.specVersion, '1.0.0');
    assert.equal(msg.blocks.length, 2);
    assert.equal(msg.blocks[1].type, 'sql');
  });
});
