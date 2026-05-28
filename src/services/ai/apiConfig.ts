// ============================================================
// API 配置 — 开发走 Vite 代理，APK 使用构建时注入的密钥
// ============================================================

const DEV_PROXY = {
  deepseek: '/api/deepseek',
  mimo: '/api/mimo',
};

declare global {
  interface ImportMetaEnv {
    VITE_DEEPSEEK_KEY?: string;
    VITE_DEEPSEEK_URL?: string;
    VITE_MIMO_KEY?: string;
    VITE_MIMO_URL?: string;
  }
  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}

// 构建时由 vite.config.ts 的 define 注入
const BUILD_KEY = {
  deepseek: import.meta.env.VITE_DEEPSEEK_KEY || '',
  deepseekUrl: import.meta.env.VITE_DEEPSEEK_URL || 'https://api.deepseek.com',
  mimo: import.meta.env.VITE_MIMO_KEY || '',
  mimoUrl: import.meta.env.VITE_MIMO_URL || 'https://api.xiaomimimo.com/v1',
};

// 检测：Capacitor 原生 App 还是 Vite 开发环境
const isCapacitor = typeof window !== 'undefined' && !!(window as any).Capacitor?.isNativePlatform?.();
// 只有 Vite 开发环境才有代理
const USE_PROXY = !isCapacitor && typeof window !== 'undefined' && window.location.hostname === 'localhost';

export function getDeepSeekBase() {
  return USE_PROXY ? DEV_PROXY.deepseek : BUILD_KEY.deepseekUrl;
}

export function getMiMoBase() {
  return USE_PROXY ? DEV_PROXY.mimo : BUILD_KEY.mimoUrl;
}

// APK 直连密钥（构建时注入，.env 已 gitignored 不提交到仓库）
export const DIRECT_KEYS = {
  deepseek: BUILD_KEY.deepseek,
  mimo: BUILD_KEY.mimo,
};
