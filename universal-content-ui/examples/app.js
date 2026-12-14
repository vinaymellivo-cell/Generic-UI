import { UniversalChatUI } from '../src/components/UniversalChatUI.js?v=4';
import { richPlugins } from '../plugins/rich.js?v=4';
import { highlightPlugin } from '../plugins/highlight/index.js';
import * as coreSdk from '../../universal-content-core/src/index.js';

const ui = new UniversalChatUI({
  container: '#app',
  coreSdk,
  plugins: [
    ...richPlugins(),
    highlightPlugin({
      createDetector: coreSdk.createHighlightJsDetector,
    }),
  ],
});
ui.mount();
