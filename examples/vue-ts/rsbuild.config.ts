import type { RsbuildConfig } from '@rsbuild/core';
// import { rspack } from '@rsbuild/core';
import { defineConfig } from '@rsbuild/core';
import { pluginVue } from '@rsbuild/plugin-vue';
import { VitePWA } from '@unplugin-pwa/rsbuild'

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
  plugins: [
    pluginVue(),
    VitePWA({
      // disable: true,
      strategies: 'generate-sw',
      registerType: 'autoUpdate',
      // injectRegister: 'inline',
      // swType: 'classic',
      // injectRegister: 'script',
      swType: 'classic-and-module',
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
