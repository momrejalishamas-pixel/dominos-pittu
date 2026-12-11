import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import JSZip from 'jszip';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const ACTIVE_PUBLIC_ASSETS = [
  'public/pwa-192x192.png',
  'public/pwa-512x512.png',
  'public/pwa-maskable-512x512.png',
  'public/apple-touch-icon.png',
  'public/assets/aistudio/WhatsApp_Image_2026-11-27_at_12.03.16_AM_ef5c43eb.jpeg',
  'public/assets/aistudio/Background-1__1__ead69498.jpg',
  'public/assets/aistudio/Background-1__2__d8c28870.jpg',
  'public/assets/aistudio/Background-1__3__04503746.jpg',
  'public/assets/aistudio/Background-1__1__34f99afc.jpeg',
];

const ROOT_CONFIG_FILES = [
  'package.json',
  'index.html',
  'vite.config.ts',
  'tsconfig.json',
  'metadata.json',
  'eslint.config.mjs',
  '.env.example',
  'firebase-applet-config.json',
  'firebase-blueprint.json',
  'firestore.rules',
];

async function buildProjectZipArchive(rootDir: string): Promise<void> {
  const outPath = path.resolve(rootDir, 'public/dominos-pittu-full-project.zip');
  const zip = new JSZip();

  for (const rel of ROOT_CONFIG_FILES) {
    const abs = path.resolve(rootDir, rel);
    if (fs.existsSync(abs)) {
      zip.file(rel, fs.readFileSync(abs));
    }
  }

  for (const rel of ACTIVE_PUBLIC_ASSETS) {
    const abs = path.resolve(rootDir, rel);
    if (fs.existsSync(abs)) {
      zip.file(rel, fs.readFileSync(abs));
    }
  }

  const walkDir = (dirAbs: string, relPrefix: string) => {
    if (!fs.existsSync(dirAbs)) return;
    for (const entry of fs.readdirSync(dirAbs, {withFileTypes: true})) {
      const entryAbs = path.join(dirAbs, entry.name);
      const entryRel = path.posix.join(relPrefix, entry.name);
      if (entry.isDirectory()) {
        walkDir(entryAbs, entryRel);
      } else if (entry.isFile()) {
        zip.file(entryRel, fs.readFileSync(entryAbs));
      }
    }
  };
  walkDir(path.resolve(rootDir, 'src'), 'src');

  zip.file(
    'README.md',
    [
      '# DOMINOS PITTU — Match Scoreboard & Tournament Manager',
      '',
      'Complete standalone project source package (React + TypeScript + Vite + Tailwind CSS + PWA).',
      '',
      '## Local Setup & Run',
      '1. Install Node.js 18+',
      '2. Run `npm install`',
      '3. Run `npm run dev` (opens on http://localhost:3000)',
      '4. Run `npm run build` for production bundle (`dist/`)',
    ].join('\n')
  );

  const buf = await zip.generateAsync({type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: {level: 6}});
  fs.writeFileSync(outPath, buf);
}

let zipGeneratedInProcess = false;

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: false,
        useCredentials: true,
        includeAssets: [
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'DOMINOS PITTU — Match Scoreboard & Tournament Manager',
          short_name: 'DominosPittu',
          description:
            'Official 28-tile 4-player Domino Pittu Match Scoreboard, Rules Engine, Tournament Manager, Standings, Career Records, and PDF/Excel Reporting Platform.',
          theme_color: '#0f172a',
          background_color: '#f8fafc',
          display: 'standalone',
          orientation: 'portrait-primary',
          prefer_related_applications: false,
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpeg,jpg,woff,woff2}'],
          globIgnores: [
            '**/dominos-pittu-full-project.zip',
            '**/assets/aistudio/*.pdf',
            '**/assets/aistudio/Screenshot_*',
            '**/assets/aistudio/IMG_*',
          ],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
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
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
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
      {
        name: 'strip-pwa-dev-hmr-ping',
        apply: 'serve',
        transformIndexHtml: {
          order: 'post',
          handler(html: string): string {
            return html.replace(
              /<script id="vite-plugin-pwa:register-dev-sw"[\s\S]*?<\/script>/g,
              ''
            );
          },
        },
      },
      {
        name: 'generate-project-zip-package',
        async buildStart(): Promise<void> {
          if (zipGeneratedInProcess) return;
          zipGeneratedInProcess = true;
          try {
            await buildProjectZipArchive(__dirname);
          } catch {
            zipGeneratedInProcess = false;
          }
        },
      },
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
