import type { NormalizedConfig, RsbuildInstance } from '@rsbuild/core'
import type { VitePWAOptions, VitePWAStrategy } from '@unplugin-pwa/core'
import type { ConfigurePWAOptions, PWAPluginContext } from '@unplugin-pwa/core/context-types'
import type { SWType } from '@vite-pwa/workbox-build/types'
import { createPWAContext } from '@unplugin-pwa/core/context'
import { injectManifestSWAtPublicDir } from './inject-manifest-hook.ts'
import { pwaAssetsResolver } from './pwa-assets-resolver.ts'

export type ServiceWorkerAssetNormalizer = (
  hook: 'resolveId' | 'load',
  depType: 'sw' | 'sw-dep',
  id: string,
) => [normalizedId: string, assetName: string] // TODO: remove pair we only need an id (every impl. returning the same pair)

export type ConfigurePWAOptionsFn = (
  forClient: boolean,
  config: NormalizedConfig,
) => ConfigurePWAOptions | undefined | Promise<ConfigurePWAOptions | undefined>

export type RsbuildPWAPluginContext<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
> = PWAPluginContext<'rspack', UserStrategy, T> & {
  /**
   * The resolved Rsbuild configuration for the client build.
   */
  rsbuildConfig: NormalizedConfig
  /**
   * Root path of the Rsbuild project.
   */
  rootPath: string
  /**
   * Optional Rsbuild API / instance reference if needed.
   */
  rsbuildApi?: RsbuildInstance
  /**
   * This hook will be called when configuring the PWA options in the Rsbuild plugin.
   */
  configurePWAOptions?: ConfigurePWAOptionsFn
  /**
   * Whether multi-environment / environment API mode is enabled.
   */
  envApi: boolean
  /**
   * Hook called when resolving the service worker in dev mode.
   */
  normalizeDevServiceWorkerId?: ServiceWorkerAssetNormalizer
}

export function createRsbuildPWAContext<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  envApi: boolean,
  userOptions: Partial<VitePWAOptions<UserStrategy, T>> = {},
): RsbuildPWAPluginContext<UserStrategy, T> {
  const ctx = Object.assign(
    createPWAContext('rspack', userOptions) as RsbuildPWAPluginContext<UserStrategy, T>,
    {
      rspackConfig: undefined!,
      rootPath: undefined!,
      envApi,
    },
  )

  ctx.injectManifestSWAtPublicDir = injectManifestSWAtPublicDir(ctx)
  ctx.customPwaAssetResolver = pwaAssetsResolver(ctx)

  return ctx
}
