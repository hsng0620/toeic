import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import { APPS, type AppDef } from './src/apps.ts';

// 같은 코드로 앱 두 개를 만든다 (src/apps.ts)
//  - 회독 TOEIC: `vite` / `vite build`                → dist/        (https://<user>.github.io/toeic/)
//  - 회독 영단어: `vite --mode voca` / `vite build --mode voca` → dist/voca/ (https://<user>.github.io/toeic/voca/)
// GitHub Pages 주소가 https://<user>.github.io/<repo>/ 이므로 기본 경로는 '/<repo>/'.
// 다른 경로에 올릴 때는 BASE_PATH 환경변수로 바꾼다. (예: BASE_PATH=/ npm run build)
const root = process.env.BASE_PATH ?? '/toeic/';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** index.html의 {{APP_NAME}} 같은 자리에 앱 정보를 넣는다 */
function appHtml(app: AppDef): Plugin {
  return {
    name: 'app-html',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        html
          .replaceAll('{{APP_ID}}', app.id)
          .replaceAll('{{APP_NAME}}', app.name)
          .replaceAll('{{APP_DESCRIPTION}}', app.description),
    },
  };
}

export default defineConfig(({ mode }) => {
  const app = mode === 'voca' ? APPS.voca : APPS.toeic;
  const base = root + app.subPath;
  // 기본 경로 아래에 다른 앱이 있으면, 이 앱의 서비스 워커가 그 앱의 페이지를 가로채지 않게 한다
  const otherApps = Object.values(APPS).filter((a) => a.subPath && a.id !== app.id);

  return {
    base,
    publicDir: app.publicDir,
    define: { __APP_ID__: JSON.stringify(app.id) },
    build: {
      // 회독 TOEIC을 먼저 빌드한 뒤(dist/를 비움) 회독 영단어를 dist/voca/에 빌드한다
      outDir: app.subPath ? `dist/${app.subPath}` : 'dist',
      emptyOutDir: true,
    },
    plugins: [
      react(),
      appHtml(app),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
        manifest: {
          name: app.name,
          short_name: app.name,
          description: app.description,
          lang: 'ko',
          start_url: '.',
          scope: '.',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#f5f6f8',
          theme_color: app.themeColor,
          icons: [
            { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // 단어 데이터와 한글 폰트까지 모두 미리 저장해서 오프라인에서도 동작
          globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
          // 다른 앱 폴더(dist/voca/)는 그 앱의 서비스 워커가 맡는다
          globIgnores: otherApps.map((a) => `${a.subPath}**`),
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallback: 'index.html',
          navigateFallbackDenylist: otherApps.map((a) => new RegExp(`^${escapeRe(root + a.subPath)}`)),
        },
      }),
    ],
    test: {
      include: ['src/**/*.test.ts'],
    },
  };
});
