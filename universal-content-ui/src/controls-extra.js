import { escapeHtml as e } from './renderers/RendererRegistry.js';

const PRESET_OPTIONS = {
  'country-picker': ['United States', 'India', 'United Kingdom', 'Germany', 'Japan'],
  'language-picker': ['English', 'Hindi', 'Spanish', 'French', 'German'],
  'timezone-picker': ['UTC', 'Asia/Kolkata', 'America/New_York', 'Europe/London', 'Asia/Tokyo'],
  'font-picker': ['System UI', 'Inter', 'Roboto', 'Georgia', 'Fira Code'],
  'emoji-picker': ['😀', '🚀', '✅', '❤️', '🔥', '🎉'],
  'icon-picker': ['★ Star', '⚙ Settings', '📁 Folder', '🔍 Search', '✉ Mail'],
  'tree-select': ['Engineering / Frontend', 'Engineering / Backend', 'Design / Brand', 'Operations / HR'],
  'cascading-dropdown': ['USA → California', 'USA → New York', 'India → Karnataka', 'India → Maharashtra'],
  'autocomplete': ['React', 'Vue', 'Angular', 'Svelte', 'Vanilla JS'],
  'combobox': ['Option A', 'Option B', 'Option C'],
  'searchable-dropdown': ['Alpha', 'Beta', 'Gamma', 'Delta'],
};

const readInner = (el) => {
  if ('value' in el && el.tagName !== 'DIV' && el.tagName !== 'SPAN')
    return el.type === 'checkbox' ? el.checked : el.value;
  if (el.dataset.value !== undefined) return el.dataset.value;
  const inner = el.querySelector('input,select,textarea');
  if (!inner) return '';
  if (inner.tagName === 'SELECT' && inner.multiple)
    return [...inner.selectedOptions].map((o) => o.value).join(', ');
  return inner.type === 'checkbox' ? inner.checked : inner.value;
};

export function registerExtraControls(controls, searchableSelect) {
  const reg = (type, render, read = readInner, validate) =>
    controls.set(type, { render, read, validate });

  // 1-22: Additional native HTML <input> types
  for (const type of ['password', 'search', 'datetime-local', 'month', 'week', 'color', 'file']) {
    reg(type, (f, v) =>
      `<input type="${type}" value="${e(v ?? '')}" placeholder="${e(f.placeholder ?? '')}">`,
    );
  }
  reg('hidden', (f, v) =>
    `<div data-control class="uc-xctrl uc-xmuted"><input type="hidden" value="${e(v ?? 'hidden-val')}"><span>Hidden field (${e(v ?? 'hidden-val')})</span></div>`,
  );
  reg('range', (f, v) => {
    const val = v === '' || v == null ? (f.min ?? 50) : v;
    return `<div data-control class="uc-xctrl"><input type="range" min="${e(f.min ?? 0)}" max="${e(f.max ?? 100)}" value="${e(val)}" oninput="this.nextElementSibling.textContent=this.value"><span>${e(val)}</span></div>`;
  });
  reg('radio', (f, v) => {
    const opts = f.options ?? ['Yes', 'No'];
    const name = 'r_' + e(f.id);
    return `<div data-control class="uc-xctrl uc-xwrap">${opts
      .map(
        (o) =>
          `<span class="uc-xinline"><input type="radio" name="${name}" value="${e(o)}" ${o === v ? 'checked' : ''} onchange="this.closest('[data-control]').dataset.value=this.value">${e(o)}</span>`,
      )
      .join('')}</div>`;
  });
  for (const btnType of ['button', 'submit', 'reset']) {
    reg(btnType, (f, v) =>
      `<div data-control class="uc-xctrl" data-value="${e(v || f.label)}"><button type="${btnType}" onclick="this.closest('[data-control]').dataset.value=this.textContent">${e(f.label)}</button></div>`,
    );
  }
  reg('image', (f, v) =>
    `<div data-control class="uc-xctrl" data-value="${e(v || 'clicked')}"><button type="button" class="uc-ximgbtn" onclick="this.closest('[data-control]').dataset.value='image-clicked'">🖼️ ${e(f.label)}</button></div>`,
  );

  // 23-29: Other native HTML controls
  reg('multi-select', (f, v) => {
    const opts = f.options ?? ['Read', 'Write', 'Admin'];
    const picked = String(v ?? '').split(',').map((s) => s.trim());
    return `<select multiple size="3">${opts
      .map((o) => `<option value="${e(o)}" ${picked.includes(o) ? 'selected' : ''}>${e(o)}</option>`)
      .join('')}</select>`;
  });
  reg('datalist', (f, v) => {
    const id = 'dl_' + e(f.id);
    const opts = f.options ?? ['Chrome', 'Edge', 'Firefox', 'Safari'];
    return `<div data-control class="uc-xctrl"><input list="${id}" value="${e(v ?? '')}" placeholder="${e(f.placeholder ?? 'Type or pick…')}"><datalist id="${id}">${opts.map((o) => `<option value="${e(o)}">`).join('')}</datalist></div>`;
  });
  reg('output', (f, v) =>
    `<div data-control class="uc-xctrl uc-xmuted" data-value="${e(v || '42')}"><output>${e(v || '42 (computed output)')}</output></div>`,
  );
  reg('progress', (f, v) => {
    const val = Number(v || 65);
    return `<div data-control class="uc-xctrl" data-value="${val}"><progress max="${e(f.max ?? 100)}" value="${val}"></progress><span>${val}%</span></div>`;
  });
  reg('meter', (f, v) => {
    const val = Number(v || 0.7);
    return `<div data-control class="uc-xctrl" data-value="${val}"><meter min="0" max="1" value="${val}"></meter><span>${Math.round(val * 100)}%</span></div>`;
  });

  // 30-35: Form structure elements
  reg('form', (f, v) =>
    `<div data-control class="uc-xctrl uc-xbox"><input type="text" value="${e(v ?? '')}" placeholder="Nested <form> field"></div>`,
  );
  reg('label', (f, v) =>
    `<div data-control class="uc-xctrl uc-xbox" data-value="${e(v || f.label)}"><span class="uc-xtag">Label</span><span>${e(v || 'Associated field caption')}</span></div>`,
  );
  reg('fieldset', (f, v) =>
    `<div data-control class="uc-xctrl uc-xbox"><fieldset class="uc-xfs"><legend>${e(f.label)}</legend><input type="text" value="${e(v ?? '')}" placeholder="Inside fieldset"></fieldset></div>`,
  );
  reg('legend', (f, v) =>
    `<div data-control class="uc-xctrl uc-xbox" data-value="${e(v || f.label)}"><fieldset class="uc-xfs"><legend>${e(v || 'Group Legend')}</legend><span class="uc-xmuted">Legend header for grouped controls</span></fieldset></div>`,
  );
  reg('option', (f, v) =>
    `<select><option value="${e(v || 'Option 1')}" selected>${e(v || 'Option 1')}</option><option value="Option 2">Option 2</option></select>`,
  );
  reg('optgroup', (f, v) =>
    `<select><optgroup label="Group A"><option value="A1" ${v === 'A1' ? 'selected' : ''}>A1</option><option value="A2" ${v === 'A2' ? 'selected' : ''}>A2</option></optgroup><optgroup label="Group B"><option value="B1" ${v === 'B1' ? 'selected' : ''}>B1</option></optgroup></select>`,
  );

  // 36-90: Custom UI controls
  reg('toggle-switch', (f, v) => {
    const on = v === true || v === 'true';
    return `<div data-control class="uc-xctrl"><span class="uc-xtoggle"><input type="checkbox" ${on ? 'checked' : ''} onchange="this.nextElementSibling.textContent=this.checked?'On':'Off'"><span>${on ? 'On' : 'Off'}</span></span></div>`;
  }, (el) => el?.querySelector('input')?.checked ?? false);

  for (const t of Object.keys(PRESET_OPTIONS)) {
    reg(
      t,
      (f, v) =>
        searchableSelect(
          f.options ?? PRESET_OPTIONS[t],
          v,
          'Search ' + (f.label || t) + '…',
        ),
      (el) => el.dataset.value ?? el.querySelector('.uc-sdrop-input')?.value ?? '',
    );
  }

  for (const t of ['checkbox-group', 'multi-select-dropdown', 'chip-selector', 'transfer-list']) {
    reg(t, (f, v) => {
      const opts = f.options ?? ['Alpha', 'Beta', 'Gamma'];
      const picked = new Set(String(v ?? '').split(',').map((s) => s.trim()).filter(Boolean));
      return `<div data-control class="uc-xctrl uc-xwrap" data-value="${e([...picked].join(', '))}">${opts
        .map(
          (o) =>
            `<span class="uc-xinline"><input type="checkbox" ${picked.has(o) ? 'checked' : ''} onchange="const c=this.closest('[data-control]');c.dataset.value=[...c.querySelectorAll('input:checked')].map(x=>x.nextSibling.textContent).join(', ')">${e(o)}</span>`,
        )
        .join('')}</div>`;
    });
  }

  for (const t of ['radio-group', 'segmented-control']) {
    reg(t, (f, v) => {
      const opts = f.options ?? ['Small', 'Medium', 'Large'];
      const val = v || opts[0];
      return `<div data-control class="uc-xctrl uc-xwrap" data-value="${e(val)}">${opts
        .map(
          (o) =>
            `<button type="button" class="${o === val ? 'solid' : ''}" onclick="const c=this.closest('[data-control]');c.dataset.value=this.textContent;[...c.children].forEach(b=>b.classList.toggle('solid',b===this))">${e(o)}</button>`,
        )
        .join('')}</div>`;
    });
  }

  reg('rating', (f, v) => {
    const val = Number(v || 3);
    return `<div data-control class="uc-xctrl" data-value="${val}">${[1, 2, 3, 4, 5]
      .map(
        (n) =>
          `<button type="button" onclick="const c=this.closest('[data-control]');c.dataset.value='${n}';[...c.children].forEach((b,i)=>b.textContent=i<${n}?'★':'☆')">${n <= val ? '★' : '☆'}</button>`,
      )
      .join('')}</div>`;
  });

  reg('number-stepper', (f, v) => {
    const val = Number(v || 1);
    return `<div data-control class="uc-xctrl" data-value="${val}"><button type="button" onclick="const c=this.closest('[data-control]');const s=c.querySelector('span');s.textContent=c.dataset.value=Number(s.textContent)-1">−</button><span>${val}</span><button type="button" onclick="const c=this.closest('[data-control]');const s=c.querySelector('span');s.textContent=c.dataset.value=Number(s.textContent)+1">+</button></div>`;
  });

  reg('rich-text-editor', (f, v) =>
    `<div data-control class="uc-xctrl uc-xbox"><div contenteditable="true" class="uc-xrich" oninput="this.closest('[data-control]').dataset.value=this.textContent">${e(v || 'Rich text content…')}</div></div>`,
  );

  for (const t of ['markdown-editor', 'code-editor', 'json-editor']) {
    reg(t, (f, v) =>
      `<textarea rows="2" placeholder="${e(t)}">${e(v ?? (t === 'json-editor' ? '{"ok":true}' : ''))}</textarea>`,
    );
  }

  for (const [t, inputType] of [
    ['date-range-picker', 'date'],
    ['time-range-picker', 'time'],
    ['datetime-range-picker', 'datetime-local'],
  ]) {
    reg(t, (f, v) => {
      const [a = '', b = ''] = String(v ?? '').split(' to ');
      return `<div data-control class="uc-xctrl" data-value="${e(v ?? '')}"><input type="${inputType}" value="${e(a)}" onchange="const c=this.closest('[data-control]');const ins=c.querySelectorAll('input');c.dataset.value=ins[0].value+' to '+ins[1].value"><span>→</span><input type="${inputType}" value="${e(b)}" onchange="const c=this.closest('[data-control]');const ins=c.querySelectorAll('input');c.dataset.value=ins[0].value+' to '+ins[1].value"></div>`;
    });
  }

  reg('calendar', (f, v) => `<input type="date" value="${e(v ?? '')}">`);

  reg('dual-range-slider', (f, v) => {
    const [a = 20, b = 80] = String(v ?? '20-80').split('-');
    return `<div data-control class="uc-xctrl" data-value="${e(a + '-' + b)}"><input type="range" value="${e(a)}" oninput="const c=this.closest('[data-control]');const ins=c.querySelectorAll('input');c.dataset.value=ins[0].value+'-'+ins[1].value"><input type="range" value="${e(b)}" oninput="const c=this.closest('[data-control]');const ins=c.querySelectorAll('input');c.dataset.value=ins[0].value+'-'+ins[1].value"></div>`;
  });

  for (const [t, prefix, ph] of [
    ['currency-input', '$', '0.00'],
    ['percentage-input', '%', '0-100'],
    ['masked-input', '#', 'XXXX-XXXX'],
    ['phone-number-input', '☎', '+1 (555) 000-0000'],
    ['otp-input', 'OTP', '6-digit code'],
    ['pin-input', 'PIN', '4-digit PIN'],
    ['tag-input', 'Tags', 'tag1, tag2'],
    ['duration-picker', '⏱', '01h 30m'],
    ['cron-builder', '⏰', '0 9 * * 1-5'],
    ['location-picker', '📍', '37.7749, -122.4194'],
    ['address-picker', '🏠', '123 Main St, City'],
    ['captcha', '🛡', 'Type "HUMAN"'],
    ['key-value-editor', '{}', 'key=value'],
    ['repeater', '↻', 'Item 1, Item 2'],
    ['nested-form', '▤', 'Nested values'],
    ['form-array', '[]', 'Entry 1'],
    ['data-grid', '▦', 'Row data'],
    ['editable-table', '⊞', 'Cell data'],
  ]) {
    reg(t, (f, v) =>
      `<div data-control class="uc-xctrl"><span class="uc-xtag">${prefix}</span><input type="text" value="${e(v ?? '')}" placeholder="${e(f.placeholder ?? ph)}"></div>`,
    );
  }

  for (const t of ['drag-drop-upload', 'image-picker', 'image-cropper']) {
    reg(t, (f, v) =>
      `<div data-control class="uc-xctrl uc-xbox" data-value="${e(v ?? '')}"><input type="file" ${t !== 'drag-drop-upload' ? 'accept="image/*"' : ''} onchange="this.closest('[data-control]').dataset.value=this.files[0]?.name||''"></div>`,
    );
  }

  for (const [t, label] of [
    ['signature-pad', 'Sign here (click/drag)'],
    ['drawing-canvas', 'Draw here (click/drag)'],
  ]) {
    reg(t, (f, v) =>
      `<div data-control class="uc-xctrl uc-xbox" data-value="${e(v ?? '')}"><canvas width="200" height="56" title="${label}" onpointermove="if(event.buttons===1){const x=this.getContext('2d');x.fillRect(event.offsetX,event.offsetY,2,2);this.closest('[data-control]').dataset.value='signed'}"></canvas></div>`,
    );
  }

  for (const [t, lbl] of [
    ['audio-recorder', '🎙 Record Audio'],
    ['video-recorder', '🎥 Record Video'],
  ]) {
    reg(t, (f, v) =>
      `<div data-control class="uc-xctrl" data-value="${e(v ?? '')}"><button type="button" onclick="const c=this.closest('[data-control]');c.dataset.value='recorded';this.textContent='● Recorded'">${lbl}</button></div>`,
    );
  }

  reg('color-gradient-picker', (f, v) => {
    const [a = '#17675d', b = '#4ea8de'] = String(v || '#17675d,#4ea8de').split(',');
    return `<div data-control class="uc-xctrl" data-value="${e(a + ',' + b)}"><input type="color" value="${e(a)}" oninput="const c=this.closest('[data-control]');const ins=c.querySelectorAll('input');c.dataset.value=ins[0].value+','+ins[1].value;c.querySelector('.uc-xgrad').style.background='linear-gradient(90deg,'+ins[0].value+','+ins[1].value+')'"><input type="color" value="${e(b)}" oninput="const c=this.closest('[data-control]');const ins=c.querySelectorAll('input');c.dataset.value=ins[0].value+','+ins[1].value;c.querySelector('.uc-xgrad').style.background='linear-gradient(90deg,'+ins[0].value+','+ins[1].value+')'"><span class="uc-xgrad" style="background:linear-gradient(90deg,${e(a)},${e(b)})"></span></div>`;
  });
}
