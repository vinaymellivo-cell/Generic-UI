import { escapeHtml as e } from './renderers/RendererRegistry.js';
import { registerExtraControls } from './controls-extra.js';

export const controls = new Map();
for (const type of [
  'text',
  'email',
  'url',
  'tel',
  'date',
  'time',
  'number',
  'checkbox',
]) {
  controls.set(
    type,
    (f, v) =>
      '<input type="' +
      type +
      '" ' +
      (type === 'checkbox'
        ? v === true
          ? 'checked'
          : ''
        : 'value="' + e(v) + '"') +
      (type === 'number' ? ' step="any"' : '') +
      ' placeholder="' +
      e(f.placeholder) +
      '">',
  );
}
controls.set(
  'textarea',
  (f, v) =>
    '<textarea rows="2" placeholder="' +
    e(f.placeholder) +
    '">' +
    e(v) +
    '</textarea>',
);
export function searchableSelect(opts, value, placeholder = 'Search or select…') {
  const list = opts.map((o) => String(o));
  return (
    '<div data-control class="uc-sdrop" data-value="' +
    e(value ?? '') +
    '" data-options="' +
    e(JSON.stringify(list)) +
    '"><input type="text" class="uc-sdrop-input" value="' +
    e(value ?? '') +
    '" placeholder="' +
    e(placeholder) +
    '" autocomplete="off" aria-label="' +
    e(placeholder) +
    '"><span class="uc-sdrop-arrow" aria-hidden="true">▾</span><div class="uc-sdrop-menu" hidden>' +
    list
      .map(
        (o) =>
          '<button type="button" data-opt="' +
          e(o) +
          '" class="' +
          (o === value ? 'selected' : '') +
          '">' +
          e(o) +
          '</button>',
      )
      .join('') +
    '</div></div>'
  );
}
controls.set('select', {
  render: (f, v) =>
    searchableSelect(f.options ?? [], v, 'Search ' + (f.label || 'options') + '…'),
  read: (el) => el.dataset.value ?? el.querySelector('.uc-sdrop-input')?.value ?? '',
});
registerExtraControls(controls, searchableSelect);

export function validate(f, v) {
  const req = Boolean(f.isrequired ?? f.isRequired ?? f.required);
  if (v === false && f.type !== 'checkbox' && f.type !== 'toggle-switch')
    return 'Invalid value';
  if (v == null || String(v).trim() === '' || v === false)
    return req ? 'Required' : '';
  if (f.type === 'checkbox' || f.type === 'toggle-switch')
    return v === true ? '' : req ? 'Check this box' : '';
  if (f.type === 'number') {
    if (!['string', 'number'].includes(typeof v) || !Number.isFinite(Number(v)))
      return 'Enter a number';
    if (Number(v) < f.min) return 'Minimum ' + f.min;
    if (Number(v) > f.max) return 'Maximum ' + f.max;
  } else if (typeof v !== 'string' && typeof v !== 'number') return 'Enter text';
  if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))
    return 'Enter a valid email';
  if (f.type === 'url' && !/^https?:\/\/[^\s]+$/i.test(v))
    return 'Enter an HTTP or HTTPS URL';
  if (
    f.type === 'date' &&
    (!/^\d{4}-\d\d-\d\d$/.test(v) ||
      !Number.isFinite(Date.parse(v)) ||
      new Date(v).toISOString().slice(0, 10) !== v)
  )
    return 'Use a valid date (YYYY-MM-DD)';
  if (f.type === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v))
    return 'Use HH:MM';
  if (f.type === 'select' && !f.options.includes(v))
    return 'Choose ' + f.options.join(', ');
  return '';
}
export class ControlRegistry extends Map {
  constructor() {
    super(controls);
  }
  register(type, definition) {
    const prev = this.get(type);
    const prevSpec = typeof prev === 'function' ? { render: prev } : prev;
    const raw =
      typeof definition === 'function' ? { render: definition } : definition;
    const spec = prevSpec && !raw?.render ? { ...prevSpec, ...raw } : raw;
    if (!type || typeof spec?.render !== 'function')
      throw TypeError('Expected a control renderer');
    this.set(type, spec);
    return this;
  }
  render(f, value) {
    const c = this.get(f.type);
    return typeof c === 'function' ? c(f, value) : c.render(f, value);
  }
  mount(f, el, value, ctx) {
    return this.get(f.type)?.mount?.(el, f, value, ctx);
  }
  read(f, el) {
    const spec = this.get(f.type);
    return spec.read
      ? spec.read(el, f)
      : el.type === 'checkbox'
        ? el.checked
        : el.value;
  }
  validate(f, v) {
    const custom = this.get(f.type)?.validate;
    if (custom && v !== null && v !== undefined && v !== '')
      return custom(v, f) ?? '';
    return validate(f, v);
  }
}
export class Draft {
  constructor(block, interaction, registry = new ControlRegistry()) {
    this.controls = registry;
    this.block = block;
    this.fields = block.payload.data.fields;
    this.values = Object.fromEntries(
      this.fields.map((f) => [
        f.id,
        f.value ?? (f.type === 'checkbox' ? false : ''),
      ]),
    );
    if (
      !this.fields.length ||
      new Set(this.fields.map((f) => f.id)).size !== this.fields.length ||
      this.fields.some(
        (f) =>
          !registry.has(f.type) ||
          !f.id ||
          !f.label ||
          (f.type === 'select' && !Array.isArray(f.options)),
      )
    )
      throw Error('Invalid form');
    this.status = 'draft';
    this.free = interaction?.allowFreeText !== false;
    this.target =
      this.fields.find((f) => f.id === interaction?.targetFieldId) ??
      this.next();
  }
  next() {
    return this.fields.find((f) =>
      this.controls.validate(f, this.values[f.id]),
    );
  }
  result() {
    return Object.fromEntries(
      this.fields.map((f) => {
        const v = this.values[f.id];
        return [
          f.id,
          f.type === 'number' ? (String(v).trim() ? Number(v) : null) : v,
        ];
      }),
    );
  }
  // Match actual labels or keys, so the same grammar works for every template.
  apply(text) {
    const aliases = new Map(
      this.fields.flatMap((f) =>
        [f.id, f.label].map((k) => [k.toLowerCase(), f]),
      ),
    );
    const names = [...aliases.keys()]
      .sort((a, b) => b.length - a.length)
      .map((s) => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&'));
    const re = new RegExp(
      '(?:^|[,;\\n]\\s*|\\band\\s+)(?:(?:change|set|update)\\s+)?(?:the\\s+)?(' +
        names.join('|') +
        ')(?:\\s*(?:=|:)\\s*|\\s+(?:to\\s+)?)',
      'gi',
    );
    const matches = [...text.matchAll(re)];
    if (!matches.length) return false;
    const updates = matches.map((m, i) => {
      const f = aliases.get(m[1].toLowerCase());
      let v = text.slice(m.index + m[0].length, matches[i + 1]?.index).trim();
      if (f.type === 'select')
        v = f.options.find((o) => o.toLowerCase() === v.toLowerCase()) ?? v;
      if (f.type === 'checkbox')
        v = /^(yes|true|on)$/i.test(v)
          ? true
          : /^(no|false|off)$/i.test(v)
            ? false
            : v;
      const error = this.controls.validate(f, v);
      if (error) throw Error(f.label + ' — ' + error);
      return [f.id, v];
    });
    Object.assign(this.values, Object.fromEntries(updates));
    this.target = this.next();
    return true;
  }
}
export function renderForm(d) {
  const locked = d.status !== 'draft';
  const formRequired = Boolean(
    d.block.payload?.data?.isrequired ?? d.block.payload?.data?.isRequired,
  );
  return (
    '<section class="uc-card"><h3>' +
    e(d.block.payload.data.title) +
    '</h3><fieldset ' +
    (locked ? 'disabled' : '') +
    '>' +
    d.fields
      .map(
        (f, i) =>
          '<label data-index="' +
          i +
          '">' +
          e(f.label) +
          (f.isrequired ?? f.isRequired ?? f.required ? ' *' : '') +
          d.controls.render(f, d.values[f.id]) +
          '<small></small></label>',
      )
      .join('') +
    '</fieldset><footer>' +
    (locked
      ? e(d.status)
      : d.block.actions
          .filter((a) => !(formRequired && a.type === 'cancel'))
          .map(
            (a, i) =>
              '<button data-action="' +
              d.block.actions.indexOf(a) +
              '" class="' +
              (a.type === 'submit' ? 'solid' : '') +
              '">' +
              e(a.label) +
              '</button>',
          )
          .join('')) +
    '</footer></section>'
  );
}
