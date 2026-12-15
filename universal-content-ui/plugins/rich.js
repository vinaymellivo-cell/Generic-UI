// Each renderer owns its DOM and disposes pending work on conversation changes.
const css = `
:host{display:block;min-width:0;color:#20252b;font:15px/1.5 system-ui}
section{border:1px solid #dedfe2;border-radius:16px;overflow:hidden;background:white}
header{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:12px 14px;border-bottom:1px solid #eee}
strong{margin-right:auto;overflow-wrap:anywhere}
button,input,select,a.download{border:1px solid #d9dcdf;border-radius:8px;padding:6px 10px;color:inherit;background:white;font:inherit;font-size:13px;max-width:100%;box-sizing:border-box;text-decoration:none}
button,a.download,select{cursor:pointer}button:hover,a.download:hover{background:#f1f3f5}button:disabled{opacity:.45;cursor:default}
button.save{background:#20252b;color:white}
main{overflow:auto}small{display:block;color:#59636c;padding:8px 14px}
.markdown{padding:0 16px;overflow-wrap:anywhere}.markdown pre,.markdown code{background:#f5f6f7;border-radius:5px;padding:2px 4px}.markdown pre{padding:12px;overflow:auto}
.markdown blockquote{border-left:3px solid #168477;padding-left:12px;margin-left:0;color:#4b5563}
.markdown table{border-collapse:collapse}.markdown td,.markdown th{border:1px solid #ddd;padding:6px 12px}
.cm-editor{font-size:14px;max-height:360px}.cm-scroller{overflow:auto}.cm-content{min-height:160px}
:host(.expanded) .cm-editor{max-height:75vh}
.tabulator{border:0;background:white;font-size:14px}.tabulator .tabulator-header,.tabulator .tabulator-header .tabulator-col{background:#f5f6f7}
.tabulator-row.tabulator-row-even{background:#fafbfc}
:host-context(.uc-shell[data-theme='dark']){color:#eee}
:host-context(.uc-shell[data-theme='dark']) section{background:#171819;border-color:#494949;color:#eee}
:host-context(.uc-shell[data-theme='dark']) header{border-bottom-color:#353639}
:host-context(.uc-shell[data-theme='dark']) small{color:#bbb}
:host-context(.uc-shell[data-theme='dark']) button,:host-context(.uc-shell[data-theme='dark']) input,:host-context(.uc-shell[data-theme='dark']) select,:host-context(.uc-shell[data-theme='dark']) a.download{background:#2b2c2f;border-color:#494949;color:#eee}
:host-context(.uc-shell[data-theme='dark']) button:hover,:host-context(.uc-shell[data-theme='dark']) a.download:hover{background:#353639}
:host-context(.uc-shell[data-theme='dark']) button.save{background:#eaeaea;color:#161616}
:host-context(.uc-shell[data-theme='dark']) .markdown pre,:host-context(.uc-shell[data-theme='dark']) .markdown code{background:#2b2c2f;color:#eee}
:host-context(.uc-shell[data-theme='dark']) .cm-editor,:host-context(.uc-shell[data-theme='dark']) .cm-gutters{background:#1e1f22;color:#e6edf3;border-color:#353639}
:host-context(.uc-shell[data-theme='dark']) .cm-content{caret-color:#fff}
:host-context(.uc-shell[data-theme='dark']) .cm-cursor{border-left-color:#fff}
:host-context(.uc-shell[data-theme='dark']) .cm-activeLine,:host-context(.uc-shell[data-theme='dark']) .cm-activeLineGutter{background:#2b2d31}
:host-context(.uc-shell[data-theme='dark']) .cm-selectionBackground{background:#264f78 !important}
:host-context(.uc-shell[data-theme='dark']) .cm-line span{filter:brightness(1.75) saturate(1.25)}
:host-context(.uc-shell[data-theme='dark']) .tabulator,:host-context(.uc-shell[data-theme='dark']) .tabulator-header,:host-context(.uc-shell[data-theme='dark']) .tabulator-col,:host-context(.uc-shell[data-theme='dark']) .tabulator-row{background:#171819;color:#eee;border-color:#494949}
`;
function plugin(type, load, mount) {
  return (options = {}) => ({
    id: type,
    install({ renderers, detectors }) {
      if (type === 'markdown')
        detectors?.register({
          id: 'markdown',
          priority: 65,
          detect(input) {
            if (
              typeof input === 'string' &&
              /^(?:#{1,6} |[>][- ]|[-*] \[.\] )/m.test(input)
            )
              return {
                type: 'markdown',
                category: 'text',
                mimeType: 'text/markdown',
                confidence: 0.89,
              };
            return null;
          },
        });
      renderers.register(type, (block, context = {}) => {
        const host = document.createElement('div');
        host.dataset.plugin = type;
        const root = host.attachShadow({ mode: 'open' });
        root.innerHTML =
          '<style>' +
          css +
          '</style><section><header><strong></strong></header><main></main><small role="status">Loading…</small></section>';
        const bar = root.querySelector('header'),
          body = root.querySelector('main'),
          status = root.querySelector('small');
        const data = block.payload?.data;
        bar.querySelector('strong').textContent =
          data?.title || block.metadata?.filename || type;
        const abort = new AbortController();
        context.onDispose?.(() => abort.abort());
        const dispose = (fn) =>
          abort.signal.addEventListener('abort', fn, { once: true });
        function button(label, fn) {
          const node = document.createElement('button');
          node.textContent = label;
          node.onclick = fn;
          bar.append(node);
          return node;
        }
        const error = (err) => {
          if (!abort.signal.aborted) {
            status.hidden = false;
            status.textContent =
              'Could not display ' + type + '. ' + err.message;
          }
        };
        const loader = options?.render
          ? () => Promise.resolve(options.engine ?? null)
          : options?.engine
            ? () => Promise.resolve(options.engine)
            : load;
        loader()
          .then(async (lib) => {
            if (abort.signal.aborted) return;
            status.textContent = '';
            const handler = options?.render
              ? ({ body: b, data: d, ...rest }) => options.render(b, d, rest)
              : mount;
            await handler({
              lib,
              root,
              bar,
              body,
              status,
              data,
              block,
              context,
              button,
              dispose,
              signal: abort.signal,
              error,
            });
            if (!status.textContent) status.hidden = true;
          })
          .catch(error);
        return host;
      });
    },
  });
}

export const markdownPlugin = plugin(
  'markdown',
  () => import('./vendor/markdown.js'),
  ({ lib, body, bar, data }) => {
    bar.remove();
    body.className = 'markdown';
    const html = lib.marked.parse(String(data), { gfm: true });
    body.innerHTML = lib.purify.sanitize(html, {
      ALLOWED_TAGS:
        'p br h1 h2 h3 h4 h5 h6 em strong del a pre code blockquote ul ol li hr table thead tbody tr th td'.split(
          ' ',
        ),
      ALLOWED_ATTR: ['href', 'title'],
      ALLOW_DATA_ATTR: false,
    });
    for (const link of body.querySelectorAll('a')) {
      if (!['https:', 'http:', 'mailto:'].includes(link.protocol))
        link.removeAttribute('href');
      link.rel = 'noopener noreferrer';
      link.target = '_blank';
    }
  },
);

export const chartPlugin = plugin(
  'chart',
  () => import('./vendor/chart.js'),
  ({ lib, body, data, button, dispose, status }) => {
    const hasOption = data && typeof data.option === 'object' && data.option;
    const hasSeries = Array.isArray(data?.series) && data.series.length > 0;
    const labels = Array.isArray(data?.labels) ? data.labels.map(String) : [];
    const values = Array.isArray(data?.values) ? data.values.map(Number) : [];
    if (
      !hasOption &&
      !hasSeries &&
      (!values.length ||
        values.length !== labels.length ||
        !values.every(Number.isFinite))
    )
      throw Error('Expected matching labels and numeric values.');
    body.style.height = '300px';
    const chart = lib.init(body);
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(body);
    dispose(() => {
      observer.disconnect();
      chart.dispose();
    });
    if (hasOption) {
      chart.setOption(data.option, true);
      chart.on('click', (p) => {
        status.textContent =
          (p.seriesName ? p.seriesName + ' · ' : '') + p.name + ' · ' + p.value;
      });
      status.textContent = 'Select a data point to see its value.';
      return;
    }
    const kinds = hasSeries
      ? ['bar', 'line', 'area', 'scatter']
      : ['bar', 'line', 'area', 'pie', 'doughnut', 'scatter', 'radar', 'funnel', 'gauge'];
    const buttons = kinds.map((kind) =>
      button(kind[0].toUpperCase() + kind.slice(1), () => draw(kind)),
    );
    function draw(kind) {
      buttons.forEach((b, i) => {
        b.disabled = kinds[i] === kind;
      });
      const pie = kind === 'pie' || kind === 'doughnut';
      const noAxis = pie || kind === 'radar' || kind === 'funnel' || kind === 'gauge';
      const area = kind === 'area';
      const baseType = area ? 'line' : kind === 'doughnut' ? 'pie' : kind;
      let optionExtra = {};
      let series;
      if (kind === 'radar') {
        const max = Math.max(...values, 1) * 1.2;
        optionExtra = { radar: { indicator: labels.map((name) => ({ name, max: Math.ceil(max) })) } };
        series = [{ type: 'radar', data: [{ value: values, name: data.title || 'Values' }] }];
      } else if (kind === 'gauge') {
        series = [{ type: 'gauge', progress: { show: true }, data: [{ value: values[0] ?? 0, name: labels[0] ?? '' }] }];
      } else if (hasSeries) {
        series = data.series.map((s) => ({
          name: String(s.name ?? ''),
          type: baseType,
          ...(area ? { areaStyle: { opacity: 0.25 }, smooth: true } : {}),
          ...(s.stack ? { stack: s.stack } : {}),
          barMaxWidth: 48,
          symbolSize: 12,
          data: (s.values ?? s.data ?? []).map(Number),
        }));
      } else {
        series = [
          {
            type: baseType,
            radius: kind === 'doughnut' ? ['42%', '70%'] : '66%',
            ...(area ? { areaStyle: { opacity: 0.25 }, smooth: true } : {}),
            barMaxWidth: 62,
            symbolSize: 14,
            data:
              pie || kind === 'funnel'
                ? values.map((value, i) => ({ name: labels[i], value }))
                : values,
          },
        ];
      }
      chart.setOption(
        {
          color: ['#087f75', '#6389cb', '#eca447', '#9162ba', '#c15964'],
          tooltip: { trigger: noAxis ? 'item' : 'axis', renderMode: 'richText' },
          grid: { left: 55, right: 25, bottom: 40, top: 36 },
          ...(pie || kind === 'funnel' || hasSeries ? { legend: { bottom: 4 } } : {}),
          ...(noAxis
            ? {}
            : {
                xAxis: { type: 'category', data: labels },
                yAxis: { type: 'value' },
              }),
          ...optionExtra,
          series,
        },
        true,
      );
    }
    chart.on('click', (p) => {
      status.textContent =
        (p.seriesName ? p.seriesName + ' · ' : '') + p.name + ' · ' + p.value;
    });
    status.textContent = 'Select a data point to see its value.';
    draw(kinds.includes(data.kind) ? data.kind : 'bar');
  },
);

export const tablePlugin = plugin(
  'table',
  () => import('./vendor/table.js'),
  async ({
    lib,
    root,
    body,
    bar,
    data,
    button,
    context,
    status,
    dispose,
    signal,
  }) => {
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = new URL('./vendor/table.css', import.meta.url).href;
    await new Promise((resolve, reject) => {
      sheet.onload = resolve;
      sheet.onerror = () => reject(Error('Table styles unavailable'));
      root.prepend(sheet);
    });
    if (signal.aborted) return;
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = 'Filter rows';
    search.setAttribute('aria-label', 'Filter rows');
    bar.append(search);
    const columns = data.columns.map((c) => {
      if (!/^[a-zA-Z][\w]*$/.test(c.field) || c.field in Object.prototype)
        throw Error('Invalid column key');
      const numeric = c.type === 'number';
      return {
        title: String(c.title),
        field: c.field,
        titleFormatter: 'plaintext',
        formatter: 'plaintext',
        sorter: numeric ? 'number' : 'string',
        editor: c.editable ? (numeric ? 'number' : 'input') : false,
        minWidth: 115,
      };
    });
    const rows = structuredClone(context.state?.rows ?? data.rows);
    const table = new lib.Tabulator(body, {
      data: rows,
      columns,
      layout: 'fitColumns',
      maxHeight: 340,
      editTriggerEvent: 'dblclick',
    });
    dispose(() => table.destroy());
    table.on('tableBuilt', () => {
      search.oninput = () =>
        table.setFilter((row) =>
          columns.some((c) =>
            String(row[c.field])
              .toLowerCase()
              .includes(search.value.toLowerCase()),
          ),
        );
    });
    if (columns.some((c) => c.editor)) {
      status.textContent = 'Double-click an editable cell to change it.';
      table.on('cellEdited', () => {
        if (context.state) context.state.rows = rows;
        status.textContent = 'Unsaved changes';
      });
      if (context.action)
        button('Save rows', () =>
          context.action('save-rows', { rows: structuredClone(rows) }),
        ).className = 'save';
    }
  },
);

export const editorPlugin = plugin(
  'code-editor',
  () => import('./vendor/editor.js'),
  ({ lib, block, body, data, button, context, status, dispose, root }) => {
    const language = String(data.language || 'text');
    const grammar = new Map([
      ['javascript', lib.javascript],
      ['js', lib.javascript],
      ['python', lib.python],
      ['json', lib.json],
      ['sql', lib.sql],
    ]).get(language);
    status.textContent = language + ' · Edit only. Code is never executed.';
    const editor = new lib.EditorView({
      parent: body,
      root,
      doc: context.state?.code ?? String(data.code),
      extensions: [
        lib.basicSetup,
        ...(grammar ? [grammar()] : []),
        lib.EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            if (context.state) context.state.code = update.state.doc.toString();
            status.textContent = 'Unsaved changes';
          }
        }),
      ],
    });
    dispose(() => editor.destroy());
    const extMap = { javascript: '.js', python: '.py', json: '.json', sql: '.sql' };
    let full = false;
    const expandBtn = button('Open in pane', () => {
      if (context.openArtifact) {
        const code = editor.state.doc.toString();
        const rawName = String(data.title || 'code');
        const ext = extMap[String(data.language || '').toLowerCase()] || '.txt';
        const filename = rawName.includes('.') ? rawName : rawName + ext;
        context.openArtifact({
          id: block.id,
          type: 'code-editor',
          mimeType: 'text/plain',
          metadata: { filename, sizeBytes: code.length },
          payload: { kind: 'inline', data: code },
        });
        return;
      }
      full = !full;
      body.getRootNode().host.classList.toggle('expanded', full);
      expandBtn.textContent = full ? 'Collapse' : 'Open in pane';
    });
    button('Copy', async () => {
      try {
        await navigator.clipboard.writeText(editor.state.doc.toString());
        status.textContent = 'Copied';
      } catch {
        status.textContent =
          'Clipboard unavailable. Select and copy the code manually.';
      }
    });
    if (context.action)
      button('Save code', () =>
        context.action('save-code', { code: editor.state.doc.toString() }),
      ).className = 'save';
  },
);

export const pdfPlugin = plugin(
  'pdf',
  () => import('./vendor/pdf.js'),
  async ({ lib, block, body, bar, button, status, signal, dispose, error }) => {
    const url = new URL(
      block.payload.uri || block.payload.data,
      document.baseURI,
    );
    if (!['http:', 'https:', 'blob:'].includes(url.protocol))
      throw Error('Unsupported PDF URL');
    lib.GlobalWorkerOptions.workerSrc = new URL(
      './vendor/pdf.worker.js',
      import.meta.url,
    ).href;
    const task = lib.getDocument({ url: url.href, isEvalSupported: false });
    let page = 1,
      zoom = 1,
      render,
      revision = 0;
    dispose(() => {
      render?.cancel();
      task.destroy().catch(() => {});
    });
    const pdf = await task.promise;
    if (signal.aborted) return;
    const canvas = document.createElement('canvas');
    canvas.style.display = 'block';
    canvas.style.margin = 'auto';
    body.style.maxHeight = '55vh';
    body.style.background = '#eee';
    body.append(canvas);
    const prev = button('Previous', () => {
      page--;
      draw();
    });
    const next = button('Next', () => {
      page++;
      draw();
    });
    const minus = button('−', () => {
      zoom -= 0.25;
      draw();
    });
    const plus = button('+', () => {
      zoom += 0.25;
      draw();
    });
    minus.setAttribute('aria-label', 'Zoom out');
    plus.setAttribute('aria-label', 'Zoom in');
    const link = document.createElement('a');
    link.href = url.href;
    link.target = '_blank';
    link.rel = 'noopener';
    link.className = 'download';
    link.textContent = 'Open PDF';
    bar.append(link);
    async function draw() {
      const id = ++revision;
      render?.cancel();
      prev.disabled = page === 1;
      next.disabled = page === pdf.numPages;
      minus.disabled = zoom <= 0.5;
      plus.disabled = zoom >= 3;
      status.textContent =
        'Page ' +
        page +
        ' of ' +
        pdf.numPages +
        ' · ' +
        Math.round(zoom * 100) +
        '%';
      try {
        const p = await pdf.getPage(page);
        if (signal.aborted || revision !== id) return;
        const width = Math.min(3000, Math.max(1, body.clientWidth) * zoom);
        const viewport = p.getViewport({
          scale: width / p.getViewport({ scale: 1 }).width,
        });
        const ratio = Math.min(
          devicePixelRatio,
          2,
          Math.sqrt(10000000 / (width * viewport.height)),
        );
        canvas.width = width * ratio;
        canvas.height = viewport.height * ratio;
        canvas.style.width = width + 'px';
        canvas.style.height = viewport.height + 'px';
        render = p.render({
          canvasContext: canvas.getContext('2d'),
          viewport,
          transform: [ratio, 0, 0, ratio, 0, 0],
        });
        await render.promise;
      } catch (err) {
        if (id === revision) error(err);
      }
    }
    let last = body.clientWidth;
    const observer = new ResizeObserver(() => {
      if (body.clientWidth !== last) {
        last = body.clientWidth;
        draw();
      }
    });
    observer.observe(body);
    dispose(() => observer.disconnect());
    await draw();
  },
);
export function richPlugins() {
  return [
    markdownPlugin(),
    chartPlugin(),
    tablePlugin(),
    pdfPlugin(),
    editorPlugin(),
  ];
}
