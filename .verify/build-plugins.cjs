const { buildSync } = require('esbuild');
const fs = require('node:fs'),
  path = require('node:path');
const vendor = path.resolve(
  __dirname,
  '../universal-content-ui/plugins/vendor',
);
fs.mkdirSync(vendor, { recursive: true });
const entries = {
  markdown:
    "export {marked} from 'marked';export {default as purify} from 'dompurify'",
  chart:
    "import {use} from 'echarts/core';import {BarChart,LineChart,PieChart,ScatterChart,RadarChart,FunnelChart,GaugeChart} from 'echarts/charts';import {GridComponent,TooltipComponent,LegendComponent,RadarComponent} from 'echarts/components';import {CanvasRenderer} from 'echarts/renderers';use([BarChart,LineChart,PieChart,ScatterChart,RadarChart,FunnelChart,GaugeChart,GridComponent,TooltipComponent,LegendComponent,RadarComponent,CanvasRenderer]);export {init} from 'echarts/core'",
  table: "export {TabulatorFull as Tabulator} from 'tabulator-tables'",
  editor:
    "export {EditorView,basicSetup} from 'codemirror';export {javascript} from '@codemirror/lang-javascript';export {python} from '@codemirror/lang-python';export {json} from '@codemirror/lang-json';export {sql} from '@codemirror/lang-sql'",
};
const packages = new Set(['pdfjs-dist']);
for (const [name, contents] of Object.entries(entries)) {
  const result = buildSync({
    absWorkingDir: __dirname,
    stdin: { contents, resolveDir: __dirname },
    bundle: true,
    minify: true,
    format: 'esm',
    legalComments: 'inline',
    metafile: true,
    outfile: path.join(vendor, name + '.js'),
  });
  for (const input of Object.keys(result.metafile.inputs)) {
    const pkg = input.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1];
    if (pkg) packages.add(pkg);
  }
}
const modules = path.join(__dirname, 'node_modules');
for (const file of ['pdf', 'pdf.worker'])
  fs.copyFileSync(
    path.join(modules, 'pdfjs-dist/build/' + file + '.min.mjs'),
    path.join(vendor, file + '.js'),
  );
fs.copyFileSync(
  path.join(modules, 'tabulator-tables/dist/css/tabulator.min.css'),
  path.join(vendor, 'table.css'),
);
const notices = [];
for (const name of packages) {
  const dir = path.join(modules, name);
  for (const file of fs
    .readdirSync(dir)
    .filter((n) => /^(license|notice|copyright)(\.|$)/i.test(n)))
    notices.push(
      name +
        ' ' +
        require(path.join(dir, 'package.json')).version +
        '\n' +
        fs.readFileSync(path.join(dir, file), 'utf8'),
    );
}
fs.writeFileSync(path.join(vendor, 'LICENSES.txt'), notices.join('\n\n'));
