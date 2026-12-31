import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(({command}) => {
  const rawCommit = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || '').slice(0, 7);
  const buildStamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 12);
  const APP_BUILD_ID = rawCommit ? `${buildStamp}-${rawCommit}` : buildStamp;

  return {
    define: {
      __APP_BUILD_ID__: JSON.stringify(APP_BUILD_ID),
    },
    plugins: [
      react(),
      tailwindcss(),
      ...(command === 'build'
        ? [
            VitePWA({
              registerType: 'autoUpdate',
              injectRegister: null,
              includeAssets: ['sw-notifications.js', 'logo-sv.png'],
              manifest: {
                id: '/',
                lang: 'vi',
                name: 'Phụng Vụ Vinh Sơn',
                short_name: 'Phụng Vụ VS',
                description:
                  'Phụng Vụ Vinh Sơn — Giờ Kinh Phụng Vụ, Các Bài Đọc Thánh Lễ và Kho Di sản hỗ trợ đa ngôn ngữ và đọc ngoại tuyến.',
                theme_color: '#FBF9F5',
                background_color: '#FBF9F5',
                display: 'standalone',
                start_url: '/',
                scope: '/',
                icons: [
                  {
                    src: '/logo-sv.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'any',
                  },
                  {
                    src: '/logo-sv.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'maskable',
                  },
                ],
              },
              workbox: {
                cacheId: `famvin-${APP_BUILD_ID}`,
                importScripts: ['/sw-notifications.js'],
                cleanupOutdatedCaches: true,
                skipWaiting: true,
                clientsClaim: true,
                navigateFallback: null,
                navigateFallbackDenylist: [/^\/__\/auth/, /^\/login/],
                maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
                globPatterns: ['**/*.{ico,png,svg,jpg,woff,woff2}'],
                globIgnores: [
                  '**/assets/aistudio/**',
                  '**/data/kpv-book/**',
                  '**/data/kpv-book-en/**',
                  '**/data/vincentian-missal/**',
                ],
                runtimeCaching: [
                  {
                    urlPattern: ({ request }) => request.mode === 'navigate',
                    handler: 'NetworkFirst',
                    options: {
                      cacheName: `vincentian-html-network-first-${APP_BUILD_ID}`,
                      networkTimeoutSeconds: 4,
                      expiration: {
                        maxEntries: 10,
                        maxAgeSeconds: 60 * 60 * 24 * 7,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
                  {
                    urlPattern: /\/data\/version\.json/i,
                    handler: 'NetworkFirst',
                    options: {
                      cacheName: `vincentian-version-manifest-${APP_BUILD_ID}`,
                      networkTimeoutSeconds: 4,
                      expiration: {
                        maxEntries: 4,
                        maxAgeSeconds: 60 * 60 * 24 * 7,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
                  {
                    urlPattern: /\/data\/mass-readings\/.*\.json$/i,
                    handler: 'NetworkFirst',
                    options: {
                      cacheName: `mass-readings-json-cache-${APP_BUILD_ID}`,
                      networkTimeoutSeconds: 4,
                      expiration: {
                        maxEntries: 15,
                        maxAgeSeconds: 60 * 60 * 24 * 365,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
                  {
                    urlPattern: /\/data\/liturgy-hours\/.*\.json$/i,
                    handler: 'NetworkFirst',
                    options: {
                      cacheName: `liturgy-hours-json-cache-${APP_BUILD_ID}`,
                      networkTimeoutSeconds: 4,
                      expiration: {
                        maxEntries: 15,
                        maxAgeSeconds: 60 * 60 * 24 * 365,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
                  {
                    urlPattern: /\/data\/global-presence\.json/i,
                    handler: 'NetworkFirst',
                    options: {
                      cacheName: `global-presence-json-cache-${APP_BUILD_ID}`,
                      networkTimeoutSeconds: 4,
                      expiration: {
                        maxEntries: 4,
                        maxAgeSeconds: 60 * 60 * 24 * 30,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
                  {
                    urlPattern: /\/assets\/.*\.(?:js|css)$/i,
                    handler: 'NetworkFirst',
                    options: {
                      cacheName: `app-bundles-network-first-${APP_BUILD_ID}`,
                      networkTimeoutSeconds: 4,
                      expiration: {
                        maxEntries: 80,
                        maxAgeSeconds: 60 * 60 * 24 * 30,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
                  {
                    urlPattern: /\/data\/kpv-book\/.*\.json$/i,
                    handler: 'NetworkFirst',
                    options: {
                      cacheName: `kpv-book-json-cache-${APP_BUILD_ID}`,
                      networkTimeoutSeconds: 4,
                      expiration: {
                        maxEntries: 35,
                        maxAgeSeconds: 60 * 60 * 24 * 365,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
                  {
                    urlPattern: /\/data\/kpv-book-en\/.*\.json$/i,
                    handler: 'NetworkFirst',
                    options: {
                      cacheName: `kpv-book-en-json-cache-${APP_BUILD_ID}`,
                      networkTimeoutSeconds: 4,
                      expiration: {
                        maxEntries: 35,
                        maxAgeSeconds: 60 * 60 * 24 * 365,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
                  {
                    urlPattern: /\/data\/vincentian-missal\/.*\.json$/i,
                    handler: 'NetworkFirst',
                    options: {
                      cacheName: `vincentian-missal-json-cache-${APP_BUILD_ID}`,
                      networkTimeoutSeconds: 4,
                      expiration: {
                        maxEntries: 10,
                        maxAgeSeconds: 60 * 60 * 24 * 365,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
                  {
                    urlPattern: /\/data\/lectionary\/.*\.json$/i,
                    handler: 'NetworkFirst',
                    options: {
                      cacheName: `lectionary-json-cache-${APP_BUILD_ID}`,
                      networkTimeoutSeconds: 4,
                      expiration: {
                        maxEntries: 20,
                        maxAgeSeconds: 60 * 60 * 24 * 365,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 15,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 25,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
          ]
        : []),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('firebase')) return 'firebase-vendor';
              if (id.includes('lucide-react')) return 'icons-vendor';
              if (id.includes('react-dom') || id.includes('/react/')) return 'react-vendor';
              return 'vendor';
            }
            if (
              id.includes('/src/data/saints-biographies-') ||
              id.includes('/src/data/saints-seed') ||
              id.includes('/src/data/heritage-seed') ||
              id.includes('/src/data/vincentian-daily-prayers')
            ) {
              return 'heritage-data';
            }
            if (
              id.includes('/src/data/advent-liturgy-proper') ||
              id.includes('/src/data/roman-vietnam-sanctorale') ||
              id.includes('/src/data/liturgy-seed')
            ) {
              return 'liturgy-data';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
