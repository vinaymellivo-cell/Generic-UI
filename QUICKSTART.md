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

