import { defineConfig } from 'astro/config';
// Fonts already in the browser's cache show from the first moment, instead of flashing the fallback font on every page.
const fonts = { name: 'font-display', enforce: 'pre', transform: (code, id) => (id.includes('@fontsource-variable') && id.includes('.css') ? code.replaceAll('font-display: swap', 'font-display: fallback') : null) };
export default defineConfig({
  site: 'https://usnflguide.com',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'always' },
  compressHTML: true,
  vite: { plugins: [fonts] },
  devToolbar: { enabled: false },
});
