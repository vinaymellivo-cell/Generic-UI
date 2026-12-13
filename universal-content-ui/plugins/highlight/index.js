import hljs from './highlight.min.js';
import { escapeHtml } from '../../src/renderers/RendererRegistry.js';

// Pass core's detector factory when using the full mixed-content pipeline.
export function highlightPlugin({
  engine = hljs,
  createDetector,
  minRelevance = 5,
} = {}) {
  return {
    id: 'highlightjs',
    install({ detectors, renderers }) {
      const detector = createDetector?.(engine, { minRelevance }) ?? {
        id: 'highlightjs-detector',
        priority: 60,
        detect(input) {
          const { language, relevance } = engine.highlightAuto(input);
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
        if (source.length <= 100000 && engine.getLanguage(language)) {
          html = engine.highlight(source, {
            language,
            ignoreIllegals: true,
          }).value;
        }
        return (
          '<pre class="uc-code" data-lang="' +
          escapeHtml(language) +
          '"><code class="hljs">' +
          html +
          '</code></pre>'
        );
      };
      for (const lang of engine.listLanguages()) {
        for (const name of [
          lang,
          ...(engine.getLanguage(lang).aliases ?? []),
        ]) {
          if (!['html', 'text', 'markdown'].includes(name))
            renderers.register(name, render);
        }
      }
      renderers.register('code', render);
    },
  };
}
