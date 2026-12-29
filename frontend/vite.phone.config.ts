import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * In plain words: adds the "offline helper" (service worker) to the iPhone app. It gets the list of every built
 * file, so the phone can keep them all and open without internet. A new build gets a new name, which makes the
 * phone fetch the new version once.
 */
function offlineHelper(): Plugin {
  return {
    name: 'waypoint-offline-helper',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const extras = readdirSync(new URL('./phone/public', import.meta.url));
      const files = [...Object.keys(bundle), ...extras].filter((f) => f !== 'index.html').sort();
      const print = createHash('sha256');
      for (const f of Object.values(bundle)) print.update(f.type === 'chunk' ? f.code : f.source);
      for (const f of extras) print.update(readFileSync(new URL(`./phone/public/${f}`, import.meta.url)));
      const source = readFileSync(new URL('./phone/sw.template.js', import.meta.url), 'utf8')
        .replace('__VERSION__', JSON.stringify(print.digest('hex').slice(0, 12)))
        .replace('__FILES__', JSON.stringify(['./', ...files]));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

// The iPhone app: its own small build of the same screens, published as plain files (docs/iphone-app.md).
// "./" keeps every address relative, so it works at any web address.
export default defineConfig({
  root: fileURLToPath(new URL('./phone', import.meta.url)),
  base: './',
  plugins: [react(), offlineHelper()],
  build: { outDir: '../dist-phone', emptyOutDir: true },
  server: { port: 5174, fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
});
