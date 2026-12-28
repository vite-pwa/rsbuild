import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { CustomPwaAssetResolver } from '@unplugin-pwa/core/context-types'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from './rsbuild-context.ts'
import { promises as fs } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEV_PWA_DUAL_SW_SWITCHER_NAME, DEV_PWA_REGISTER_NAME } from '@unplugin-pwa/core/constants'
import { buildPwaAsset } from './build-pwa-asset'

export function pwaAssetsResolver<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  ctx: RsbuildPWAPluginContext<UserStrategy, T>,
): CustomPwaAssetResolver {
  return async (asset, virtualName) => {
    const base = path.dirname(fileURLToPath(import.meta.url))

    const require = createRequire(import.meta.url)

    const folder = ctx.devEnvironment
      ? '../client/dev/rsbuild'
      : '../client/build'

    const devDir = path.resolve(base, '../client/dev/rsbuild')
    const buildDir = path.resolve(base, '../client/build')
    const registerPath = path.resolve(
      ctx.devEnvironment && virtualName === 'register'
        ? devDir
        : buildDir,
      'register.js',
    )
    const hmrPath = path.resolve(devDir, 'hmr.js')
    const switcherPath = path.resolve(devDir, DEV_PWA_DUAL_SW_SWITCHER_NAME)
    const workboxEsmDetector = require.resolve('@vite-pwa/workbox-window/esm-sw-detector')
    // todo@nestor: there is no way to inject rsbuild hmr
    // const rsbuildClient = path.resolve(path.dirname(require.resolve('@rsbuild/core')), 'client')

    const pwaAlias: Record<string, string> = {
      '@pwa/register': registerPath,
      '@pwa/hmr': hmrPath,
      '@pwa/switcher': switcherPath,
      '@vite-pwa/workbox-window/esm-sw-detector': workboxEsmDetector,
      // '@rsbuild/core/client': rsbuildClient,
    }

    if (asset === 'register-sw') {
      let code = await fs.readFile(path.resolve(base, `${folder}/registerSW.js`), 'utf-8')
      if (ctx.devEnvironment && ctx.hmrRequiresSwitcher) {
        /* code = `import { init } from '@rsbuild/core/client/hmr'

init(
  '2b6b99e2f215a6b3',
  {"path":"/rsbuild-hmr","port":"","host":"","overlay":false,"reconnect":100,"logLevel":"info"},
  "localhost",
  3000,
  "/",
  // dont reload
  false,
  true,
  "info"
)

import '@pwa/switcher'

${code}
` */
        code = `import '@pwa/switcher'
${code}
`
      }

      // console.log('BEFORE: ', code)

      return await buildPwaAsset(code, ctx, pwaAlias)
    }

    const virtualPath = ctx.devEnvironment
      ? virtualName === 'register'
        ? path.resolve(devDir, 'register.js')
        : path.resolve(buildDir, `${virtualName}.js`)
      : path.resolve(buildDir, `${virtualName}.js`)

    let code = await fs.readFile(virtualPath, 'utf-8')

    if (ctx.devEnvironment && ctx.hmrRequiresSwitcher) {
      const prefaceIdx = code.indexOf('export function registerSW(')
      if (prefaceIdx !== -1) {
        const imports = code.slice(0, prefaceIdx)
        const registerSWCode = code.slice(prefaceIdx)
        code = `import { registerDevSW } from '@pwa/hmr'
${imports}

if (import.meta.webpackHot) {
  registerDevSW()
}

${registerSWCode}
`
      }
    }

    // Si los módulos del cliente aún traen specifiers antiguos, normalízalos aquí antes del build
    code = code
      .replaceAll(`'${DEV_PWA_REGISTER_NAME}'`, `'@pwa/register'`)
      .replaceAll(`"${DEV_PWA_REGISTER_NAME}"`, `'@pwa/register'`)
      .replaceAll(`'./hmr.js'`, `'@pwa/hmr'`)
      .replaceAll(`"./hmr.js"`, `'@pwa/hmr'`)
      .replaceAll(`'${DEV_PWA_DUAL_SW_SWITCHER_NAME}'`, `'@pwa/switcher'`)
      .replaceAll(`"${DEV_PWA_DUAL_SW_SWITCHER_NAME}"`, `'@pwa/switcher'`)

    return await buildPwaAsset(code, ctx, pwaAlias)
  }
}
