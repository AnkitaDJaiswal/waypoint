import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The built app is copied into the Spring Boot jar, so the whole of Waypoint runs as one app.
// During development, `npm run dev` serves the screens on port 5173 and passes /api calls to Spring Boot.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: '../target/classes/static',
    emptyOutDir: true,
  },
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8765',
    },
  },
});
