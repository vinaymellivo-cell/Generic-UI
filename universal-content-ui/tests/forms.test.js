import { it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MockApiAdapter,
  Draft,
  validate,
  CoreIntegrationAdapter,
} from '../src/index.js';
import * as core from '../../universal-content-core/src/index.js';
const input = (text) => new CoreIntegrationAdapter().buildUserMessage(text);
it('validates and commits a custom form once', async () => {
  const api = new MockApiAdapter({
    order: {
      title: 'Order',
      fields: [
        { id: 'qty', label: 'Units', type: 'number', min: 1, required: true },
        {
          id: 'color',
          label: 'Colour',
          type: 'select',
          options: ['Red', 'Blue'],
          required: true,
        },
      ],
    },
  });
  const { id } = await api.createChat('Order');
  const m = await api.sendMessage(id, input('order'));
  const d = new Draft(m.blocks[0], m.interaction);
  assert.throws(() => d.apply('Units: 2, Colour: Yellow'));
  assert.equal(d.values.qty, '');
  const action = { blockId: d.block.id, actionId: 'save', values: d.values };
  await assert.rejects(api.performAction(id, action));
  d.apply('Change the units to 3 and colour to red');
  await api.performAction(id, action);
  assert.deepEqual(api.current.submissions[0].values, { qty: 3, color: 'Red' });
  await assert.rejects(api.performAction(id, action));
});
it('isolates projects, chats and cancelled actions', async () => {
  const api = new MockApiAdapter();
  const project = await api.createProject('HR');
  const chat = await api.createChat('Hire', project.id);
  const m = await api.sendMessage(
    chat.id,
    input('Create employee named Rahul working in IT'),
  );
  const draft = new Draft(m.blocks[0], m.interaction);
  assert.equal(draft.target.id, 'joiningDate');
  assert.equal(draft.values.name, 'Rahul');
  await api.performAction(chat.id, {
    blockId: draft.block.id,
    actionId: 'cancel',
    values: draft.values,
  });
  assert.equal(api.current.submissions.length, 0);
  await api.switchAccount('usr_1');
  await assert.rejects(api.getMessages(chat.id));
  await assert.rejects(api.createChat('Test', project.id));
  assert.deepEqual(await api.listChats(), []);
});
it('round trips interactive messages through core', async () => {
  const api = new MockApiAdapter();
  const m = await api.sendMessage(
    (await api.createChat('Test')).id,
    input('meeting'),
  );
  const msg = core.createUniversalMessage({
    role: 'assistant',
    blocks: m.blocks.map(core.createContentBlock),
    interaction: m.interaction,
  });
  assert.deepEqual(
    core.deserializeUniversalMessage(core.serializeUniversalMessage(msg)),
    msg,
  );
  assert.equal(msg.specVersion, '1.1.0');
});
it('checks calendar, time, email, checkbox and optional fields', () => {
  for (const [type, value] of [
    ['date', '2025-02-29'],
    ['time', '24:00'],
    ['email', 'abc'],
    ['checkbox', false],
  ])
    assert.ok(validate({ type, required: true }, value));
  assert.equal(validate({ type: 'number', min: 1 }, ''), '');
});
