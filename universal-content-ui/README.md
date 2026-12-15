# Universal Content UI

Vanilla JavaScript ES modules. The browser widget and the direct mount API support the same plugin and adapter options. No build step or core dependency is required.

## Embed in another page

Serve this folder over HTTP. Keep the source directory structure so the element can load its stylesheet. See [embedded.html](examples/embedded.html) for a complete standalone host with a color field and a clickable swatch.

```html
<div id="assistant"></div>
<script type="module">
  import { defineUniversalChat } from './src/index.js'
  import { highlightPlugin } from './plugins/highlight/index.js'
  defineUniversalChat()
  const widget = document.createElement('universal-chat')
  widget.style.height = '580px'
  widget.options = { appName: 'Assistant', plugins: [highlightPlugin()] }
  document.querySelector('#assistant').append(widget)
  await widget.ready
</script>
```

Set options before connection. For declarative HTML, place `<universal-chat></universal-chat>` in the page, set its options and then call defineUniversalChat(). Register an alternate tag with defineUniversalChat('my-assistant'). The widget attaches an open Shadow DOM, observes its container size and releases its listeners on removal. Reconnecting mounts a new UI. Supply an apiAdapter to retain external state.

For npm, import from `universal-content-ui` and `universal-content-ui/highlight`. The optional browser distribution is Highlight.js 11.11.1 (36 languages, [BSD license](plugins/highlight/LICENSE)). To use more languages pass your own configured engine to highlightPlugin({engine}). Automatic detection is heuristic. Explicit language tags and typed blocks are preferred. Inputs over 50,000 characters skip automatic Highlight.js detection, and code over 100,000 characters falls back to escaped text.

## Direct mounting and plugins

Include src/styles/theme.css on the host page for direct mounting. Use separate containers for each instance.

```js
import { UniversalChatUI, escapeHtml } from './src/index.js'

const chat = new UniversalChatUI({container:'#assistant'})
chat.use({
  id:'priority',
  install({ controls, detectors, renderers }) {
    controls.register('priority', {
      render: (field, value) => '<input type="number" value="'+escapeHtml(value)+'">',
      read: input => input.value,
      validate: value => ['1','2','3'].includes(String(value)) ? '' : 'Choose 1 to 3'
    })
    detectors.register({
      id:'urgent',
      detect: text => typeof text==='string' && text.startsWith('Urgent!')
        ? {type:'urgent', category:'text', confidence:1} : null
    })
    renderers.register('urgent', block => {
      const node=document.createElement('strong')
      node.textContent=block.payload.data
      return node
    })
  }
})
await chat.mount()
// Call chat.destroy() before discarding the direct mount.
```

- Install trusted JavaScript plugins before mount. Plugin IDs are unique per chat. Installation may return a cleanup function. Later registrations for a given type replace earlier ones. After adding a plugin at runtime, call await chat.refresh() to redraw existing blocks.
- Controls render an HTML string containing one input, select, textarea or custom element marked data-control. Custom elements should expose value and emit input and change. Custom read and validate functions are optional. Use the control type in form fields. Both the composer and form reuse it.
- Renderers may return a DOM node or trusted markup. Escape interpolated values. The second argument provides action(actionId, values) for the adapter, and onDispose(fn) for cleanup on redraw. The default form renderer uses the built-in interaction workflow. Unknown controls disable the form. Raw HTML is escaped by default.
- Detectors inspect user input and untyped or unknown string blocks. Typed responses keep their declared types. The standalone detector handles whole strings. For mixed text, SQL and fenced code, supply coreSdk as in [index.html](examples/index.html). Use a dedicated detectorRegistry option to share or customize a pipeline explicitly.
- Supply apiAdapter implementing the interface in src/adapters/ApiAdapter.js for accounts, projects, chat history, sending and form actions. The default mock is in-memory. Authorize and validate actions on your backend.

Run `node --test` from the workspace root for tests including optional core integration.

## Optional rich output plugins

Open [the full demo](http://127.0.0.1:8097/universal-content-ui/examples/) with the workspace server running. Choose a suggested prompt or type any of the prompts below. Each library loads locally on first use. The plugins require no core import.

```js
import { UniversalChatUI } from 'universal-content-ui'
import { richPlugins, markdownPlugin, tablePlugin } from 'universal-content-ui/rich'

const chat = new UniversalChatUI({container: '#assistant', plugins: richPlugins()})
await chat.mount()
// To include just two, use plugins: [markdownPlugin(), tablePlugin()]
```

| Prompt | Factory | Block type | Payload and interaction |
|---|---|---|---|
| Show Markdown | markdownPlugin | markdown | Markdown string in payload.data. Marked converts it to HTML and DOMPurify allows a restricted set of tags. |
| Show chart | chartPlugin | chart | Object with title, labels, values and optional kind. Switch bar, line or pie and select data points in ECharts. |
| Show table | tablePlugin | table | Object with title, columns and rows. Each column has field, title, optional editable and optional type "number". Click headers to sort, filter rows, double-click Owner or Target and choose Save rows. |
| Show PDF | pdfPlugin | pdf | External PDF URL in payload.uri. Use Previous, Next, zoom or Open PDF. Remote servers must allow browser access. File attachments still carry metadata only. |
| Show code editor | editorPlugin | code-editor | Object with title, code and language. CodeMirror 6 supports JavaScript, Python, JSON and SQL, with plain text fallback. Copy or save changes. No code runs. |

Use explicit block types for backend responses. Tables and editors invoke performAction with save-rows and {rows}, or save-code and {code}. Validate updates on the backend. The example adapter only updates its in-memory copy. The plugins keep unsaved edits by account, chat, message and block until the widget is destroyed. Use stable unique IDs.

The browser bundles and their notices are in plugins/vendor. Serve this folder including pdf.worker.js and table.css alongside rich.js. From the workspace root use `npm ci --prefix .verify` and `node .verify/build-plugins.cjs` to rebuild them. Use `node .verify/sample.cjs` to regenerate the PDF and `node .verify/rich.cjs` to run the Edge checks against the running demo.

## Library API & Configuration

### Import paths
- `universal-content-ui` — `UniversalChatUI`, `RendererRegistry`, `ApiAdapter`, `MockApiAdapter`, `CallbackAdapter`, `RestAdapter`, `CoreIntegrationAdapter`, `ControlRegistry`, `defineUniversalChat`
- `universal-content-ui/styles` — `theme.css` (loaded automatically when mounted; import manually only if bundling CSS)
- `universal-content-ui/rich` — `richPlugins()`, `markdownPlugin()`, `chartPlugin({ engine, render })`, `tablePlugin()`, `pdfPlugin()`, `editorPlugin()`
  - `chartPlugin()` uses the bundled ECharts engine by default; pass `chartPlugin({ engine: echarts })` to use your own ECharts build, or `chartPlugin({ render: (container, data, { dispose }) => ... })` to use Chart.js, D3, Plotly, etc. inside the built-in card.
- `universal-content-ui/highlight` — `highlightPlugin()`
- `universal-content-ui/browser` — browser entry that auto-registers `<universal-chat>`

### Constructor options (`new UniversalChatUI(options)`)
```js
const chat = new UniversalChatUI({
  container: '#app',              // CSS selector or DOM element
  appName: 'Universal Chat',      // Header & sidebar title
  theme: { mode: 'light', primaryColor: '#17675d' }, // or 'light' | 'dark'
  height: '600px',                // Optional CSS height (defaults to 100dvh)
  plugins: [...richPlugins(), highlightPlugin()],
  coreSdk: null,                  // Optional universal-content-core SDK for mixed-text parsing
  features: {
    projects: true,               // Sidebar project folders
    chatHistory: true,            // Sidebar & chat history
    attachments: true,            // '+' file upload button & right-side Files/Artifact pane
    adaptiveComposer: false,      // Set true to replace composer with active form-field control
  },
  // Choose one backend integration:
  // 1) omit all to use in-memory MockApiAdapter
  // 2) onSendMessage / onAction callbacks (CallbackAdapter)
  // 3) api: { baseUrl: '/api/chat', headers: {} } (RestAdapter)
  // 4) apiAdapter: new MyCustomAdapter() (subclass of ApiAdapter)
});
await chat.mount();
```

### Custom `ApiAdapter` methods
Extend `ApiAdapter` (`src/adapters/ApiAdapter.js`) for full backend persistence:
- **Required**: `getCurrentUser()`, `listProjects()`, `createProject(name)`, `listChats()`, `createChat(title, projectId)`, `getMessages(chatId)`, `sendMessage(chatId, message)`, `performAction(chatId, action)`
- **Optional** (automatically enables UI features when implemented):
  - `updateChat(chatId, { title, pinned, projectId })` — enables chat **Pin**, **Rename**, and **Move to folder**
  - `deleteChat(chatId)` — enables chat **Delete**
  - `updateProject(projectId, { name, pinned })` — enables project **Pin** and **Rename**
  - `deleteProject(projectId)` — enables project **Delete**
  - `truncateMessages(chatId, count)` — enables inline prompt **Edit** and reply **Regenerate**
  - `listAccounts()`, `switchAccount(accountId)` — enables the sidebar account switcher

### Built-in UI features
- **Resizable panels**: Drag the right edge of the left sidebar or left edge of the right files/preview pane.
- **Right-side Artifact & File Preview**: Uploaded files list in the right panel with jump-to-chat. Clicking any file opens a Claude-style right-side pane supporting inline editing for text/code/Markdown/SVG, spreadsheet-style cell editing for `.csv`/`.tsv`, and previews for images, PDFs, audio/video, and `.docx`/`.xlsx`/`.pptx`.
- **Chat UX**: Expandable composer, voice dictation (`SpeechRecognition`), thinking indicator with **Stop** button, per-message **Copy / Regenerate / Edit / Thumbs** actions, code-block **Copy**, floating **Scroll to bottom**, chat navigation rail, and automatic **lazy loading** (latest 20 messages first, loading older messages on scroll).

### Licensing & Third-Party Notices
- This package is **100% MIT licensed**.
- Bundled vendor plugins (`Tabulator` and `CodeMirror 6`, plus our built-in MIT Markdown/Chart/PDF/Highlight implementations) are all **MIT** licensed. See [plugins/vendor/LICENSES.txt](plugins/vendor/LICENSES.txt).
- To use external non-MIT libraries (such as ECharts, PDF.js, Highlight.js, or Chart.js), pass them as plugins via `{ engine }` or `{ render }` (see [API_INTEGRATION_GUIDE.md](../API_INTEGRATION_GUIDE.md)).

## Browser distribution and callbacks

# Universal Chat

Unzip the complete folder, run `python -m http.server 8080 --bind 127.0.0.1` inside it and open http://127.0.0.1:8080/standalone.html. Serve over HTTP(S). Keep styles/, vendor/ and sample.pdf next to the JS files.

## Embed

```html
<script type="module" src="./universal-chat.min.js"></script>
<universal-chat height="600px" theme="light" api-url="/api/chat"></universal-chat>
```

Remove api-url to use the in-memory demo. Optional plugins attribute takes comma-separated highlight,markdown,chart,table,pdf,editor. The browser entry registers the custom element automatically. The two JS files with and without .min are alternatives. Core is optional.

## Existing JavaScript backend

```html
<div id="app"></div>
<script type="module">
  import {UniversalChatUI} from './universal-chat.js'
  const chat = new UniversalChatUI({
    container:'#app',
    theme:{mode:'light',primaryColor:'#17675d'},
    height:'600px',
    plugins:['markdown','chart','table','pdf','editor','highlight'],
    features:{projects:false,chatHistory:true,attachments:false,adaptiveComposer:true},
    onSendMessage:async (message,{chatId}) => 'Received '+message.blocks.length+' blocks',
    onAction:async (action,{chatId}) => 'Demo action received'
  })
  await chat.mount()
</script>
```

Replace the callbacks with your own functions. For REST replace both callbacks with `api:{baseUrl:'/api/chat',headers:{}}`. baseUrl is the full POST endpoint. Requests are JSON objects with type "message", chatId and message, or type "action", chatId and action (blockId, actionId, values). Respond with plain text, JSON {"text":"Hello"}, or JSON containing blocks. Actions can also return HTTP 204. Reject invalid updates with a non-2xx response. Example reply:

```json
{"blocks":[{"id":"b1","type":"markdown","category":"text","payload":{"kind":"inline","data":"## Hello"}}]}
```

Both adapters store history and projects in browser memory for this session. Use a full apiAdapter for persistent history, accounts and projects. Attachments include metadata only. Validate actions on your server and keep private API keys off the client. Use light or dark for the shell theme. Third-party viewers have their own colors.

