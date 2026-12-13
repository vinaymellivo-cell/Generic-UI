# universal-content-core

Standalone, zero-dependency SDK for representing, identifying, parsing, validating, serializing, and processing multimodal content.

## Usage
```js
import { createUniversalMessage, parseMixedTextToBlocks } from 'universal-content-core';

const blocks = parseMixedTextToBlocks('Run this:\n```sql\nSELECT * FROM users;\n```');
const message = createUniversalMessage({ role: 'user', blocks });
```

## Tests
```powershell
node --test
```

## Optional detector plugins

Each registry accepts a detector with an id, priority and synchronous detect(input) function. Return null on a miss or an object containing type, category, mimeType and confidence (0 to 1). Highest confidence wins, with priority breaking ties. Registering an existing detector id replaces it.

```js
import {createDefaultDetectorRegistry, createHighlightJsDetector, parseMixedTextToBlocks} from 'universal-content-core'
import hljs from 'highlight.js' // supplied by the host
const detectors = createDefaultDetectorRegistry()
detectors.register(createHighlightJsDetector(hljs))
const blocks = parseMixedTextToBlocks(source, detectors)
```

Alternatively use detectors.use({id, install({detectors}) { ... }}) for a detector-only plugin. Neither the UI nor Highlight.js is required by core.
