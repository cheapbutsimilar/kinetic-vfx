import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base './' 로 두어 GitHub Pages(서브 경로)와 Vercel(루트) 모두에서 그대로 동작한다.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  // 첫 AI 워커 요청으로 개발 서버가 페이지 전체를 다시 로드하지 않게 한다.
  optimizeDeps: { include: ['onnxruntime-web/wasm'] },
  build: { target: 'es2022', sourcemap: false },
  server: { port: 5183, strictPort: true },
});
