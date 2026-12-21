import { defineConfig } from 'vitest/config';
import pyodideAssets from 'crypto-lab-hidden-bit/vite-pyodide';
import pythonKit from 'crypto-lab-hidden-bit/vite-python-kit';

export default defineConfig({
  base: '/crypto-lab-log-forge/',
  build: { target: 'es2022' },
  worker: { format: 'es' as const },
  // The Challenge runs Python inside the page and offers the same games as a download.
  plugins: [
    pyodideAssets(),
    pythonKit({ directory: 'python', fileName: 'log-forge-python-kit.zip', prefix: 'log-forge-python-kit' }),
  ],
  test: { include: ['src/**/*.test.ts'], testTimeout: 30000 },
});
