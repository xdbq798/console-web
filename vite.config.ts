import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // 读取当前模式对应的 env 文件（.env / .env.development / .env.test ...）
  const env = loadEnv(mode, process.cwd(), '');

  // 开发代理目标：来自 VITE_PROXY_TARGET（.env.development），默认对齐后端 .env.dev
  const proxyTarget = env.VITE_PROXY_TARGET || 'http://localhost:8000';

  // 本地 HTTPS：与后端共用 console-api/certs 下的自签证书（scripts/gen-dev-cert.sh 生成）。
  // 证书不存在时回退为 HTTP，避免在未生成证书的机器上直接报错。
  const certDir = fileURLToPath(
    new URL('../console-api/certs', import.meta.url)
  );
  const certFile = `${certDir}/localhost.pem`;
  const keyFile = `${certDir}/localhost-key.pem`;
  const useHttps = existsSync(certFile) && existsSync(keyFile);
  const https = useHttps
    ? { cert: readFileSync(certFile), key: readFileSync(keyFile) }
    : undefined;

  return {
    plugins: [tailwindcss(), react()],
    optimizeDeps: {
      include: ['@js-preview/excel']
    },
    build: {
      rollupOptions: {
        input: {
          main: fileURLToPath(new URL('./index.html', import.meta.url)),
          excelPreview: fileURLToPath(
            new URL('./excel-preview.html', import.meta.url)
          )
        },
        output: {
          manualChunks(id) {
            // Rollup CJS 互操作助手（commonjsHelpers，\0 虚拟模块）被 react-dom 与
            // antd 生态共同使用；若随 antd-vendor 打包，react-vendor 会反向依赖
            // antd-vendor 形成循环，加载时 antd-vendor 在 React 求值完成前执行，
            // 触发 "Cannot read properties of undefined (reading 'useLayoutEffect')"。
            // 独立成共享 chunk 打断循环，两个 vendor 均单向依赖它。
            if (id.includes('commonjsHelpers')) return 'vendor-helpers';
            if (!id.includes('/node_modules/')) return undefined;
            // 兼容 pnpm 路径：取最后一个 node_modules/ 之后的部分，还原真实包名
            const rest = id.slice(id.lastIndexOf('/node_modules/') + 14);
            const segments = rest.split('/');
            const pkg = segments[0].startsWith('@')
              ? `${segments[0]}/${segments[1]}`
              : segments[0];
            // React 运行时：变动频率最低，独立分包保证业务发版不击穿缓存
            if (
              [
                'react',
                'react-dom',
                'react-router',
                'react-router-dom',
                'scheduler',
                'react-is'
              ].includes(pkg)
            )
              return 'react-vendor';
            // antd 生态：antd 及其底层依赖（@rc-component/*、rc-*、图标、dayjs）
            // 注意：@ant-design/x-markdown 被 Chat 页懒加载使用，排除在外避免提前加载
            if (
              pkg === 'antd' ||
              pkg === 'dayjs' ||
              (pkg.startsWith('@ant-design/') &&
                pkg !== '@ant-design/x-markdown') ||
              pkg.startsWith('@rc-component/') ||
              pkg.startsWith('rc-')
            )
              return 'antd-vendor';
            return undefined;
          }
        }
      }
    },
    resolve: {
      alias: {
        '@': '/src'
      }
    },
    server: {
      https,
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: false,
          // 自签证书（本地 HTTPS 联调）：代理层跳过证书校验；对 http 目标该配置无影响
          secure: false
          // rewrite: path => path.replace(/^\/api/, '')
        },
        // WebSocket（Socket.IO）：必须开启 ws 透传
        '/socket.io': {
          target: proxyTarget,
          changeOrigin: false,
          secure: false,
          ws: true
        }
      }
    }
  };
});
