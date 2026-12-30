import type { NormalizedConfig, NormalizedEnvironmentConfig, RsbuildInstance } from '@rsbuild/core'
import type { VitePWAOptions, VitePWAStrategy } from '@unplugin-pwa/core'
import type { ConfigurePWAOptions, PWAPluginContext } from '@unplugin-pwa/core/context-types'
import type { SWType } from '@vite-pwa/workbox-build/types'
import { createRsbuildPWAContext } from '@unplugin-pwa/core/context'
import { injectManifestSWAtPublicDir } from './inject-manifest-hook.ts'
import { pwaAssetsResolver } from './pwa-assets-resolver.ts'

export type Environments = Record<string, NormalizedEnvironmentConfig>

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
> = PWAPluginContext<'rsbuild', UserStrategy, T> & {
  /**
   * The name of the client environment, the `resolveEnvironments` will resolve the name searching the environment with target set to `web`.
   *
   * Nuxt integration uses `client` .
   */
  clientEnvName?: keyof Environments
  /**
   * The name of the server environment, the `resolveEnvironments` will resolve the name searching the environment with target set to `node`.
   *
   * Nuxt integration uses `ssr` .
   *
   * @default node
   */
  serverEnvName?: keyof Environments
  /**
   * Resolves the Rsbuild environments.
   * @param environments The Rsbuild environments to resolve.
   */
  resolveEnvironments: (environments: Environments) => void
  /**
   * Check if the current environment name is a client environment.
   * @param name The environment name to check.
   * @returns True if the environment is a client environment, false otherwise.
   */
  isClientEnvironment: (name: string) => boolean
  /**
   * Check if the current environment has the node (SSR) configured.
   * @return True if the environment has node configured, false otherwise.
   */
  hasServerEnvironment: () => boolean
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
   * True when both a client (`web`) and a server (`node`) environment are configured.
   */
  clientAndServer: boolean
  /**
   * Hook called when resolving the service worker in dev mode.
   */
  normalizeDevServiceWorkerId?: ServiceWorkerAssetNormalizer
  /**
   * The Rsbuild compilation object, if available.
   */
  compilation?: import('@rspack/core').Compilation
  /**
   * True if the PWA is disabled o dev options not enabled.
   *
   * This will emit virtual modules stubs instead of the real modules.
   */
  virtualModulesDisabled: boolean
}

export function createPWAContext<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  userOptions: Partial<VitePWAOptions<UserStrategy, T>> = {},
): RsbuildPWAPluginContext<UserStrategy, T> {
  let hasServer = false
  const ctx = Object.assign(
    createRsbuildPWAContext(userOptions) as RsbuildPWAPluginContext<UserStrategy, T>,
    {
      rsbuildConfig: undefined!,
      rootPath: undefined!,
      envApi: false,
      clientEnvName: 'web',
      virtualModulesDisabled: false,
    },
  )

  ctx.resolveEnvironments = (environments) => {
    const entries = Object.entries(environments)
    const client = entries.find(([, env]) => env.output.target === 'web')
    const server = entries.find(([, env]) => env.output.target === 'node')
    hasServer = !!server

    ctx.clientEnvName = client?.[0] ?? 'web'
    ctx.clientAndServer = !!client && hasServer
    ctx.serverEnvName = server?.[0]
  }

  ctx.isClientEnvironment = name => ctx.clientEnvName === name
  ctx.hasServerEnvironment = () => hasServer
  ctx.injectManifestSWAtPublicDir = injectManifestSWAtPublicDir(ctx)
  ctx.customPwaAssetResolver = pwaAssetsResolver(ctx)

  return ctx
}
