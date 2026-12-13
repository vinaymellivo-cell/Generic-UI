const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const p = await browser.newPage();
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e);
    });
    p.setDefaultTimeout(4000);
    const url = 'http://127.0.0.1:8097/.verify/consumer/standalone.html';
    await p.goto(url);
    await p.getByText('PDF viewer').click();
    await p.locator('canvas').waitFor();
    await p.getByText('New chat', { exact: true }).first().click();
    await p.getByText('Share feedback').click();
    await p.locator('fieldset textarea').waitFor();
    await p.route('**/chat-test', async (route) => {
      const body = route.request().postDataJSON();
      assert.equal(body.message.blocks[0].payload.data, 'Hello');
      await route.fulfill({
        json: {
          blocks: [
            {
              type: 'markdown',
              payload: { kind: 'inline', data: '## REST works' },
            },
          ],
        },
      });
    });
    await p.evaluate(() => {
      document.body.innerHTML =
        '<universal-chat height="600px" theme="dark" api-url="/chat-test"></universal-chat>';
    });
    await p.locator('.entry textarea').fill('Hello');
    await p.locator('.send').click();
    await p.getByText('REST works').waitFor();
    assert.equal(
      await p.locator('.uc-shell').evaluate((el) => el.offsetHeight),
      600,
    );
    await p.evaluate(async () => {
      document.body.innerHTML = '<div id="host"></div>';
      const { UniversalChatUI } =
        await import('./node_modules/universal-content-ui/src/index.js');
      const app = new UniversalChatUI({
        container: '#host',
        features: { projects: false, chatHistory: false, attachments: false },
        onSendMessage: async () => ({
          blocks: [
            {
              id: 'f',
              type: 'form',
              payload: {
                data: {
                  title: 'Confirm',
                  fields: [
                    { id: 'name', type: 'text', label: 'Name', value: 'Alex' },
                  ],
                },
              },
              actions: [{ id: 'save', type: 'submit', label: 'Save' }],
            },
          ],
        }),
        onAction: async (a) => 'Saved ' + a.values.name,
      });
      await app.mount();
    });
    await p.locator('.entry textarea').fill('Hello');
    await p.locator('.send').click();
    await p.getByText('Save', { exact: true }).click();
    await p.getByText('Saved Alex').waitFor();
    assert.equal(await p.locator('aside').isVisible(), false);
    assert.equal(await p.locator('input[type=file]').count(), 0);
    assert.deepEqual(errors, []);
    console.log('ZIP, REST, installed UI and callbacks passed');
  } finally {
    await browser.close();
  }
})();
