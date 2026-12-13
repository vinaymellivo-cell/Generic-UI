const report = new URL('./sample.pdf', import.meta.url).href;
export const examples = [
  {
    type: 'markdown',
    title: 'Markdown',
    match: /\bmarkdown\b/i,
    category: 'text',
    data: [
      '## Quarterly review',
      '',
      'Orders rose **50%** from January to March. The *West* region led the quarter.',
      '',
      '| Month | Orders |',
      '| --- | ---: |',
      '| January | 120 |',
      '| February | 150 |',
      '| March | 180 |',
      '',
      '> The team passed its goal of 400 orders.',
      '',
      '### Next steps',
      '- Review the regional breakdown',
      '- Compare delivery times',
      '',
      'Calculate growth with `(180 - 120) / 120`.',
      '',
      '[Markdown reference](https://commonmark.org/help/)',
    ].join('\n'),
  },
  {
    type: 'chart',
    title: 'Interactive chart',
    match: /\bcharts?\b/i,
    data: {
      title: 'Q1 orders by region',
      kind: 'bar',
      labels: ['West', 'East', 'North', 'South'],
      values: [180, 120, 90, 60],
    },
  },
  {
    type: 'table',
    title: 'Editable table',
    match: /\btables?\b/i,
    data: {
      title: 'Regional targets',
      columns: [
        { field: 'region', title: 'Region' },
        { field: 'owner', title: 'Owner', editable: true },
        { field: 'orders', title: 'Orders', type: 'number' },
        { field: 'target', title: 'Target', editable: true, type: 'number' },
      ],
      rows: [
        { region: 'West', owner: 'Mira', orders: 180, target: 170 },
        { region: 'East', owner: 'Sam', orders: 120, target: 125 },
        { region: 'North', owner: 'Asha', orders: 90, target: 100 },
        { region: 'South', owner: 'Dev', orders: 60, target: 80 },
      ],
    },
  },
  {
    type: 'pdf',
    title: 'PDF viewer',
    match: /\bpdf\b/i,
    category: 'document',
    uri: report,
  },
  {
    type: 'code-editor',
    title: 'Code editor',
    match: /\b(?:code[ -]?editor|codemirror)\b/i,
    category: 'programming_language',
    data: {
      title: 'orders.js',
      language: 'javascript',
      code: 'const orders = [120, 150, 180];\n\nfunction total(values) {\n  return values.reduce((sum, count) => sum + count, 0);\n}\n\nconsole.log(total(orders));\n',
    },
  },
];
export function exampleBlock(example, id) {
  const { type, category = 'structured_data', uri, data } = example;
  return {
    id,
    type,
    category,
    order: 0,
    ...(uri
      ? {
          metadata: { filename: 'Quarterly orders.pdf' },
          mimeType: 'application/pdf',
        }
      : {}),
    payload: uri
      ? { kind: 'external_ref', uri }
      : { kind: 'inline', data: structuredClone(data) },
  };
}

export function saveExample(block, action, values) {
  const data = block.payload.data;
  if (
    block.type === 'code-editor' &&
    action === 'save-code' &&
    typeof values?.code === 'string'
  ) {
    data.code = values.code;
    return 'Code saved in this chat.';
  }
  if (
    block.type === 'table' &&
    action === 'save-rows' &&
    Array.isArray(values?.rows) &&
    values.rows.length === data.rows.length
  ) {
    const rows = data.rows.map((row) => {
      const update = values.rows.find((r) => r.region === row.region);
      if (
        !update ||
        typeof update.owner !== 'string' ||
        !update.owner.trim() ||
        !Number.isSafeInteger(update.target) ||
        update.target < 0
      )
        throw Error(
          'Enter an owner and a nonnegative whole target for every region.',
        );
      return { ...row, owner: update.owner, target: update.target };
    });
    data.rows = rows;
    return 'Table saved in this chat.';
  }
  throw Error('Invalid example action');
}
