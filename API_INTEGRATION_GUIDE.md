# Chat UI API Reference

**Version:** `1.1.0`  
**Protocol:** HTTPS / JSON  
**Content-Type:** `application/json`

---

## Overview

The Chat UI communicates with your backend through a single `POST` endpoint (for example, `POST https://your-domain.com/api/chat`). Every request includes a `type` field (`"message"` or `"action"`) and a `chatId`.

### Authentication
Pass any required credentials (such as `Authorization: Bearer <token>`) via the widget's `headers` configuration. Your server should validate permissions on every request.

### Connecting to an Existing External API (Custom Request/Response Format)
If the external system expects a different JSON body (e.g. `{ "prompt": "..." }` or OpenAI `{ "model": "...", "messages": [...] }`), pass `formatRequest` and (optionally) `parseResponse` in `api`:

```js
api: {
  baseUrl: 'https://api.example.com/v1/chat',
  headers: { Authorization: 'Bearer YOUR_API_KEY' },
  formatRequest: ({ text }) => ({ prompt: text }),
  // Optional: RestAdapter already auto-reads text, blocks, message, answer, response, output, content, OpenAI choices, and Gemini candidates
  parseResponse: (raw) => ({ text: raw.result }),
}
```

### Status Codes

| Code | Meaning | Response Body |
| --- | --- | --- |
| `200 OK` | Request succeeded | Plain text, `{"text": "..."}`, or `{"blocks": [...]}` |
| `204 No Content` | Action succeeded with no reply bubble | Empty |
| `400 Bad Request` | Malformed payload or invalid action | `{"error": "Message"}` or plain text |
| `401 Unauthorized` | Missing or invalid credentials | `{"error": "Unauthorized"}` |
| `422 Unprocessable Entity` | Validation failed on submitted values | `{"error": "Field validation message"}` |

---

## 1. Send Message

Called when the user sends a text prompt and/or attached files.

**Endpoint:** `POST /api/chat`

### Request Body

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `type` | `string` | Yes | Always `"message"` |
| `chatId` | `string` | Yes | Unique conversation identifier |
| `message` | `UniversalMessage` | Yes | The user's message object |

#### `UniversalMessage` Object

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | `string` | Yes | Unique message ID |
| `specVersion` | `string` | Yes | `"1.0.0"` or `"1.1.0"` |
| `timestamp` | `string` | Yes | ISO-8601 timestamp |
| `role` | `string` | Yes | `"user"` or `"assistant"` |
| `blocks` | `ContentBlock[]` | Yes | Ordered array of content blocks |
| `context` | `object` | No | Optional metadata (e.g. `editedBlockId`) |

#### Request Example
```bash
curl -X POST https://your-domain.com/api/chat \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "type": "message",
    "chatId": "chat_01",
    "message": {
      "id": "msg_01",
      "specVersion": "1.0.0",
      "timestamp": "2026-12-14T10:00:00.000Z",
      "role": "user",
      "blocks": [
        {
          "id": "blk_01",
          "order": 0,
          "category": "text",
          "type": "text",
          "payload": { "kind": "inline", "data": "Show Q1 sales" }
        }
      ]
    }
  }'
```

### Response Body

Return `200 OK` with any of the following formats:

**Option A — Simple Text**
```json
{
  "text": "Here is your Q1 summary."
}
```

**Option B — Multimodal Blocks**
```json
{
  "blocks": [
    {
      "type": "markdown",
      "category": "text",
      "payload": { "kind": "inline", "data": "## Q1 Summary\nRevenue grew **18%**." }
    },
    {
      "type": "chart",
      "category": "visual",
      "payload": {
        "kind": "inline",
        "data": {
          "title": "Q1 Orders",
          "kind": "bar",
          "labels": ["West", "East", "North"],
          "values": [180, 120, 90]
        }
      }
    }
  ]
}
```

---

## 2. Perform Action

Called when the user submits or cancels a form, saves an editable table, or saves code in the code editor.

**Endpoint:** `POST /api/chat`

### Request Body

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `type` | `string` | Yes | Always `"action"` |
| `chatId` | `string` | Yes | Unique conversation identifier |
| `action` | `ActionObject` | Yes | Action details and user values |

#### `ActionObject`

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `blockId` | `string` | Yes | Target block ID |
| `actionId` | `string` | Yes | Action ID (`"save"`, `"cancel"`, `"save-rows"`, `"save-code"`) |
| `values` | `object` | Yes | Key-value map of submitted data |

#### Request Example
```json
{
  "type": "action",
  "chatId": "chat_01",
  "action": {
    "blockId": "blk_form_1",
    "actionId": "save",
    "values": {
      "department": "Finance",
      "budget": 50000
    }
  }
}
```

### Response Body
- `204 No Content` — Accepted, no chat message added.
- `200 OK` — Returns `{"text": "..."}` or `{"blocks": [...]}` as a confirmation message.

---

## 3. `ContentBlock` Schema

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | `string` | No | Unique block ID (auto-generated if omitted) |
| `type` | `string` | Yes | Renderer type (see Block Types below) |
| `category` | `string` | Yes | `"text"`, `"data"`, `"code"`, `"visual"`, `"image"`, `"audio"`, `"video"`, `"document"`, `"interactive"` |
| `format` | `string` | No | Language name for `"code"` blocks (e.g. `"javascript"`, `"python"`) |
| `mimeType` | `string` | No | MIME type for file/media blocks (e.g. `"text/csv"`, `"application/pdf"`) |
| `metadata` | `object` | No | `{ "filename": "...", "sizeBytes": 1234 }` |
| `payload` | `object` | Yes | `{ "kind": "inline", "data": ... }` or `{ "kind": "external_ref", "uri": "..." }` |
| `actions` | `array` | No | Required for `"form"` blocks: `[{ "id": "save", "label": "Submit", "type": "submit" }]` |

---

## 4. Supported Block Types

| `type` | `category` | `payload` Structure | Notes |
| --- | --- | --- | --- |
| `text` | `text` | `{ "kind": "inline", "data": "string" }` | Plain text |
| `markdown` | `text` | `{ "kind": "inline", "data": "markdown string" }` | GFM Markdown (sanitized) |
| `code` | `programming_language` | `{ "kind": "inline", "data": "source code" }` | Set `format` (e.g. `"javascript"`) |
| `sql` | `programming_language` | `{ "kind": "inline", "data": "SELECT ..." }` | Syntax-highlighted SQL |
| `json` | `data` | `{ "kind": "inline", "data": { ... } }` | Pretty-printed JSON |
| `image` | `image` | `{ "kind": "inline", "uri": "https://..." }` | Image URL or data URI |
| `audio` | `audio` | `{ "kind": "inline", "uri": "https://..." }` | Audio player |
| `video` | `video` | `{ "kind": "inline", "uri": "https://..." }` | Video player |
| `pdf` | `document` | `{ "kind": "inline", "uri": "https://..." }` | Multi-page PDF viewer |
| `csv` / `plain` | `data` / `text` | `{ "kind": "inline", "data": "file content" }` | Include `metadata.filename` for preview/edit |
| `chart` | `visual` | `{ "kind": "inline", "data": ChartPayload }` | Interactive chart |
| `table` | `data` | `{ "kind": "inline", "data": TablePayload }` | Sortable, filterable, editable table |
| `code-editor` | `code` | `{ "kind": "inline", "data": EditorPayload }` | Editable JS, Python, JSON, SQL |
| `form` | `interactive` | `{ "kind": "inline", "data": FormPayload }` | Inline form or single-question control |

---

## 5. Rich Payload Schemas

### `ChartPayload`
| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `title` | `string` | No | Chart header title |
| `kind` | `string` | No | `"bar"` (default), `"line"`, `"area"`, `"pie"`, `"doughnut"` |
| `labels` | `string[]` | Yes* | Category labels (*unless `option` is used) |
| `values` | `number[]` | Yes* | Single-series numeric values |
| `series` | `object[]` | No | Multi-series: `[{ "name": "Rev", "values": [10, 20], "stack": "a" }]` |
| `option` | `object` | No | Full ECharts `option` object (overrides `kind`/`labels`/`values`) |

### `TablePayload`
| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `title` | `string` | No | Table header title |
| `columns` | `object[]` | Yes | `[{ "field": "id", "title": "ID", "type": "number", "editable": true }]` |
| `rows` | `object[]` | Yes | Array of row objects matching `field` keys |

### `EditorPayload`
| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `title` | `string` | No | File/snippet title |
| `language` | `string` | No | `"javascript"`, `"python"`, `"json"`, `"sql"` |
| `code` | `string` | Yes | Initial source code |

### `FormPayload`
| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `title` | `string` | Yes | Form heading |
| `isrequired` | `boolean` | No | When `true`, hides **Cancel** and **Others** (submission required) |
| `fields` | `Field[]` | Yes | 1 field → shown in chat bar; 2+ fields → inline card (locks chat until submitted) |

#### `Field` Object
| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | `string` | Yes | Unique field key returned in `action.values` |
| `label` | `string` | Yes | Display label |
| `type` | `string` | Yes | Control type (see Section 6) |
| `value` | `any` | No | Initial value |
| `isrequired` | `boolean` | No | Marks field required (`*`) and disables **Others** on 1-field forms |
| `options` | `string[]` | No | Required for `"select"`, `"multi-select"`, `"radio"`, `"checkbox-group"` |
| `min` / `max` | `number` | No | Numeric bounds for `"number"` / `"range"` |
| `placeholder` | `string` | No | Input placeholder text |

---

## 6. Supported Form Control `type` Values

- **HTML Inputs:** `text`, `password`, `email`, `number`, `tel`, `url`, `search`, `date`, `time`, `datetime-local`, `month`, `week`, `checkbox`, `radio`, `range`, `color`, `file`, `hidden`, `button`, `submit`, `reset`, `image`
- **Native Controls:** `textarea`, `select`, `multi-select`, `datalist`, `output`, `progress`, `meter`
- **Structure Elements:** `form`, `label`, `fieldset`, `legend`, `option`, `optgroup`
- **Custom UI Controls:** `toggle-switch`, `autocomplete`, `combobox`, `searchable-dropdown`, `multi-select-dropdown`, `checkbox-group`, `radio-group`, `rich-text-editor`, `markdown-editor`, `code-editor`, `json-editor`, `date-range-picker`, `time-range-picker`, `datetime-range-picker`, `calendar`, `rating`, `tag-input`, `otp-input`, `pin-input`, `tree-select`, `cascading-dropdown`, `drag-drop-upload`, `signature-pad`, `image-picker`, `image-cropper`, `transfer-list`, `location-picker`, `address-picker`, `data-grid`, `editable-table`, `audio-recorder`, `video-recorder`, `drawing-canvas`, `dual-range-slider`, `currency-input`, `percentage-input`, `masked-input`, `phone-number-input`, `country-picker`, `language-picker`, `timezone-picker`, `number-stepper`, `segmented-control`, `chip-selector`, `repeater`, `nested-form`, `form-array`, `key-value-editor`, `captcha`, `emoji-picker`, `icon-picker`, `font-picker`, `color-gradient-picker`, `duration-picker`, `cron-builder`

---

## 7. Extending & Swapping Built-in Libraries

All built-in plugins support `{ engine }` (pass your own instance of the default library) and `{ render }` (replace the renderer with any third-party library while keeping the card UI, header buttons, status bar, and `dispose` cleanup).

### Swapping Built-in Plugin Renderers

| Plugin | Default Engine | Swap Example (`{ render }` or `{ engine }`) |
| --- | --- | --- |
| `chartPlugin` | ECharts | Chart.js, D3, Plotly, Highcharts, or full `echarts` |
| `tablePlugin` | Tabulator | AG Grid, TanStack Table, Grid.js, Handsontable |
| `editorPlugin` | CodeMirror 6 | Monaco Editor, Ace Editor |
| `markdownPlugin` | Marked + DOMPurify | markdown-it, Showdown, custom HTML sanitizer |
| `pdfPlugin` | PDF.js | Custom `<embed>` / viewer |
| `highlightPlugin` | Highlight.js (36 langs) | Full Highlight.js build (`{ engine: hljs }`) |

#### Example: Custom Chart Library (Chart.js)
```js
chartPlugin({
  render(container, data, { dispose }) {
    const canvas = document.createElement('canvas');
    container.append(canvas);
    const chart = new Chart(canvas, {
      type: data.kind || 'bar',
      data: {
        labels: data.labels,
        datasets: [{ label: data.title, data: data.values }],
      },
    });
    dispose(() => chart.destroy());
  },
})
```

#### Example: Custom Table Library (e.g. AG Grid / Custom Grid)
```js
tablePlugin({
  render(container, data, { button, context, dispose }) {
    const grid = createMyGrid(container, data.columns, data.rows);
    button('Save rows', () => context.action('save-rows', { rows: grid.getRows() }));
    dispose(() => grid.destroy());
  },
})
```

#### Example: Custom Code Editor (e.g. Monaco Editor)
```js
editorPlugin({
  render(container, data, { button, context, dispose }) {
    container.style.height = '320px';
    const ed = monaco.editor.create(container, {
      value: data.code,
      language: data.language || 'javascript',
    });
    button('Save', () => context.action('save-code', { code: ed.getValue() }));
    dispose(() => ed.dispose());
  },
})
```

### Creating a Brand-New Extension Plugin

To support a completely new block `type`, form `type`, or text detector from your API:

```js
const myExtension = {
  id: 'my-extension',
  install({ renderers, controls, detectors }) {
    // 1. Custom block renderer (e.g. API returns { type: "kpi", payload: { data: { label, value } } })
    renderers.register('kpi', (block, context) => {
      const el = document.createElement('div');
      el.textContent = `${block.payload.data.label}: ${block.payload.data.value}`;
      return el;
    });

    // 2. Replace OR extend any of the 90 controls (e.g. Choices.js on 'select', Flatpickr on 'date')
    controls.register('select', {
      render: (field, value) =>
        `<select data-control>${(field.options || []).map((o) => `<option value="${o}" ${o === value ? 'selected' : ''}>${o}</option>`).join('')}</select>`,
      mount: (el, field, value, { dispose }) => {
        const choices = new Choices(el, { searchEnabled: true });
        dispose(() => choices.destroy());
      },
      read: (el) => el.value,
      validate: (value, field) => (!field.isrequired || value ? '' : 'Required'),
    });

    // Partial extension: keep built-in HTML for 'date', just attach Flatpickr or custom validation
    controls.register('date', {
      mount: (el, field, value, { dispose }) => {
        const fp = flatpickr(el);
        dispose(() => fp.destroy());
      },
    });

    // 3. Optional auto-detector for plain text messages
    detectors.register({
      id: 'kpi-tag',
      detect: (text) => (text.startsWith('KPI:') ? { type: 'kpi', category: 'data', confidence: 1 } : null),
    });
  },
};
```

---

## 8. Using via `npm install`

### Install
```bash
npm install @vinayyadav04091999/universal-content-ui
```
*(Automatically installs `@vinayyadav04091999/universal-content-core` as well.)*

### Mount in JavaScript / Vite / React / Vue
```js
import { UniversalChatUI } from '@vinayyadav04091999/universal-content-ui';
import * as coreSdk from '@vinayyadav04091999/universal-content-core';
import { richPlugins } from '@vinayyadav04091999/universal-content-ui/rich';
import { highlightPlugin } from '@vinayyadav04091999/universal-content-ui/highlight';
// Optional if your bundler needs CSS imported explicitly:
import '@vinayyadav04091999/universal-content-ui/styles';

const chat = new UniversalChatUI({
  container: '#app',
  coreSdk,
  theme: { mode: 'light', primaryColor: '#17675d' },
  plugins: [...richPlugins(), highlightPlugin({ createDetector: coreSdk.createHighlightJsDetector })],
  api: {
    baseUrl: 'https://your-domain.com/api/chat',
    headers: { Authorization: 'Bearer <token>' },
  },
});

await chat.mount();
// When unmounting (e.g. React useEffect cleanup):
// chat.destroy();
```

### Or Use the `<universal-chat>` Web Component
```js
import '@vinayyadav04091999/universal-content-ui/browser';
```
```html
<universal-chat height="600px" theme="light" api-url="https://your-domain.com/api/chat"></universal-chat>
```


