import { createContentBlock, createPayload } from '../model/types.js';

export class DetectorRegistry {
  constructor() {
    this._detectors = [];
  }

  use(plugin) {
    plugin.install({ detectors: this });
    return this;
  }

  register(detector) {
    if (typeof detector?.detect !== 'function')
      throw TypeError('Expected detector.detect');
    if (detector.id)
      this._detectors = this._detectors.filter((d) => d.id !== detector.id);
    this._detectors.push(detector);
    this._detectors.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
    return this;
  }

  detect(input) {
    let best = null;
    for (const detector of this._detectors) {
      const result = detector.detect(input);
      if (result && (!best || result.confidence > best.confidence)) {
        best = result;
      }
    }
    return best;
  }
}

export function createDefaultDetectorRegistry() {
  const registry = new DetectorRegistry();

  registry
    .register({
      id: 'json-detector',
      priority: 100,
      detect(input) {
        if (typeof input !== 'string') return null;
        const t = input.trim();
        if (!(
          (t.startsWith('{') && t.endsWith('}')) ||
          (t.startsWith('[') && t.endsWith(']'))
        ))
          return null;
        try {
          JSON.parse(t);
          return {
            category: 'structured_data',
            type: 'json',
            mimeType: 'application/json',
            confidence: 0.98,
          };
        } catch {
          return null;
        }
      },
    })
    .register({
      id: 'xml-html-detector',
      priority: 90,
      detect(input) {
        if (typeof input !== 'string') return null;
        const t = input.trim();
        if (!(
          t.startsWith('<') &&
          t.endsWith('>') &&
          /<\/[a-zA-Z0-9_-]+>/.test(t)
        ))
          return null;
        const isHtml = /<(html|div|span|p|body|script)\b/i.test(t);
        return {
          category: isHtml ? 'text' : 'structured_data',
          type: isHtml ? 'html' : 'xml',
          mimeType: isHtml ? 'text/html' : 'application/xml',
          confidence: 0.9,
        };
      },
    })
    .register({
      id: 'sql-detector',
      priority: 80,
      detect(input) {
        if (typeof input !== 'string') return null;
        const t = input.trim();
        if (
          !/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|WITH)\b[\s\S]+(FROM|INTO|SET|TABLE|WHERE|VALUES)\b/i.test(
            t,
          )
        )
          return null;
        return {
          category: 'programming_language',
          type: 'sql',
          mimeType: 'application/sql',
          confidence: 0.92,
        };
      },
    })
    .register({
      id: 'code-detector',
      priority: 70,
      detect(input) {
        if (typeof input !== 'string') return null;
        const t = input.trim();
        if (!(
          /^(import |export |const |let |var |function |def |class )/m.test(
            t,
          ) || /=>/.test(t)
        ))
          return null;
        const isPy = /^(def |import \w+\s*$|from \w+ import )/m.test(t);
        return {
          category: 'programming_language',
          type: isPy ? 'python' : 'javascript',
          mimeType: isPy ? 'text/x-python' : 'text/javascript',
          confidence: 0.85,
        };
      },
    })
    .register({
      id: 'binary-signature-detector',
      priority: 100,
      detect(input) {
        if (!(input instanceof Uint8Array) || input.length < 4) return null;
        if (
          input[0] === 0x25 &&
          input[1] === 0x50 &&
          input[2] === 0x44 &&
          input[3] === 0x46
        ) {
          return {
            category: 'document',
            type: 'pdf',
            mimeType: 'application/pdf',
            confidence: 0.99,
          };
        }
        if (
          input[0] === 0x89 &&
          input[1] === 0x50 &&
          input[2] === 0x4e &&
          input[3] === 0x47
        ) {
          return {
            category: 'image',
            type: 'png',
            mimeType: 'image/png',
            confidence: 0.99,
          };
        }
        if (input[0] === 0xff && input[1] === 0xd8 && input[2] === 0xff) {
          return {
            category: 'image',
            type: 'jpeg',
            mimeType: 'image/jpeg',
            confidence: 0.99,
          };
        }
        return null;
      },
    });

  return registry;
}

export const defaultDetectorRegistry = createDefaultDetectorRegistry();

export function detectTextContent(text, registry = defaultDetectorRegistry) {
  const t = String(text ?? '').trim();
  if (!t)
    return {
      category: 'text',
      type: 'text',
      mimeType: 'text/plain',
      confidence: 1.0,
    };
  return (
    registry.detect(t) || {
      category: 'text',
      type: 'text',
      mimeType: 'text/plain',
      confidence: 0.7,
    }
  );
}

export function detectBinarySignature(
  bytes,
  registry = defaultDetectorRegistry,
) {
  return registry.detect(bytes);
}

export function parseMixedTextToBlocks(
  text,
  registry = defaultDetectorRegistry,
) {
  const blocks = [];
  const fenceRegex = /```(\w*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  const pushProse = (prose) => {
    const sqlRegex =
      /\b(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|WITH)\b[\s\S]*?\b(FROM|INTO|SET|TABLE|WHERE|VALUES)\b[^\n;]*;?/gi;
    let idx = 0;
    let m;

    const addText = (segment) => {
      const trimmed = segment.trim();
      if (!trimmed) return;
      const detected = detectTextContent(trimmed, registry);
      blocks.push(
        createContentBlock({
          order: blocks.length,
          category: detected.category,
          type: detected.type,
          mimeType: detected.mimeType,
          payload: createPayload({ kind: 'inline', data: trimmed }),
          metadata: { confidence: detected.confidence },
        }),
      );
    };

    while ((m = sqlRegex.exec(prose)) !== null) {
      if (m.index > idx) addText(prose.slice(idx, m.index));
      blocks.push(
        createContentBlock({
          order: blocks.length,
          category: 'programming_language',
          type: 'sql',
          format: 'sql',
          mimeType: 'application/sql',
          payload: createPayload({ kind: 'inline', data: m[0].trim() }),
          metadata: { confidence: 0.92 },
        }),
      );
      idx = sqlRegex.lastIndex;
    }

    if (idx < prose.length) addText(prose.slice(idx));
  };

  while ((match = fenceRegex.exec(text)) !== null) {
    if (match.index > lastIndex) pushProse(text.slice(lastIndex, match.index));
    const lang = (
      match[1] ||
      registry.detect(match[2])?.type ||
      'code'
    ).toLowerCase();
    blocks.push(
      createContentBlock({
        order: blocks.length,
        category:
          lang === 'json' || lang === 'xml' || lang === 'yaml'
            ? 'structured_data'
            : 'programming_language',
        type: lang,
        format: lang,
        mimeType: `text/${lang}`,
        payload: createPayload({ kind: 'inline', data: match[2].trimEnd() }),
        metadata: { confidence: 1.0, language: lang },
      }),
    );
    lastIndex = fenceRegex.lastIndex;
  }

  if (lastIndex < text.length) pushProse(text.slice(lastIndex));
  return blocks;
}
