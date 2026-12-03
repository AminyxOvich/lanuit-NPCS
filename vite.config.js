// OWNER: Person 5 only.
import { defineConfig } from 'vite';
import { stateBridgePlugin } from './server/stateBridge.mjs';

export default defineConfig({
  plugins: [stateBridgePlugin()],
  server: { port: 5173, host: '127.0.0.1' },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
