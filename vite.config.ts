import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget =
    env.VITE_API_TARGET ||
    (mode === 'localdev'
      ? 'http://localhost:8080'
      : 'https://cinescope.up.railway.app');

  const proxyConfig = {
    '/v1': {
      target: apiTarget,
      changeOrigin: true,
      secure: false,
    },
    '/health': {
      target: apiTarget,
      changeOrigin: true,
      secure: false,
    },
  };

  return {
    server: {
      port: 8081,
      proxy: proxyConfig,
    },
    preview: {
      port: 8081,
      proxy: proxyConfig,
    },
  };
});
