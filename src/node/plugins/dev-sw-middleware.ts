import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import {
  DEV_READY_NAME,
  DEV_REGISTER_SW_NAME,
  FILE_SW_REGISTER,
  INSPECTOR_BASE_PATH_API,
  INSPECTOR_BASE_PATH_URL,
} from '@unplugin-pwa/core/constants'
import { isDualServiceWorker } from '@unplugin-pwa/core/dual-sw-utilities'
import {
  preparePWAConfigurationData,
  prepareServiceWorkerData,
} from '@unplugin-pwa/core/inspector-utils'
import {
  resolveInspectorDist,
} from '@unplugin-pwa/core/resolve-inspector-dist'
import { prepareRegisterSw } from '../dev/prepare-register-sw.ts'

function getMimeType(filePath: string): string {
  if (filePath.endsWith('.map')) {
    return 'application/json; charset=utf-8'
  }
  return 'application/javascript; charset=utf-8'
}

export function DevSWMiddlewarePlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>): RsbuildPlugin {
  return {
    name: 'unplugin-pwa:rsbuild:dev-sw-middleware',
    setup(api) {
      if (api.context.action === 'preview') {
        return
      }

      api.onBeforeStartDevServer(async ({ server }) => {
        if (ctx.consumerOptions.disable || ctx.isPreview || !ctx.devEnvironment || !ctx.consumerOptions.devOptions?.enabled) {
          return
        }
        if (ctx.consumerOptions.devOptions?.inspector) {
          const inspectorDist = resolveInspectorDist(import.meta.url)
          if (inspectorDist) {
            const sirv = await import('sirv').then(m => (m.default ?? m))
            server.middlewares.use(
              INSPECTOR_BASE_PATH_URL,
              sirv(inspectorDist, {
                single: true,
                dev: true,
              }),
            )
          }
        }

        // expose always api endpoints
        server.middlewares.use(INSPECTOR_BASE_PATH_API, async (req, res, next) => {
          if (!req.url) {
            return next()
          }

          if (ctx.consumerOptions.devOptions?.inspector) {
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

        const hotServer = server.environments.web.hot
        if (!hotServer) {
          // todo: warm client
        }

        // pwa ready ping
        hotServer.on(DEV_READY_NAME, async () => {
          const { injectRegister, scope, base } = ctx.resolvedOptions
          const mode = ctx.useImportRegister || !injectRegister
            ? undefined
            : injectRegister === 'auto'
              ? 'script'
              : injectRegister
          ctx.resolvedOptions.injectRegister = mode
          if (mode) {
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
      })

      /* api.modifyRsbuildConfig((config) => {
        if (ctx.resolvedOptions.disable || ctx.isPreview || !ctx.devEnvironment || !ctx.resolvedOptions.devOptions?.enabled) {
          return config
        }

        const devOptions = ctx.dev.options!
        const swAssetsPaths = devOptions.swAssetsPaths
        const tempFolder = path.resolve(process.cwd(), devOptions.tempFolder)

        config.server ??= {}
        const prevSetup = config.server.setup

        config.server.setup = [
          ...(Array.isArray(prevSetup)
            ? prevSetup
            : prevSetup
              ? [prevSetup]
              : []),
          ({ middlewares }) => {
            middlewares.unshift(async (req, res, next) => {
              const rawUrl = req.url
              if (!rawUrl) {
                return next()
              }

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
          },
        ]

        return config
      }) */
    },
  }
}
