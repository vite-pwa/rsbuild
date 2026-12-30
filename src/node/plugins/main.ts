import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'
import { preparePWAContextDefaults } from '../helpers.ts'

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
      api.onBeforeBuild(() => {
        console.log('onBeforeBuild', api.context.action)
      })
      api.modifyRsbuildConfig((_config) => {
        console.log('modifyRsbuildConfig', api.context.action)
      })
      api.onBeforeCreateCompiler(async () => {
        console.log('onBeforeCreateCompiler', api.context.action)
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

      // todo: move this to another plugin
      api.onBeforeStartDevServer(({ server }) => {
        console.log('onBeforeStartDevServer')
        const clientEnvName = ctx.clientEnvName
        console.log('clientEnvName', clientEnvName)
        if (!clientEnvName) {
          return
        }

        const hotServer = server.environments[clientEnvName]?.hot
        if (!hotServer) {
          // todo: warm client
        }

        /* ctx.hooks.hook('service-worker:switched', () => {
          // type changed: the client must unregister + register + reload
          // hotServer.send(...) with your custom event
        })
        ctx.hooks.hook('service-worker:generated', () => {
          // same type: just update()/reload
        }) */
      })

      /* compiler.hooks.watchRun.tap('pwa', async (c) => {
        const modified = c.modifiedFiles
        if (!modified)
          return
        if ([...modified].some(f => ctx.sources.has(f))) {
          await ctx.dev.buildSW({ /!* opciones *!/ })
          // the build itself triggers 'service-worker:generated'
        }
      }) */
    },
  }
}
