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
      // we only need HMR at dev with dev options enabled and swType set to classic-and-module
      if (api.context.action === 'dev') {
        const client = fileURLToPath(new URL('../../client/dev/rsbuild/', import.meta.url))
        // cannot be inside node_modules, the watcher won't re-run
        let reloadPending = false
        const virtualDir = path.resolve(api.context.rootPath, '.pwa-virtual')
        const swTypeFile = path.join(virtualDir, 'sw-type.js')
        const devEntry = path.join(virtualDir, 'dev-entry.js')
        const virtualModules = new rspack.experiments.VirtualModulesPlugin({
          [swTypeFile]: `globalThis.__PWA_DEV_SW_TYPE__ = ${JSON.stringify(ctx.consumerOptions.devOptions?.type ?? 'classic')}`,
          [devEntry]: `
      import { registerDevSW } from ${JSON.stringify(`${client}hmr.js`)}
      registerDevSW()
    `,
        })

        api.onBeforeCreateCompiler(async ({ bundlerConfigs }) => {
          const client = bundlerConfigs.find(c => c.name === ctx.clientEnvName)
          if (!client) {
            return
          }
          client.plugins ??= []
          client.plugins.push(new rspack.DefinePlugin(resolvePwaDefines(ctx)))
        })
        api.modifyEnvironmentConfig(async (config, { mergeEnvironmentConfig }) => {
          if (config.output.target !== 'web') {
            return config
          }

          return mergeEnvironmentConfig(config, {
            source: {
              preEntry: [swTypeFile, `${client}switcher.js`, devEntry],
            },
            tools: {
              rspack: {
                plugins: [
                  virtualModules,
                ],
              },
            },
          })
        })

        // fix this, maybe we need some export at rsbuild
        let hotSend: <T = any>(type: T, data?: unknown) => void
        api.onBeforeStartDevServer(({ server }) => {
          const hotServer = server.environments.web.hot
          if (!hotServer) {
            // todo: warm client
          }
          hotSend = hotServer.send as any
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

            reloadPending = true
            virtualModules.writeModule(swTypeFile, `globalThis.__PWA_DEV_SW_TYPE__ = ${JSON.stringify(type)}`)
          })
        })
        api.onAfterDevCompile(() => {
          if (!reloadPending) {
            return
          }
          reloadPending = false
          hotSend?.('full-reload')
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
