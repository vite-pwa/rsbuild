import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'
import { preparePWAContextDefaults } from '../helpers.ts'

/**
 * Main plugin to set up the PWA context and prepare the environment.
 * @param ctx The Rsbuild PWA context containing configuration and state for the PWA context.
 */
export function MainPlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>): RsbuildPlugin {
  return {
    name: 'unplugin-pwa:rsbuild:main',
    enforce: 'pre',
    setup(api) {
      ctx.isPreview = api.context.action === 'preview'
      ctx.devEnvironment = api.context.action === 'dev'
      api.onBeforeCreateCompiler(async () => {
        const normalized = api.getNormalizedConfig()
        ctx.resolveEnvironments(normalized.environments)
        ctx.rootPath = api.context.rootPath
        ctx.rsbuildConfig = normalized

        const clientEnvName = ctx.clientEnvName
        if (!clientEnvName) {
          // todo: warn, no web environment found
          return
        }

        const output = normalized.environments[clientEnvName].output
        await preparePWAContextDefaults(true, output, ctx, ctx.rootPath)
      })
    },
  }
}
