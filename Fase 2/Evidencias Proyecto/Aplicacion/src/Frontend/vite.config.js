import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig({
  plugins: [
    react(),
    basicSsl(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,wasm}']
      },
      manifest: {
      name: 'Captura Digital Admisión',
      short_name: 'Captura',
      description: 'Registro de prospectos con escaneo de cédula',
      theme_color: '#0033a0'
      }
    })
  ],
  server: {
    https: true,
    proxy: {
      '/api': 'http://localhost:3000'
    }
  }
});
