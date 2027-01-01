import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { rspack } from '@rsbuild/core'
import {
  DEV_READY_NAME,
  DEV_REGISTER_SW_NAME,
  DEV_SWITCHER_NAME,
  FILE_SW_REGISTER,
  VIRTUAL_MODULES_MAP,
} from '@unplugin-pwa/core/constants'
import { isDualServiceWorker } from '@unplugin-pwa/core/dual-sw-utilities'
import { generateRegisterSW } from '@unplugin-pwa/core/generate-register-sw'
import { errStyle } from '@vite-pwa/workbox-build/utils/colors'
import { resolvePwaDefines } from '../build-pwa-asset.ts'
import { PWA_BASE_ENDPOINT } from '../constants.ts'
import { prepareRegisterSw } from '../dev/prepare-register-sw.ts'

/**
 * RegisterSWPlugin options.
 */
export interface RegisterSWPluginOptions {
  /**
   * Register Rspack DefinePlugin for PWA defines.
   * @default true
   */
  define?: boolean
  /**
   * Enable HMR PWA ready ping/pong.
   * @default true
   */
  hmrReady?: boolean
  /**
   * Enable SW switcher:
   * - switcher `preEntry` and virtual module for `registerDevSW`
   * - server middleware for dual service worker info
   * - HMR switcher
   * @default true
   */
  switcher?: boolean
  /**
   * Enable build registerSW.js generation at build time.
   * @default true
   */
  buildRegisterSW?: boolean
  /**
   * Enable virtual modules for service worker registration:
   * - virtual:pwa-register
   * - virtual:pwa-register/<framework>
   * @default true
   */
  virtualModules?: boolean
}

/**
 * Plugin to generate assets for service worker registration:
 * - registerSW.js
 * - virtual:pwa-register
 * - virtual:pwa-register/<framework>
 *
 * This plugin also registers:
 * - server middleware for dual service worker info
 * - HMR for service worker switcher
 * - HMR PWA ready ping/pong
 *
 * @param ctx The Rsbuild PWA context containing configuration and state for the PWA context.
 * @param options Options to customize the behavior of the RegisterSWPlugin.
 * @return The Rsbuild plugin that handles the generation of service worker registration assets.
 */
export function RegisterSWPlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  ctx: RsbuildPWAPluginContext<UserStrategy, T>,
  options: RegisterSWPluginOptions = {},
): RsbuildPlugin {
  const {
    define: registerDefinePlugin = true,
    hmrReady: registerHmrReady = true,
    switcher: registerSwitcherHMR = true,
    buildRegisterSW: registerBuildRegisterSW = true,
    virtualModules: registerVirtualModules = true,
  } = options
  return {
    name: 'unplugin-pwa:rsbuild:register-sw',
    setup(api) {
      if (api.context.action === 'preview') {
        return
      }

      api.onBeforeCreateCompiler(() => {
        ctx.pwaDisabled = ctx.resolvedOptions.disable || (ctx.devEnvironment && !ctx.resolvedOptions.devOptions?.enabled)
      })

      if (registerDefinePlugin) {
        // expose PWA's define for registerSW.js and virtual:pwa-register modules
        api.onBeforeCreateCompiler(async ({ bundlerConfigs }) => {
          // register PWA defines at all bundler configs, since virtual modules can be used in any environment
          const define = resolvePwaDefines(ctx)
          for (const bundlerConfig of bundlerConfigs) {
            bundlerConfig.plugins ??= []
            bundlerConfig.plugins.push(new rspack.DefinePlugin(define))
          }
        })
      }

      // expose SW switcher and dev entry
      if (api.context.action === 'dev') {
        if (registerSwitcherHMR) {
          api.modifyEnvironmentConfig(async (config, { name, mergeEnvironmentConfig }) => {
            if (!ctx.checkClientEnvironment(name, config)) {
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
        }

        // add SW switcher HMR listener
        api.onBeforeStartDevServer(({ server }) => {
          const clientEnvironment = ctx.getClientEnvironment(api.getNormalizedConfig().environments)
          const hotServer = clientEnvironment ? server.environments[clientEnvironment]?.hot : undefined
          if (!hotServer) {
            console.warn([
              `\n${errStyle(['yellow', 'bold'], '[@unplugin-pwa/rsbuild]')} ${errStyle('yellow', 'MISSING HMR CHANNEL:')}`,
              `No HMR server channel was found for client environment ${errStyle('cyan', `'${clientEnvironment ?? 'unknown'}'`)}.`,
              `Dev SW switcher and ${errStyle('cyan', DEV_READY_NAME)} ping/pong will not run; verify that HMR is enabled in Rsbuild dev server.\n`,
            ].join('\n'))
          }

          if (registerSwitcherHMR) {
            // server middleware for dual service worker info
            server.middlewares.use(PWA_BASE_ENDPOINT, async (req, res, next) => {
              if (!req.url) {
                return next()
              }

              const devOptions = ctx.dev.options
              if (devOptions && req.url.startsWith('/dev-sw')) {
                res.setHeader('Content-Type', 'application/json')
                res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
                res.write(JSON.stringify({
                  useSWType: devOptions.swType,
                  useSWURL: `${ctx.resolvedOptions.base}${devOptions.swNames[devOptions.swType]}`,
                }))
                res.end()
                return
              }

              next()
            })

            // HMR for SW switcher
            hotServer?.on(DEV_SWITCHER_NAME, ({ type }: { type: 'classic' | 'module' }) => {
              if (!isDualServiceWorker(ctx) || ctx.pwaDisabled) {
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
          }

          if (registerHmrReady) {
            // HMR PWA ready ping/pong
            hotServer?.on(DEV_READY_NAME, async () => {
              if (ctx.pwaDisabled) {
                return
              }
              const { injectRegister, scope, base } = ctx.resolvedOptions
              const mode = ctx.useImportRegister || !injectRegister
                ? undefined
                : injectRegister === 'auto'
                  ? 'script'
                  : injectRegister
              if (mode) {
                ctx.resolvedOptions.injectRegister = mode
                await prepareRegisterSw(ctx)
              }

              hotServer.send('custom', {
                event: DEV_REGISTER_SW_NAME,
                data: {
                  module: isDualServiceWorker(ctx),
                  mode,
                  scope,
                  inlinePath: `${base}${ctx.dev.options!.swNames.name}`,
                  registerPath: `${base}${FILE_SW_REGISTER}`,
                  swType: ctx.dev.options!.swType,
                },
              })
            })
          }
        })
      }

      if (api.context.action === 'build' && registerBuildRegisterSW) {
        // registerSW.js always generated via additional asset at build time
        api.processAssets(
          {
            stage: 'additional',
          },
          async ({ compilation, sources, environment }) => {
            if (ctx.pwaDisabled || !ctx.isClientEnvironment(environment.name) || ctx.useImportRegister) {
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

      if (!registerVirtualModules) {
        return
      }

      // virtual modules for service worker registration

      // At build, we just need to change the request to serve the corresponding virtual module:
      // - if pwa disabled, use dist/client/dev stubs
      // - if pwa enabled, use dist/client/build modules
      // At dev with PWA disabled, we also use dist/client/dev stubs

      const base = path.dirname(fileURLToPath(import.meta.url))
      const map = new Map<keyof typeof VIRTUAL_MODULES_MAP, string>()
      api.onBeforeCreateCompiler(() => {
        const folder = ctx.pwaDisabled
          ? '../../client/dev'
          : '../../client/build'
        for (const [name, fileName] of Object.entries(VIRTUAL_MODULES_MAP)) {
          map.set(name, path.resolve(base, folder, `${fileName}.js`))
        }
      })

      api.resolve(async ({ resolveData }) => {
        const entry = map.get(resolveData.request)
        if (entry) {
          // prevent generate and register registerSW.js script
          ctx.useImportRegister = true
          resolveData.request = entry
        }
      })
    },
  }
}
