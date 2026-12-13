# Universal Multimodal Content Ecosystem

Two independent, library-style open-source projects communicating through a versioned, language-independent JSON contract:

1. **`universal-content-core/`** — Standalone SDK for multimodal content representation, type/format registries, confidence-based detection, parsing, validation, serialization, and optional storage abstraction.
2. **`universal-content-ui/`** — Standalone ChatGPT-inspired web UI library in plain **HTML5 + CSS3 + Vanilla JS (ES6+)** with a `RendererRegistry`, `ApiAdapter` (including `MockApiAdapter`), and optional `CoreIntegrationAdapter`.
3. **`specifications/`** — Shared JSON Schemas (`universal-message.schema.json`, `content-block.schema.json`).


## Embedding and plugins

See the [plugin guide](universal-content-ui/README.md) and [standalone widget](http://127.0.0.1:8097/universal-content-ui/examples/embedded.html). The full demo connects both independent packages. Both examples use the optional local Highlight.js plugin.

## Run the mock workspace

From the repository root run `python -m http.server 8097 --bind 127.0.0.1` and open [Universal Chat](http://localhost:8097/). Serve the root so the browser can load both libraries. No install or API key is needed.

Choose a project or create one, then choose **Employee information**. Edit fields directly or use the bottom control and press the arrow to apply each value. Choose **Type a message** to try `Change the department to Finance and salary to 50000`. Use **Submit** to save the current draft or **Cancel** to lock it without saving. Switch demo accounts at the bottom of the sidebar. Chats, projects, drafts and submissions live in memory until reload. Attachments include names and metadata only.

## Add a reusable form

Pass a map of trigger phrases to the mock adapter. Include the built-ins with the spread below or omit them. Use unique field IDs and unambiguous labels. Chat edits match labels or IDs with `Field: value`, `Field=value` or `set Field to value`. Separate edits with commas, semicolons, newlines or “and”. This parser is deterministic.

```js
import { UniversalChatUI, MockApiAdapter, templates } from './universal-content-ui/src/index.js'
const apiAdapter = new MockApiAdapter({
  ...templates,
  order: {
    title: 'New order',
    fields: [
      { id: 'units', label: 'Quantity', type: 'number', min: 1, value: 2, required: true },
      { id: 'size', label: 'Size', type: 'select', options: ['S', 'M', 'L'], required: true },
      { id: 'rush', label: 'Rush delivery', type: 'checkbox', value: false }
    ]
  }
})
await new UniversalChatUI({ container: '#app', apiAdapter }).mount()
```

See `specifications/control.schema.json` for the supported types. A 1.1.0 assistant form block carries inline fields and submit/cancel actions. The message interaction references the target block and field. The composer derives its control from that field. Adapter implementations receive `performAction(chatId, {blockId, actionId, values})` and should validate permissions and values, then return updated history through `getMessages`. Account switching is simulated, with no authentication.

## Verification

Run `node --test` at the root. Optional checks use `npm ci --prefix .verify`, then `node .verify/schema.cjs` and `node .verify/check.cjs`. The browser check requires Microsoft Edge and the local demo running on port 8097.


## Distribution

Run npm ci --prefix .verify and then ./release.ps1 in PowerShell. Install the local .tgz packages in releases with npm install ./releases/universal-content-ui-1.0.0.tgz or extract universal-chat.zip. See [integration instructions](QUICKSTART.md).
