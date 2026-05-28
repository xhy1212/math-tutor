/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// 手写 .env 解析（避免 loadEnv 的 prefix 限制）
function loadDotEnv() {
  const env: Record<string, string> = {};
  try {
    const content = readFileSync(resolve(__dirname, '.env'), 'utf-8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      env[trimmed.slice(0, eqIdx).trim()] = trimmed.slice(eqIdx + 1).trim();
    }
  } catch { /* .env 不存在就用空 */ }
  return env;
}

const env = loadDotEnv();

export default defineConfig(() => {
  const DS_KEY = env.DEEPSEEK_API_KEY || '';
  const DS_URL = env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';
  const MIMO_KEY = env.MIMO_API_KEY || '';
  const MIMO_URL = env.MIMO_BASE_URL || 'https://api.xiaomimimo.com/v1';

  return {
    plugins: [react()],
    // 构建时注入 API 密钥（.env 文件已 gitignored，密钥不会泄漏到源码仓库）
    // APK 构建时从 .env 读取注入，开发环境 Vite 代理处理
    define: {
      'import.meta.env.VITE_DEEPSEEK_KEY': JSON.stringify(DS_KEY),
      'import.meta.env.VITE_DEEPSEEK_URL': JSON.stringify(DS_URL),
      'import.meta.env.VITE_MIMO_KEY': JSON.stringify(MIMO_KEY),
      'import.meta.env.VITE_MIMO_URL': JSON.stringify(MIMO_URL),
    },
    optimizeDeps: {
      exclude: ['pdfjs-dist'],
    },
    build: {
      target: 'esnext',
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: [],
    },
    server: {
      host: 'localhost',
      port: 5173,
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
      },
      proxy: {
        '/api/deepseek': {
          target: DS_URL,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/deepseek/, ''),
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => {
              proxyReq.setHeader('Authorization', `Bearer ${DS_KEY}`);
            });
          },
        },
        '/api/mimo': {
          target: MIMO_URL,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/mimo/, ''),
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => {
              proxyReq.setHeader('Authorization', `Bearer ${MIMO_KEY}`);
            });
          },
        },
      },
    },
  };
});
