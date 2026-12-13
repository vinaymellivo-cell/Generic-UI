import { it } from 'node:test';
import assert from 'node:assert/strict';
import { MockApiAdapter, UniversalChatUI } from '../src/index.js';
import { richPlugins } from '../plugins/rich.js';
it('registers one mock example per rich plugin and recognizes markdown', async () => {
  const chat = new UniversalChatUI({ plugins: richPlugins() });
  const api = chat.api;
  const { id } = await api.createChat('Examples');
  assert.equal(chat.detectors.detect('## Title').type, 'markdown');
  assert.equal(api.examples.length, 5);
  for (const item of api.examples) {
    const reply = await api.sendMessage(
      id,
      chat.core.buildUserMessage('Show ' + item.title),
    );
    assert.equal(reply.blocks[0].type, item.type);
    assert.ok(chat.plugins.has(item.type));
  }
});
it('saves edits to the target block, isolates chats and rejects invalid changes', async () => {
  const api = new MockApiAdapter();
  const { id } = await api.createChat('First');
  const other = await api.createChat('Second');
  const request = async (chat, text) =>
    (await api.sendMessage(chat, { blocks: [{ payload: { data: text } }] }))
      .blocks[0];
  const table = await request(id, 'table');
  const code = await request(id, 'code editor');
  const rows = table.payload.data.rows;
  const save = () =>
    api.performAction(id, {
      actionId: 'save-rows',
      blockId: table.id,
      values: { rows },
    });
  rows[0].target = -1;
  await assert.rejects(save());
  rows[0].target = 222;
  rows[0].orders = 999;
  await save();
  const update = {
    actionId: 'save-code',
    blockId: code.id,
    values: { code: 'const x = 42;' },
  };
  await assert.rejects(api.performAction(other.id, update));
  await api.performAction(id, update);
  const messages = await api.getMessages(id);
  assert.equal(messages[1].blocks[0].payload.data.rows[0].target, 222);
  assert.equal(messages[1].blocks[0].payload.data.rows[0].orders, 180);
  assert.equal(messages[3].blocks[0].payload.data.code, 'const x = 42;');
  assert.equal(
    (await request(other.id, 'table')).payload.data.rows[0].target,
    170,
  );
});
