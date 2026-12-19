import type { Preview } from '@storybook/react-vite';
import { themeGlobalTypes, themeInitialGlobals, withTheme } from '@wadeck-app/dsl-ui/storybook-preview';
import React from 'react';

// Built by `npm run css` (the storybook script runs it): the module stylesheet, every utility scoped under `.agents-scope`.
import '../src/dsl-components/style.css';

const preview: Preview = {
  decorators: [
    withTheme,
    // The components live under the scope of the module in the shell: the scope carries the density variables and the scoped utilities.
    (Story) => (
      <div className="agents-scope" data-density="m">
        <Story />
      </div>
    ),
  ],
  globalTypes: themeGlobalTypes,
  initialGlobals: themeInitialGlobals,
  parameters: { layout: 'padded' },
};

export default preview;
