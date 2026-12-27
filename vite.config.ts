import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const LMS_TARGET = process.env.VITE_LMS_TARGET || 'https://lms14.tvu.ac.ir';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/lms': {
        target: LMS_TARGET,
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/lms/, ''),
        cookieDomainRewrite: '',
        cookiePathRewrite: {
          '*': '/',
        },
        configure: (proxy) => {
          proxy.on('proxyRes', (proxyRes) => {
            const location = proxyRes.headers['location'];
            if (typeof location === 'string') {
              try {
                const parsed = new URL(location, LMS_TARGET);
                if (parsed.origin === new URL(LMS_TARGET).origin) {
                  const normalizedPath = parsed.pathname.replace(/\/\.\//g, '/');
                  proxyRes.headers['location'] = `/lms${normalizedPath}${parsed.search}${parsed.hash}`;
                }
              } catch {
                // Leave relative/unparseable Location headers unchanged
              }
            }
          });
        },
      },
    },
  },
});
