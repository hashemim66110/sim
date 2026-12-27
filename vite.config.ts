import { defineConfig, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const DEFAULT_LMS_TARGET = process.env.VITE_LMS_TARGET || 'https://lms14.tvu.ac.ir';
const LMS_SERVER_IDS = Array.from({ length: 15 }, (_, i) => `lms${11 + i}`);

function createLmsProxy(target: string, prefix: string): ProxyOptions {
  const targetOrigin = new URL(target).origin;
  return {
    target,
    changeOrigin: true,
    secure: true,
    rewrite: (path) => path.replace(new RegExp(`^${prefix}`), ''),
    cookieDomainRewrite: '',
    cookiePathRewrite: {
      '*': `${prefix}/`,
    },
    configure: (proxy) => {
      proxy.on('proxyRes', (proxyRes) => {
        const location = proxyRes.headers['location'];
        if (typeof location === 'string') {
          try {
            const parsed = new URL(location, target);
            if (parsed.origin === targetOrigin) {
              const normalizedPath = parsed.pathname.replace(/\/\.\//g, '/');
              proxyRes.headers['location'] = `${prefix}${normalizedPath}${parsed.search}${parsed.hash}`;
            }
          } catch {
            // Leave relative/unparseable Location headers unchanged
          }
        }
      });
    },
  };
}

const lmsProxies: Record<string, ProxyOptions> = {};
for (const serverId of LMS_SERVER_IDS) {
  lmsProxies[`/lms/${serverId}`] = createLmsProxy(
    `https://${serverId}.tvu.ac.ir`,
    `/lms/${serverId}`
  );
}
lmsProxies['/lms'] = createLmsProxy(DEFAULT_LMS_TARGET, '/lms');

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: lmsProxies,
  },
});
