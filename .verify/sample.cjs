const { chromium } = require('playwright-core');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const p = await browser.newPage();
    await p.setContent(
      `<style>@page{size:640px 440px;margin:0}*{box-sizing:border-box}body{margin:0;font:17px Arial;color:#163641}section{padding:40px;break-after:page;height:440px}h1{margin:25px 0 10px;font-size:36px}b{color:#097d76}p{margin:12px 0 24px}div{display:flex;align-items:center;margin-top:12px;gap:18px}span{width:80px}i{background:#148478;height:17px;border-radius:3px}</style>` +
        [
          [
            'Quarterly orders',
            'Orders grew 50% from January to March.',
            ['January', 'February', 'March'],
            [120, 150, 180],
          ],
          [
            'Regional orders',
            'West accounted for 40% of all 450 orders.',
            ['West', 'East', 'North', 'South'],
            [180, 120, 90, 60],
          ],
        ]
          .map(
            ([title, summary, names, data], i) =>
              `<section><b>STUDIO / Q1 &nbsp; &nbsp; &nbsp; SAMPLE REPORT &nbsp; &nbsp; &nbsp; 0${i + 1} / 02</b><h1>${title}</h1><p>${summary}</p>${names.map((n, j) => '<div><span>' + n + '</span><i style="width:' + data[j] * 2 + 'px"></i>' + data[j] + '</div>').join('')}</section>`,
          )
          .join(''),
    );
    await p.pdf({
      path: 'universal-content-ui/src/adapters/sample.pdf',
      preferCSSPageSize: true,
      printBackground: true,
    });
  } finally {
    await browser.close();
  }
})();
