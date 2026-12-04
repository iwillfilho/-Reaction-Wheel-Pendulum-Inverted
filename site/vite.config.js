import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const page = n => resolve(import.meta.dirname, n);
export default defineConfig({
  server: { port: 5173, open: false },
  preview: { port: 4173 },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        inicio: page('index.html'),
        simulacao: page('simulacao.html'),
        bancada: page('bancada.html'),
        ensaios: page('ensaios.html'),
        modelagem: page('modelagem.html'),
        cad: page('cad.html'),
        montagem: page('montagem.html'),
        materiais: page('materiais.html'),
      },
    },
  },
});
