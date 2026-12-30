import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { rspack } from '@rsbuild/core'
import {
  DEV_SWITCHER_NAME,
  FILE_SW_REGISTER,
} from '@unplugin-pwa/core/constants'
import { isDualServiceWorker } from '@unplugin-pwa/core/dual-sw-utilities'
import { generateRegisterSW } from '@unplugin-pwa/core/generate-register-sw'
import { resolvePwaDefines } from '../build-pwa-asset.ts'

export function BuildRegisterSWPlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>): RsbuildPlugin {
  return {
    name: 'unplugin-pwa:rsbuild:build-register-sw',
    setup(api) {
      if (api.context.action === 'preview') {
        return
      }

      api.onBeforeCreateCompiler(async ({ bundlerConfigs }) => {
        const client = bundlerConfigs.find(c => c.name === ctx.clientEnvName)
        if (!client) {
          return
        }
        client.plugins ??= []
        client.plugins.push(new rspack.DefinePlugin(resolvePwaDefines(ctx)))
      })

      if (api.context.action === 'dev') {
        api.modifyEnvironmentConfig(async (config, { mergeEnvironmentConfig }) => {
          if (config.output.target !== 'web') {
            return config
          }

          const client = fileURLToPath(new URL('../../client/dev/rsbuild/', import.meta.url))
          const virtualDir = path.resolve(api.context.rootPath, '.pwa-virtual')
          const devEntry = path.join(virtualDir, 'dev-entry.js')

          return mergeEnvironmentConfig(config, {
            source: {
              preEntry: [`${client}switcher.js`, devEntry],
            },
            tools: {
              rspack: {
                plugins: [
                  new rspack.experiments.VirtualModulesPlugin({
                    [devEntry]: `import { registerDevSW } from ${JSON.stringify(`${client}hmr.js`)}\nregisterDevSW()`,
                  }),
                ],
              },
            },
          })
        })

        api.onBeforeStartDevServer(({ server }) => {
          const hotServer = server.environments.web.hot
          if (!hotServer) {
            // todo: warm client
          }
          hotServer.on(DEV_SWITCHER_NAME, ({ type }: { type: 'classic' | 'module' }) => {
            if (!isDualServiceWorker(ctx)) {
              return
            }

            const dev = ctx.dev.options!
            if (dev.swType === type) {
              hotServer.send('full-reload')
              return
            }

            dev.swType = type
            dev.swName = dev.swNames[type]
            dev.registerSWGenerated = false
            dev.registerVirtualSWGenerated = false
            hotServer.send('full-reload')
          })
        })
        return
      }

      api.processAssets(
        {
          stage: 'additional',
        },
        async ({ compilation, sources, environment }) => {
          if (ctx.resolvedOptions.disable || ctx.isPreview || !ctx.isClientEnvironment(environment.name)) {
            return
          }

          const source = await generateRegisterSW(ctx)
          if (!source) {
            return
          }

          // console.log('AFTER: ', source)

          compilation.emitAsset(
            FILE_SW_REGISTER,
            new sources.RawSource(source),
            {
              development: false,
              hotModuleReplacement: false,
              javascriptModule: ctx.resolvedOptions.swType === 'classic-and-module',
            },
          )
        },
      )
      /* api.modifyRsbuildConfig((config, { mergeRsbuildConfig }) => {
        if (!ctx.devEnvironment || ctx.isPreview) {
          return config
        }

        return mergeRsbuildConfig(config, {
          source: {
            entry: {
              'unplugin-pwa-switcher': {
                import: 'virtual:unplugin-pwa/switcher',
                html: false,

              },
            },
          },
          tools: {
            rspack: {
              plugins: [
                new rspack.experiments.VirtualModulesPlugin({
                  'virtual:unplugin-pwa/switcher': '',
                }),
              ],
            },
          },
        })
      }) */
    },
  }
}
