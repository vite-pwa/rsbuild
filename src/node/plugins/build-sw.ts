import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'
import { prepareSwBuild } from '../dev/prepare-sw-build.ts'
import { finalizeRsbuildStrategyOptions } from '../helpers.ts'

type RspackCompiler = import('@rspack/core').Compiler
type RspackCompilation = import('@rspack/core').Compilation

function shouldGenerateSW<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>): boolean {
  return ctx.devEnvironment
    ? !ctx.resolvedOptions.disable && ctx.resolvedOptions.devOptions?.enabled === true
    : !ctx.resolvedOptions.disable
}

function toError(error: unknown): Error {
  return error instanceof Error
    ? error
    : new Error(String(error))
}

function createRspackBuildPlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>) {
  const seen = new WeakSet<RspackCompilation>()

  return {
    name: 'unplugin-pwa:rspack:build-sw',
    apply(compiler: RspackCompiler) {
      compiler.hooks.afterEmit.tapPromise(
        'unplugin-pwa:rspack:build-sw',
        async (compilation: RspackCompilation) => {
          ctx.compilation = compilation

          if (seen.has(compilation) || !shouldGenerateSW(ctx)) {
            return
          }
          seen.add(compilation)

          try {
            finalizeRsbuildStrategyOptions(ctx, compilation)

            if (ctx.devEnvironment) {
              await prepareSwBuild(ctx)
            }
            else {
              await ctx.runBuild()
            }
          }
          catch (error: unknown) {
            compilation.errors.push(toError(error))
          }
        },
      )
    },
  }
}

export function BuildSWPlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>): RsbuildPlugin {
  return {
    name: 'unplugin-pwa:rsbuild:build-sw',
    enforce: 'post',
    setup(api) {
      if (api.context.action === 'preview') {
        return
      }

      api.modifyRspackConfig((rspackConfig, { isServer, environment }) => {
        if (isServer) {
          return
        }
        // don't use ctx.clientEnvName here, not yet ready, api.getNormalizedConfig() can be used
        const clientEnvName = ctx.isClientEnvironment(environment.name, api.getNormalizedConfig().environments)
        if (!clientEnvName) {
          return
        }
        rspackConfig.plugins ??= []
        rspackConfig.plugins.push(createRspackBuildPlugin(ctx))
      })
    },
  }
}
