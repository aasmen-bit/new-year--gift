import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Относительные пути: сборку можно положить в любую папку хостинга.
// Кадры кошки встраиваются в код, чтобы однофайловая сборка тоже работала.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { assetsInlineLimit: (file) => (file.endsWith('.png') ? true : undefined) },
});
