const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const p = await browser.newPage();
    p.setDefaultTimeout(2500);
    p.on('pageerror', console.error);
    await p.goto('http://localhost:8097/');
    const l = (s) => p.locator(s),
      click = (s) => l(s).first().click();
    await p.getByRole('button', { name: 'Share feedback' }).click();
    assert.equal(await l('.uc-fallback').count(), 0);
    assert.equal(await l('fieldset input[type=number]').inputValue(), '5');
    await l('.uc-card').screenshot({ path: '.verify/feedback.png' });
    await l('fieldset textarea').fill('Easy to use');
    await l('fieldset input[type=checkbox]').check();
    await click('article footer .solid');
    await l('text=Submitted').first().waitFor();
    await click('[data-project]');
    await l('dialog input').fill('HR');
    await click('dialog .solid');
    await click('article button');
    assert.equal(await l('fieldset input').first().inputValue(), 'Rahul');
    await l('.entry input').fill('2026-12-31');
    await click('.send');
    await l('.entry input').fill('50000');
    await click('.send');
    await l('.entry textarea').fill(
      'Change the department to Finance and salary to 60000',
    );
    await click('.send');
    assert.equal(await l('fieldset select').inputValue(), 'Finance');
    assert.equal(await l('fieldset input').last().inputValue(), '60000');
    await l('fieldset input').first().fill('Mira');
    await click('[data-new]');
    await click('[data-chat]');
    assert.equal(await l('fieldset input').first().inputValue(), 'Mira');
    await click('footer .solid');
    await l('text=Submitted').first().waitFor();
    await l('.account select').selectOption({ index: 1 });
    assert.equal(await l('[data-chat]').count(), 0);
    await p.setViewportSize({ width: 375, height: 680 });
    await l('article button').nth(2).click();
    await click('article footer .solid');
    await l('text=Required').first().waitFor();
    await click('article footer button');
    await l('text=Cancelled').first().waitFor();
    await p.goto(
      'http://127.0.0.1:8097/universal-content-ui/examples/embedded.html',
    );
    await p.getByText('Pick a color').click();
    await l('.entry input').fill('#abcdef');
    await click('.send');
    assert.equal(await l('fieldset input').inputValue(), '#abcdef');
    await click('article footer .solid');
    await click('main header button');
    await click('[data-new]');
    await l('.entry textarea').fill('#2266bb');
    await click('.send');
    await click('.user button');
    assert.equal(await l('.user button').textContent(), '#2266BB');
    await l('.entry textarea').fill(
      'public static void main(String[] args) { System.out.println("Hello"); }',
    );
    await click('.send');
    await l('.user .hljs span').first().waitFor();
    // Simulate a cached display-only registry without form support.
    await p.route('**/RendererRegistry.js', async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(
        'this._registerDefaults();',
        "this._registerDefaults(); this._renderers.delete('form');",
      );
      await route.fulfill({ response, body });
    });
    await p.goto('http://127.0.0.1:8097/universal-content-ui/examples/');
    await p.getByRole('button', { name: 'Share feedback' }).click();
    await l('fieldset textarea').waitFor();
    assert.equal(await l('.uc-fallback').count(), 0);
    console.log('Edge workflow passed');
  } finally {
    await browser.close();
  }
})();
