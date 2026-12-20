import type { Preview } from '@storybook/react-vite';
import { themeGlobalTypes, themeInitialGlobals, withTheme } from '@wadeck-app/dsl-ui/storybook-preview';

// Built by `npm run css` (the storybook script runs it): the module stylesheet (its `:root` block holds the default density and the row tints).
import '../src/dsl-components/style.css';

const preview: Preview = {
  decorators: [
    withTheme,
  ],
  globalTypes: themeGlobalTypes,
  initialGlobals: themeInitialGlobals,
  parameters: { layout: 'padded' },
};

export default preview;
