const fs = require('node:fs'),
  path = require('node:path'),
  { buildSync } = require('esbuild');
process.chdir(path.join(__dirname, '..'));
const ui = 'universal-content-ui',
  core = 'universal-content-core';
for (const [pkg, name, entry] of [
  [ui, 'universal-chat', 'browser'],
  [core, 'universal-core', 'index'],
]) {
  const dist = pkg + '/dist';
  fs.mkdirSync(dist, { recursive: true });
  for (const minify of [false, true]) {
    buildSync({
      entryPoints: [pkg + '/src/' + entry + '.js'],
      bundle: true,
      format: 'esm',
      minify,
      external: ['./vendor/*'],
      outfile: dist + '/' + name + (minify ? '.min' : '') + '.js',
      legalComments: 'inline',
    });
  }
  if (pkg === ui) {
    for (const [source, dest] of [
      ['plugins/vendor', 'vendor'],
      ['plugins/highlight/LICENSE', 'HIGHLIGHT-LICENSE.txt'],
      ['src/styles/theme.css', 'styles/theme.css'],
      ['src/adapters/sample.pdf', 'sample.pdf'],
    ])
      fs.cpSync(pkg + '/' + source, dist + '/' + dest, { recursive: true });
  }
}
