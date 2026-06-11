import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/** 从 Monorepo 根目录加载 .env（与 .env.example 中 SERVER_PORT / FRONTEND_PORT 一致） */
const repoRoot = path.resolve(__dirname, '..');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, repoRoot, '');
  const serverPort = Number(env.SERVER_PORT || 8080);
  const frontendPort = Number(env.FRONTEND_PORT || 5173);

  return {
    plugins: [react()],
    envDir: repoRoot,
    envPrefix: 'VITE_',
    /** 部分依赖包在浏览器中引用 Node 风格 global */
    define: {
      global: 'globalThis',
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) {
              if (id.includes('plugins/charts/PivotChartView')) {
                return 'chart-pivot-view';
              }
              if (id.includes('plugins/charts/pivotPlugin')) {
                return 'chart-pivot-plugin';
              }
              return undefined;
            }
            if (id.includes('echarts') || id.includes('zrender')) {
              return 'echarts';
            }
            if (id.includes('@antv/s2')) {
              return 'antv-s2';
            }
            if (id.includes('antd') || id.includes('@ant-design')) {
              return 'antd';
            }
            if (
              id.includes('react-dom')
              || id.includes('react-router')
              || id.includes('/react/')
            ) {
              return 'react-vendor';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      host: true,
      port: frontendPort,
      strictPort: false,
      proxy: {
        '/api': {
          target: `http://127.0.0.1:${serverPort}`,
          changeOrigin: true,
        },
        '/ws-stomp': {
          target: `http://127.0.0.1:${serverPort}`,
          changeOrigin: true,
          ws: true,
        },
        '/ws': {
          target: `http://127.0.0.1:${serverPort}`,
          changeOrigin: true,
          ws: true,
        },
      },
    },
  };
});
