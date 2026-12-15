import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ControlRegistry,
  MockApiAdapter,
  RendererRegistry,
  RestAdapter,
  safeUri,
  templates,
  validate,
} from '../src/index.js';

describe('extensions, controls, and generic RestAdapter', () => {
  it('registers all 90 controls and supports partial extension + isrequired', () => {
    const reg = new ControlRegistry();
    for (const f of templates.controls.fields) {
      assert.equal(reg.has(f.type), true, `Missing control: ${f.type}`);
    }
    let mounted = false;
    reg.register('date', {
      mount: () => {
        mounted = true;
      },
    });
    assert.match(reg.render({ id: 'd', label: 'Date', type: 'date' }, '2026-12-15'), /type="date"/);
    reg.mount({ id: 'd', label: 'Date', type: 'date' }, {}, '2026-12-15', {});
    assert.equal(mounted, true);

    assert.equal(validate({ id: 'q', label: 'Q', type: 'text', isrequired: true }, ''), 'Required');
    assert.equal(validate({ id: 'q', label: 'Q', type: 'text', isrequired: false }, ''), '');
  });

  it('supports project/chat pin, rename, move, delete, truncate, and filename isolation', async () => {
    const api = new MockApiAdapter().withControls(new ControlRegistry());
    const p = await api.createProject('Alpha');
    await api.updateProject(p.id, { name: 'Beta', pinned: true });
    assert.equal((await api.listProjects()).find((x) => x.id === p.id).name, 'Beta');

    const c = await api.createChat('First');
    await api.updateChat(c.id, { title: 'Renamed', pinned: true, projectId: p.id });
    const updated = (await api.listChats()).find((x) => x.id === c.id);
    assert.equal(updated.title, 'Renamed');
    assert.equal(updated.pinned, true);
    assert.equal(updated.projectId, p.id);

    // Uploading a PDF filename must not trigger the demo PDF
    const fileReply = await api.sendMessage(c.id, {
      id: 'u1',
      specVersion: '1.0.0',
      role: 'user',
      timestamp: new Date().toISOString(),
      blocks: [
        {
          id: 'b1',
          order: 0,
          category: 'document',
          type: 'pdf',
          metadata: { filename: 'my-doc.pdf', sizeBytes: 1200 },
          payload: { kind: 'inline', data: 'my-doc.pdf' },
        },
      ],
    });
    assert.match(fileReply.blocks[0].payload.data, /Received my-doc\.pdf/);

    await api.truncateMessages(c.id, 0);
    assert.equal((await api.getMessages(c.id)).length, 0);

    await api.deleteProject(p.id);
    assert.equal((await api.listChats()).find((x) => x.id === c.id).projectId, null);
    await api.deleteChat(c.id);
    assert.equal((await api.listChats()).some((x) => x.id === c.id), false);
  });

  it('RestAdapter supports formatRequest, parseResponse, and auto-extraction', async () => {
    const origFetch = globalThis.fetch;
    const seen = [];
    const responses = [
      { answer: 'From answer key' },
      { choices: [{ message: { content: 'From OpenAI' } }] },
      { candidates: [{ content: { parts: [{ text: 'From Gemini' }] } }] },
    ];
    globalThis.fetch = async (_url, init) => {
      seen.push(JSON.parse(init.body));
      const payload = responses.shift();
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        json: async () => payload,
      };
    };
    try {
      const api = new RestAdapter({
        baseUrl: 'https://example.test/chat',
        formatRequest: ({ text }) => ({ prompt: text }),
      });
      const chat = await api.createChat('API');
      const userMsg = (txt) => ({
        id: 'm',
        specVersion: '1.0.0',
        role: 'user',
        timestamp: new Date().toISOString(),
        blocks: [{ id: 'b', order: 0, category: 'text', type: 'text', payload: { kind: 'inline', data: txt } }],
      });
      assert.equal((await api.sendMessage(chat.id, userMsg('hi'))).blocks[0].payload.data, 'From answer key');
      assert.deepEqual(seen[0], { prompt: 'hi' });
      assert.equal((await api.sendMessage(chat.id, userMsg('2'))).blocks[0].payload.data, 'From OpenAI');
      assert.equal((await api.sendMessage(chat.id, userMsg('3'))).blocks[0].payload.data, 'From Gemini');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('RendererRegistry renders uploaded files cleanly with uc-file', () => {
    const reg = new RendererRegistry();
    const html = reg.render({
      type: 'vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      metadata: { filename: 'budget.xlsx', sizeBytes: 2048 },
      payload: { kind: 'inline', data: 'budget.xlsx' },
    });
    assert.match(html, /uc-file/);
    assert.match(html, /XLSX/);
    assert.match(html, /budget\.xlsx/);
  });

  it('neutralizes XSS payloads and unsafe URI schemes in rendered blocks', () => {
    const reg = new RendererRegistry();
    const xssHtml = reg.render({
      type: 'html',
      payload: { data: '<img src=x onerror=alert(1)><script>alert(2)</script>' },
    });
    assert.equal(xssHtml.includes('<script>'), false);
    assert.equal(xssHtml.includes('<img'), false);

    assert.equal(safeUri('javascript:alert(1)', true), '');
    assert.equal(safeUri('data:text/html,<script>alert(1)</script>', true), '');
    assert.equal(safeUri('https://example.com/a.png', true), 'https://example.com/a.png');

    const imgHtml = reg.render({
      type: 'image',
      payload: { uri: 'javascript:alert(1)' },
    });
    assert.equal(imgHtml.includes('javascript:'), false);
  });
});
