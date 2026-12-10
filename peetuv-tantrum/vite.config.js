import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` vyrobí jediný soubor dist/index.html, který jde otevřít dvojklikem
// nebo nahrát na libovolný statický hosting.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { outDir: 'dist', emptyOutDir: true }
});
