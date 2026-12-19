import type { StorybookConfig } from '@storybook/react-vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-docs'],
  framework: { name: '@storybook/react-vite', options: {} },
  viteFinal(viteConfig) {
    viteConfig.resolve = viteConfig.resolve ?? {};
    // Same alias as tsconfig `paths` and vitest.config.ts.
    viteConfig.resolve.alias = [...(Array.isArray(viteConfig.resolve.alias) ? viteConfig.resolve.alias : []), { find: '@', replacement: path.resolve(here, '../src') }];
    return viteConfig;
  },
};

export default config;
