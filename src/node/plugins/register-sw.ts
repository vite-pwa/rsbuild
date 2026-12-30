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

/**
 * Plugin to generate assets for service worker registration:
 * - registerSW.js
 * - virtual:pwa-register
 * - virtual:pwa-register/<framework>
 *
 * This plugin also registers the service worker switcher at development.
 *
 * @param ctx The Rsbuild PWA context containing configuration and state for the PWA context.
 * @return The Rsbuild plugin that handles the generation of service worker registration assets.
 */
export function RegisterSWPlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>): RsbuildPlugin {
  return {
    name: 'unplugin-pwa:rsbuild:build-register-sw',
    setup(api) {
      if (api.context.action === 'preview') {
        return
      }

      // expose always PWA's define for registerSW.js and virtual:pwa-register modules
      api.onBeforeCreateCompiler(async ({ bundlerConfigs }) => {
        const client = bundlerConfigs.find(c => c.name === ctx.clientEnvName)
        if (!client) {
          return
        }
        client.plugins ??= []
        client.plugins.push(new rspack.DefinePlugin(resolvePwaDefines(ctx)))
      })

      if (api.context.action === 'dev') {
        // expose SW switcher and dev entry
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

        // add SW switcher HMR listener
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
      }

      if (api.context.action === 'build') {
        // registerSW.js always generated via additional assets at build time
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
      }
    },
  }
}
