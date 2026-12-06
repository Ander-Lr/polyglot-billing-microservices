import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo, Vite reenvía todas las peticiones /api al API Gateway.
// Así el navegador solo habla con un origen y el frontend consume
// exclusivamente los endpoints publicados por el gateway.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const gateway = env.GATEWAY_URL || 'http://localhost:3000';

  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': { target: gateway, changeOrigin: true },
      },
    },
  };
});
