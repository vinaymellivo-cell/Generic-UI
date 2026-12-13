import { it } from 'node:test';
import assert from 'node:assert/strict';
import { UniversalChatUI, MockApiAdapter } from '../src/index.js';
import { highlightPlugin } from '../plugins/highlight/index.js';
import * as coreSdk from '../../universal-content-core/src/index.js';

it('isolates registrations and supports standalone detection and rendering', () => {
  const a = new UniversalChatUI({}),
    b = new UniversalChatUI({});
  let installed = 0;
  const plugin = {
    id: 'tag',
    install({ detectors, renderers, controls }) {
      installed++;
      detectors.register({
        id: 'tag',
        detect: (s) =>
          s.startsWith('#')
            ? { type: 'tag', category: 'text', confidence: 1 }
            : null,
      });
      renderers.register('tag', () => '<b>tag</b>');
      controls.register('tag', () => '<input>');
    },
  };
  a.use(plugin).use(plugin);
  assert.equal(installed, 1);
  const block = a.core.buildUserMessage('#hello').blocks[0];
  assert.equal(a.renderers.render(block), '<b>tag</b>');
  assert.equal(b.controls.has('tag'), false);
  assert.equal(b.core.buildUserMessage('#hello').blocks[0].type, 'text');
  assert.match(b.renderers.render(block), /uc-fallback/);
});
it('uses the local Highlight.js plugin in both configurations', () => {
  for (const sdk of [null, coreSdk]) {
    const ui = new UniversalChatUI({
      coreSdk: sdk,
      plugins: [
        highlightPlugin({ createDetector: sdk?.createHighlightJsDetector }),
      ],
    });
    const [block] = ui.core.buildUserMessage(
      'public static void main(String[] args) { System.out.println("Hello"); }',
    ).blocks;
    assert.equal(block.category, 'programming_language');
    assert.match(ui.renderers.render(block), /hljs-/);
    assert.doesNotMatch(
      ui.renderers.render({
        type: 'javascript',
        payload: { data: 'const x = "<script>";' },
      }),
      /<script>/,
    );
  }
  assert.equal(
    coreSdk.defaultDetectorRegistry._detectors.some(
      (d) => d.id === 'highlightjs-detector',
    ),
    false,
  );
});
it('applies plugin validation at submission', async () => {
  const api = new MockApiAdapter({
    test: {
      title: 'Test',
      fields: [{ id: 'token', label: 'Token', type: 'token', required: true }],
    },
  });
  const ui = new UniversalChatUI({
    apiAdapter: api,
    plugins: [
      {
        id: 'token',
        install({ controls }) {
          controls.register('token', {
            render: () => '<input>',
            validate: (v) => (v === 'abc' ? '' : 'Invalid'),
          });
        },
      },
    ],
  });
  const chat = await api.createChat('Test');
  const m = await ui.api.sendMessage(chat.id, ui.core.buildUserMessage('test'));
  const submit = (token) =>
    ui.api.performAction(chat.id, {
      blockId: m.blocks[0].id,
      actionId: 'save',
      values: { token },
    });
  await assert.rejects(submit('bad'));
  await submit('abc');
});
