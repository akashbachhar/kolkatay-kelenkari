import { defineConfig } from 'vite';
// tools/ holds the asset tools and their caches (models, a Python env): never watched by the dev server
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 900 }, server: { watch: { ignored: ['**/tools/**'] } } });
