import type { RsbuildConfig } from '@rsbuild/core';
// import { rspack } from '@rsbuild/core';
import { defineConfig } from '@rsbuild/core';
import { pluginVue } from '@rsbuild/plugin-vue';
import { RsbuildPWA } from '@unplugin-pwa/rsbuild'
import process from 'node:process'

// Docs: https://rsbuild.rs/config/
const config: RsbuildConfig = defineConfig({
  dev: {
    hmr: true,
  },
  // output: {
  //   minify: false,
  // },
  /*tools: {
    rspack: {
      plugins: [new rspack.HotModuleReplacementPlugin()],
    },
  },*/
  source: {
    define: {
      'import.meta.env.PUBLIC_USE_VIRTUAL_SW': JSON.stringify(process.env.USE_VIRTUAL_SW === 'true'),
    },
  },
  plugins: [
    pluginVue(),
    RsbuildPWA({
      // disable: true,
      strategies: 'generate-sw',
      registerType: 'autoUpdate',
      // injectRegister: 'inline',
      // swType: 'classic',
      // injectRegister: 'script',
      swType: 'classic-and-module',
      generateSW: {
        sourcemap: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
      },
      manifest: {
        icons: [
          {
            src: 'pwa-64x64.png',
            sizes: '64x64',
            type: 'image/png',
          },
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      devOptions: {
        enabled: true,
        type: 'classic',
        inspector: 'standalone',
        // suppressWarnings: false,
      },
    })
  ],
});

export default config;
