const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const p = await browser.newPage({ viewport: { width: 1100, height: 830 } });
    const errors = [];
    p.on('pageerror', (err) => {
      errors.push(err.message);
      console.error(err);
    });
    p.on('console', (m) => {
      if (m.type() !== 'log') console.log(m.text().slice(0, 200));
    });
    p.setDefaultTimeout(5000);
    await p.goto('http://127.0.0.1:8097/universal-content-ui/examples/');
    const loc = (s) => p.locator(s),
      btn = (name) =>
        p.getByRole('button', { name, exact: true }).first().click();
    for (const [key, label] of Object.entries({
      markdown: 'Markdown',
      chart: 'Interactive chart',
      table: 'Editable table',
      pdf: 'PDF viewer',
      'code-editor': 'Code editor',
    })) {
      console.log(key);
      await btn(label);
      const host = loc('[data-plugin="' + key + '"]');
      await host.waitFor();
      await host
        .locator('small')
        .filter({ hasText: 'Loading…' })
        .waitFor({ state: 'hidden' });
      console.log(await host.locator('small').textContent());
      if (key === 'markdown') {
        await host.locator('table').waitFor();
        assert.equal(await host.locator('tbody tr').count(), 3);
      }
      if (key === 'chart') {
        await btn('Line');
        await btn('Pie');
        await host.locator('canvas').waitFor();
      }
      if (key === 'table') {
        const search = host.locator('input[type=search]');
        await search.fill('Mira');
        await loc('.tabulator-row').nth(1).waitFor({ state: 'hidden' });
        const cell = loc('.tabulator-cell[tabulator-field=owner]').first();
        await cell.dblclick();
        await cell.locator('input').fill('Anil');
        await cell.locator('input').press('Enter');
        await btn('Save rows');
        await p.getByText('Table saved in this chat.').waitFor();
        await loc('.tabulator-cell')
          .filter({ hasText: 'Anil' })
          .first()
          .waitFor();
      }
      if (key === 'pdf') {
        await loc('canvas').waitFor();
        for (let i = 1; i <= 2; i++) {
          if (i === 2) await btn('Next');
          await p.waitForTimeout(550);
          await loc('canvas').screenshot({ path: '.verify/page' + i + '.png' });
        }
        await btn('Zoom in');
        assert.match(
          await host.locator('small').textContent(),
          /Page 2 of 2.*125%/,
        );
      }
      if (key === 'code-editor') {
        await loc('.cm-content').click();
        await p.keyboard.press('Control+a');
        await p.keyboard.insertText('const total = 450;');
        await btn('Save code');
        await p.getByText('Code saved in this chat.').waitFor();
        assert.equal(
          await loc('.cm-content').innerText(),
          'const total = 450;',
        );
      }
      await btn('New chat');
    }
    await p.setViewportSize({ width: 375, height: 700 });
    for (const prompt of [
      'Show markdown',
      'Show chart',
      'Show table',
      'Show PDF',
      'Show code editor',
    ]) {
      await loc('.entry textarea').fill(prompt);
      await loc('.send').click();
      await p.getByText(prompt, { exact: true }).last().waitFor();
    }
    await loc('.cm-content').waitFor();
    await loc('.tabulator-cell').first().waitFor();
    await loc('[data-plugin=pdf] canvas').waitFor();
    assert.equal(await loc('[data-plugin]').count(), 5);
    await p.waitForTimeout(500);
    assert.ok(
      await loc('article').evaluate(
        (box) => box.scrollHeight - box.clientHeight - box.scrollTop < 20,
      ),
    );
    assert.ok(
      await loc('article').evaluate(
        (box) => box.scrollWidth <= box.clientWidth,
      ),
    );
    await loc('.entry textarea').fill(
      '# Heading\n<script>window.bad=true</script>\n[bad](javascript:alert(1))',
    );
    await loc('.send').click();
    await loc('.user .markdown h1').waitFor();
    assert.equal(
      await loc('.user .markdown script,.user .markdown a[href]').count(),
      0,
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
