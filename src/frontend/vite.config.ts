import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Without VITE_API_URL the browser talks only to this server, which passes the API requests to the backend.
  // Not "/api": the address of the documentation page, /api-docs, starts with it too.
  server: { proxy: { '/api/v1': 'http://127.0.0.1:8080' } },
});
