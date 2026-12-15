import { escapeHtml } from '../../src/renderers/RendererRegistry.js';

const KEYWORDS =
  /\b(?:const|let|var|function|return|if|else|for|while|class|public|static|void|import|export|from|default|new|async|await|try|catch|def|select|from|where|order|by|insert|update|delete|create|table|null|true|false)\b/gi;

function mitHighlight(source) {
  return escapeHtml(source).replace(
    /(\/\/.*$|\/\*[\s\S]*?\*\/|#.*$)|(&quot;.*?&quot;|&#39;.*?&#39;)|(\b\d+(?:\.\d+)?\b)|(\b(?:const|let|var|function|return|if|else|for|while|class|public|static|void|import|export|from|default|new|async|await|try|catch|def|select|from|where|order|by|insert|update|delete|create|table|null|true|false)\b)/gm,
    (m, cmt, str, num, kw) =>
      cmt
        ? '<span class="hljs-comment">' + cmt + '</span>'
        : str
          ? '<span class="hljs-string">' + str + '</span>'
          : num
            ? '<span class="hljs-number">' + num + '</span>'
            : kw
              ? '<span class="hljs-keyword">' + kw + '</span>'
              : m,
  );
}

function mitDetect(input) {
  if (/^\s*\{[\s\S]*\}\s*$|^\s*\[[\s\S]*\]\s*$/.test(input)) {
    try {
      JSON.parse(input);
      return { language: 'json', relevance: 8 };
    } catch {}
  }
  if (/\bpublic\s+static\s+void\s+main\b|\bSystem\.out\.println\b/.test(input))
    return { language: 'java', relevance: 8 };
  if (/^\s*(?:SELECT|INSERT|UPDATE|DELETE|CREATE|WITH)\b/i.test(input))
    return { language: 'sql', relevance: 7 };
  if (/\b(?:const|let|function|=>|console\.log)\b/.test(input))
    return { language: 'javascript', relevance: 6 };
  if (/\b(?:def\s+\w+\(|import\s+\w+|print\()\b/.test(input))
    return { language: 'python', relevance: 6 };
  return { language: null, relevance: 0 };
}

// 100% MIT-licensed syntax highlighter plugin. Pass { engine: hljs } to use Highlight.js or another highlighter.
export function highlightPlugin({
  engine = null,
  createDetector,
  minRelevance = 5,
} = {}) {
  return {
    id: 'highlight',
    install({ detectors, renderers }) {
      const detector =
        (engine && createDetector?.(engine, { minRelevance })) ?? {
          id: 'highlight-detector',
          priority: 60,
          detect(input) {
            const { language, relevance } = engine?.highlightAuto
              ? engine.highlightAuto(input)
              : mitDetect(input);
            if (!language || relevance < minRelevance) return null;
            return {
              type: language,
              category: ['json', 'xml', 'yaml'].includes(language)
                ? 'structured_data'
                : 'programming_language',
              confidence: Math.min(0.95, 0.6 + 0.03 * relevance),
            };
          },
        };
      detectors.register({
        ...detector,
        detect(input) {
          if (
            typeof input !== 'string' ||
            input.length > 50000 ||
            !input.trim()
          )
            return null;
          return detector.detect(input);
        },
      });
      if (!renderers) return;
      const render = (block) => {
        const raw = block.payload?.data ?? '';
        const source =
          typeof raw === 'string' ? raw : JSON.stringify(raw, null, 2);
        const language = block.format || block.metadata?.language || block.type;
        let html = escapeHtml(source);
        if (source.length <= 100000) {
          if (engine?.getLanguage?.(language)) {
            html = engine.highlight(source, {
              language,
              ignoreIllegals: true,
            }).value;
          } else {
            html = mitHighlight(source);
          }
        }
        return (
          '<pre class="uc-code" data-lang="' +
          escapeHtml(language) +
          '"><code class="hljs">' +
          html +
          '</code></pre>'
        );
      };
      if (engine?.listLanguages) {
        for (const lang of engine.listLanguages()) {
          for (const name of [
            lang,
            ...(engine.getLanguage(lang).aliases ?? []),
          ]) {
            if (!['html', 'text', 'markdown'].includes(name))
              renderers.register(name, render);
          }
        }
      } else {
        for (const name of ['javascript', 'js', 'python', 'py', 'java', 'sql', 'json', 'ts']) {
          renderers.register(name, render);
        }
      }
      renderers.register('code', render);
    },
  };
}
