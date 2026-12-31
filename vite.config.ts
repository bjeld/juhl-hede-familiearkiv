import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import family from './src/data/family.json' with { type: 'json' };

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'sidetitel-fra-data',
      transformIndexHtml: (html) => html.replace(/<title>.*<\/title>/, () => `<title>${escape(family.meta.siteTitle)}</title>`),
    },
  ],
  base: './',
  test: {
    include: ['src/**/*.test.ts'],
  },
});
