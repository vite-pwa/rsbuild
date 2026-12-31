import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import {
  INSPECTOR_BASE_PATH_API,
  INSPECTOR_BASE_PATH_URL,
} from '@unplugin-pwa/core/constants'
import {
  preparePWAConfigurationData,
  prepareServiceWorkerData,
} from '@unplugin-pwa/core/inspector-utils'
import { inspectorWithInjectManifestWarning } from '@unplugin-pwa/core/logs'
import {
  resolveInspectorDist,
} from '@unplugin-pwa/core/resolve-inspector-dist'

function getMimeType(filePath: string): string {
  if (filePath.endsWith('.map')) {
    return 'application/json; charset=utf-8'
  }
  return 'application/javascript; charset=utf-8'
}

export interface DevSwMiddlewarePluginOptions {
  /**
   * Enable inspector middleware for PWA inspector.
   * @default true
   */
  inspector?: boolean
  /**
   * Enable middleware for serving service workers.
   * @default true
   */
  serviceWorkers?: boolean
}

/**
 * Service worker plugin for Rsbuild to handle service worker assets and middleware during development:
 * - middleware for serving the service workers
 * - middleware for the Vite PWA inspector exposed at `/__unplugin_pwa_inspector/` url
 * @param ctx @param ctx The Rsbuild PWA context containing configuration and state for the PWA context.
 * @param options Options to configure the plugin behavior.
 */
export function DevSWMiddlewarePlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  ctx: RsbuildPWAPluginContext<UserStrategy, T>,
  options: DevSwMiddlewarePluginOptions = {},
): RsbuildPlugin {
  const {
    inspector: registerInspector = true,
    serviceWorkers: registerServiceWorkers = true,
  } = options
  return {
    name: 'unplugin-pwa:rsbuild:dev-sw-middleware',
    setup(api) {
      if (api.context.action === 'preview') {
        return
      }

      // NOTE: don't use ctx.resolvedOptions, ctx.resolvedOptions configured at onBeforeCreateCompiler hook, called after onBeforeStartDevServer hook
      api.onBeforeStartDevServer(async ({ server }) => {
        // register inspector middleware even if the PWA is disabled:
        // - the inspector configuration will have the service worker disabled
        // - the web manifest will be there
        if (registerInspector && ctx.consumerOptions.devOptions?.inspector) {
          const inspectorDist = resolveInspectorDist(import.meta.url)
          if (inspectorDist) {
            // since the SW is "static" there is no way to bypass the navigation fallback,
            // and so we need to disable it
            if (ctx.consumerOptions.strategies === 'inject-manifest') {
              console.warn(inspectorWithInjectManifestWarning)
            }
            const sirv = await import('sirv').then(m => (m.default ?? m))
            server.middlewares.use(
              INSPECTOR_BASE_PATH_URL,
              sirv(inspectorDist, {
                single: true,
                dev: true,
              }),
            )
            // expose always api endpoints
            server.middlewares.use(INSPECTOR_BASE_PATH_API, async (req, res, next) => {
              if (!req.url) {
                return next()
              }

              if (req.url === '/') {
                res.setHeader('Content-Type', 'application/json')
                res.write(JSON.stringify(preparePWAConfigurationData(ctx)))
                res.end()
                return
              }

              if (req.url.startsWith('/mode')) {
                res.setHeader('Content-Type', 'application/json')
                res.write(JSON.stringify(
                  'standalone',
                  undefined,
                  2,
                ))
                res.end()
                return
              }

              if (req.url.startsWith('/sw')) {
                res.setHeader('Content-Type', 'application/json')
                res.write(JSON.stringify(prepareServiceWorkerData(ctx)))
                res.end()
                return
              }

              next()
            })
          }
          else {
            // todo: log warning

          }
        }

        if (!registerServiceWorkers || ctx.consumerOptions.disable || (ctx.devEnvironment && !ctx.consumerOptions.devOptions?.enabled)) {
          return
        }

        // service workers middleware
        server.middlewares.use(async (req, res, next) => {
          const rawUrl = req.url
          if (!rawUrl) {
            return next()
          }

          const devOptions = ctx.dev.options
          if (!devOptions) {
            return next()
          }

          const swAssetsPaths = devOptions.swAssetsPaths
          const tempFolder = path.resolve(process.cwd(), devOptions.tempFolder)

          const pathname = rawUrl.split('?')[0]!
          let filePath = swAssetsPaths.get(pathname)

          if (!filePath && pathname.endsWith('.map')) {
            const targetPath = swAssetsPaths.get(pathname.slice(0, -4))
            if (targetPath) {
              filePath = `${targetPath}.map`
            }
            else {
              const candidate = path.resolve(tempFolder, path.basename(pathname))
              if (candidate.startsWith(tempFolder)) {
                filePath = candidate
              }
            }
          }

          if (!filePath) {
            return next()
          }

          try {
            const content = await fs.readFile(filePath)
            res.statusCode = 200
            res.setHeader('Content-Type', getMimeType(filePath))
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
            res.end(content)
          }
          catch (err: any) {
            if (err?.code === 'ENOENT') {
              return next()
            }
            next(err)
          }
        })
      })
    },
  }
}
