import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from './rsbuild-context.ts'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRsbuild, rspack } from '@rsbuild/core'
import { INSPECTOR_BASE_PATH_API } from '@unplugin-pwa/core/constants'
import { detectRsbuildVersion } from '@vite-pwa/workbox-build/build/rsbuild/utils'
import { resolveSWNames } from '@vite-pwa/workbox-build/utils/resolve-sw-names'
import { getMajor, getMinor } from 'verkit'

export function resolvePwaDefines<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>): Record<string, string> {
  const { filename = 'sw.js' } = ctx.consumerOptions
  const {
    strategy,
    scope,
    buildBase,
    base: useBase,
    buildSW,
    injectManifest,
    updateViaCache,
  } = ctx.resolvedOptions
  const useGenerateSW = strategy === 'generate-sw'

  const {
    swDestPath,
    classicSWDestPath,
    moduleSWDestPath,
  } = resolveSWNames(
    filename,
    strategy === 'generate-sw'
      ? ''
      : strategy === 'build-sw'
        ? buildSW!.swSrc!
        : injectManifest!.swSrc!,
    useGenerateSW,
  )

  let swType: 'classic' | 'module' = 'classic'
  if (ctx.devEnvironment) {
    if (ctx.resolvedOptions.devOptions?.type === 'module') {
      swType = 'module'
    }
  }
  else if (ctx.resolvedOptions.swType === 'module') {
    swType = 'module'
  }

  const devEnabled = ctx.resolvedOptions.devOptions?.enabled === true
  const base = ctx.devEnvironment ? useBase : buildBase
  const version = detectRsbuildVersion()
  const major = version
    ? getMajor(version)
    : 0
  const rsbuildHooksEnabled = major > 2 || (!!version && major === 2 && getMinor(version) >= 4)
  return {
    'import.meta.PWA_ESM_FALLBACK_SW': JSON.stringify(ctx.resolvedOptions.swType === 'classic-and-module'),
    'import.meta.PWA_SELF_DESTROYING_SW': JSON.stringify(ctx.strategy === 'self-destroy-sw'),
    'import.meta.PWA_SW_URL': JSON.stringify(`${base}${swDestPath}`),
    'import.meta.PWA_SW_CLASSIC_URL': JSON.stringify(`${base}${classicSWDestPath}`),
    'import.meta.PWA_SW_MODULE_URL': JSON.stringify(`${base}${moduleSWDestPath}`),
    'import.meta.PWA_SW_SCOPE': JSON.stringify(scope),
    'import.meta.PWA_SW_TYPE': JSON.stringify(swType),
    'import.meta.PWA_SW_UPDATE_VIA_CACHE': JSON.stringify(updateViaCache),
    'import.meta.PWA_DEV_SERVER': JSON.stringify(ctx.devEnvironment),
    'import.meta.PWA_DEV_SW_INFO_URL': JSON.stringify(`${INSPECTOR_BASE_PATH_API}/dev-sw`),
    // HMR
    'import.meta.PWA_SW_AUTO_UPDATE': JSON.stringify(ctx.resolvedOptions.registerType === 'autoUpdate'),
    'import.meta.PWA_DEV_ENABLED': JSON.stringify(devEnabled),
    'import.meta.PWA_DEV_UI_ENABLED': JSON.stringify(devEnabled && ctx.resolvedOptions.devOptions?.enableUISwitcher === true),
    'import.meta.PWA_DEV_CURRENT_SW_TYPE': JSON.stringify(ctx.dev.options!.swType),
    'import.meta.PWA_DEV_ENABLE_RSBUILD_HOOKS': JSON.stringify(rsbuildHooksEnabled),
  }
}
/**
 * This module will build `registerSW` or any virtual module.
 */
export async function buildPwaAsset<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  code: string,
  ctx: RsbuildPWAPluginContext<UserStrategy, T>,
  alias?: import('@rsbuild/core').ResolveConfig['alias'],
): Promise<string> {
  const define = resolvePwaDefines(ctx)
  const { strategy } = ctx.resolvedOptions

  let mode: string | undefined | null
  if (strategy === 'generate-sw') {
    mode = ctx.resolvedOptions.generateSW?.mode
  }
  else if (strategy === 'build-sw') {
    mode = ctx.resolvedOptions.buildSW?.mode
  }
  else if (strategy === 'inject-manifest') {
    mode = ctx.resolvedOptions.injectManifest?.mode
  }

  const isDevMode = ctx.devEnvironment || mode === 'development'
  const rsbuildMode: 'development' | 'production' = isDevMode ? 'development' : 'production'

  define['process.env.NODE_ENV'] = JSON.stringify(isDevMode ? 'development' : 'production')
  define['import.meta.webpackHot'] = JSON.stringify(true)

  return await buildPwaAssetWithRsbuild(
    code,
    rsbuildMode,
    define,
    ctx.devEnvironment,
    ctx.resolvedOptions.minify!,
    alias,
  )
}

async function buildPwaAssetWithRsbuild(
  code: string,
  mode: 'development' | 'production',
  define: Record<string, string>,
  isDev: boolean,
  minify: boolean,
  alias?: import('@rsbuild/core').ResolveConfig['alias'],
): Promise<string> {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'unplugin-pwa-asset-'))
  const entryPath = path.join(tempRoot, 'asset.js')
  const outDir = path.join(tempRoot, 'dist')

  try {
    const instance = await createRsbuild({
      config: {
        dev: isDev
          ? {
              hmr: false,
              liveReload: false,
            }
          : undefined,
        mode: isDev ? 'development' : mode,
        logLevel: 'warn',
        server: { publicDir: false },
        output: { cleanDistPath: false },
        environments: {
          web: {
            resolve: { alias },
            source: {
              define,
              entry: { asset: entryPath },
            },
            splitChunks: false,
            // plugins: [
            //   createExternalBareImportsPlugin(),
            // ],
            output: {
              overrideBrowserslist: ['baseline newly available'],
              module: true,
              minify: isDev ? false : minify,
              target: 'web',
              cleanDistPath: false,
              distPath: { root: outDir, js: '' },
              assetPrefix: './',
              filename: {
                js: 'asset.js',
              },
            },
            tools: {
              htmlPlugin: false,
              rspack: {
                optimization: { nodeEnv: false, sideEffects: false },
                plugins: [
                  new rspack.experiments.VirtualModulesPlugin({
                    [entryPath]: code,
                  }),
                ],
                output: {
                  library: { type: 'modern-module' },
                },
              },
            },
          },
        },
      },
    })

    const result = await instance.build()
    await result.close()

    return await fs.readFile(path.join(outDir, 'asset.js'), 'utf-8')
  }
  finally {
    await fs.rm(tempRoot, { recursive: true, force: true })
  }
}
