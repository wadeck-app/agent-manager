import type { StorybookConfig } from '@storybook/react-vite';
import { defaultClientConditions } from 'vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-docs'],
  framework: { name: '@storybook/react-vite', options: {} },
  viteFinal(viteConfig) {
    viteConfig.resolve = viteConfig.resolve ?? {};
    // LAYOUT-6: the `#` imports of package.json resolve to the sources under the `source` condition (the vite defaults are kept: setting the option replaces them).
    viteConfig.resolve.conditions = [...defaultClientConditions, 'source'];
    return viteConfig;
  },
};

export default config;
