<p align='center'>
    <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/vite-pwa/.github/main/rsbuild-hero-dark.svg" />
        <img src="https://raw.githubusercontent.com/vite-pwa/.github/main/rsbuild-hero.svg" alt="@vite-pwa/rsbuild - Zero-config PWA for Rsbuild">
    </picture>
</p>

<h1 align='center'>
Zero-config PWA for Rsbuild
</h1>

<p align='center'>
<a href='https://npmx.dev/package/@unplugin-pwa/rsbuild' target="__blank">
<img src='https://img.shields.io/npm/v/@unplugin-pwa/rsbuild?color=33A6B8&label=' alt="NPM version">
</a>
<a href="https://npmx.dev/package/@unplugin-pwa/rsbuild" target="__blank">
    <img alt="NPM Downloads" src="https://img.shields.io/npm/dm/@unplugin-pwa/rsbuild?color=476582&label=">
</a>
<a href="https://unplugin-pwa.netlify.app/frameworks/rsbuild" target="__blank">
    <img src="https://img.shields.io/static/v1?label=&message=docs%20%26%20guides&color=2e859c" alt="Docs & Guides">
</a>
<br>
<a href="https://github.com/vite-pwa/rsbuild" target="__blank">
<img alt="GitHub stars" src="https://img.shields.io/github/stars/vite-pwa/rsbuild?style=social">
</a>
</p>

<br>

<p align="center">
  <a href="https://cdn.jsdelivr.net/gh/antfu/static/sponsors.svg">
    <img src='https://cdn.jsdelivr.net/gh/antfu/static/sponsors.svg' alt="Anthony Fu SVG sponsors image"/>
  </a>
</p>

## 🚀 Features

- 📖 [**Documentation & guides**](https://unplugin-pwa.netlify.app/)
- 👌 **Zero-Config**: sensible built-in default configs for common use cases
- 🔩 **Extensible**: expose the full ability to customize the behavior of the plugin
- 🦾 **Type Strong**: written in [TypeScript](https://www.typescriptlang.org/)
- 🔌 **Offline Support**: generate service worker with offline support (via Workbox)
- ⚡ **Fully tree shakable**: client virtual modules are strictly optimized for Dead Code Elimination.
- 📄 **Web Manifest**: auto-inject Web App Manifest and PWA assets seamlessly.
- 💬 **Prompt for new content**: built-in support for Vanilla JavaScript, Vue 3, React, Svelte, SolidJS and Preact
- ⚙️ **Stale-while-revalidate**: automatic reload when new content is available
- ✨ **Static assets handling**: configure static assets for offline support
- 🐞 **Development Support**: debug your custom service worker logic as you develop your application
- 🔍 **Inspector**: visually inspect your resolved configuration, web manifest and service worker during development, via middleware or [DevFrame](https://github.com/devframes/devframe)
- 🧩 **Modular**: use the ready-to-use plugins or compose your own integration from the building blocks in `@unplugin-pwa/core` and `@unplugin-pwa/vite`
- 📦 **Universal Bundlers**: native integration with Vite, Rolldown, Webpack (WIP), Rspack (WIP), and Rsbuild (WIP).
- 🛠️ **Meta-Frameworks**: seamless integration with [îles](https://github.com/ElMassimo/iles), [SvelteKit](https://github.com/sveltejs/kit), [VitePress](https://github.com/vuejs/vitepress), [Astro](https://github.com/withastro/astro), [Nuxt 3/4/5](https://github.com/nuxt/nuxt), [React Router](https://github.com/remix-run/react-router/), [TanStack](https://github.com/TanStack), [Rsbuild](https://github.com/web-infra-dev/rsbuild) (WIP) and [Next](https://github.com/vercel/next.js/) (WIP).
- 💥 **PWA Assets Generator**: generate all the PWA assets from a single command and a single source image
- 🚀 **PWA Assets Integration**: serving, generating and injecting PWA Assets on the fly in your application


## 📦 Install

> `@unplugin-pwa/rsbuild` requires Rsbuild 2.3.4 or above and Node 22.14.0 or above.

```bash
npm i @unplugin-pwa/rsbuild -D

# yarn
yarn add @unplugin-pwa/rsbuild -D

# pnpm
pnpm add @unplugin-pwa/rsbuild -D
```

## 🦄 Usage

Read the [📖 documentation](https://unplugin-pwa.netlify.app/frameworks/rsbuild) for a complete guide on how to configure and use this plugin.

## 👀 Full config

Check out the type declaration [src/types.ts](https://github.com/vite-pwa/rsbuild/blob/main/src/types.ts) and the following links for more details.

- [Web app manifests](https://developer.mozilla.org/en-US/docs/Web/Manifest)
- [Vite PWA Workbox](https://unplugin-pwa.netlify.app/vite-pwa-workbox/)

## 📄 License

[MIT](./LICENSE) License &copy; 2026-PRESENT [Anthony Fu](https://github.com/antfu)
