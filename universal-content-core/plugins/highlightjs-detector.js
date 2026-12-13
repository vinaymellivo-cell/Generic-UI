/**
 * Optional DetectorRegistry plugin powered by highlight.js.
 * Keeps universal-content-core zero-dependency while supporting 190+ languages.
 */
export function createHighlightJsDetector(hljs, { minRelevance = 3, priority = 60 } = {}) {
  return {
    id: 'highlightjs-detector',
    priority,
    detect(input) {
      if (typeof input !== 'string' || !input.trim()) return null;
      const result = hljs.highlightAuto(input);
      if (!result.language || result.relevance < minRelevance) return null;

      return {
        category: result.language === 'json' || result.language === 'yaml' || result.language === 'xml'
          ? 'structured_data'
          : 'programming_language',
        type: result.language,
        mimeType: `text/${result.language}`,
        confidence: Math.min(0.95, 0.6 + result.relevance * 0.03),
      };
    },
  };
}
