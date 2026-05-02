import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt', // do NOT use autoUpdate — it breaks in-flight sessions
      injectRegister: false,   // register manually to control update UX
      manifest: {
        // Reference assets/manifest.template.json and fill in project-specific fields.
        name: '{{APP_NAME}}',
        short_name: '{{APP_SHORT}}',
        start_url: '/?src=pwa',
        scope: '/',
        display: 'standalone',
        background_color: '{{BG_COLOR}}',
        theme_color: '{{THEME_COLOR}}',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
      devOptions: {
        enabled: false, // enable only when debugging SW locally
      },
    }),
  ],
});
