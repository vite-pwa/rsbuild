import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { VIRTUAL_MODULES_MAP } from '@unplugin-pwa/core/constants'
import { generateVirtualModule } from '../generate-virtual-module.ts'

const base = path.dirname(fileURLToPath(import.meta.url))

export function VirtualModulesPlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>): RsbuildPlugin {
  return {
    name: 'unplugin-pwa:rsbuild:virtual-modules',
    enforce: 'pre',
    setup(api) {
      if (api.context.action === 'preview') {
        return
      }

      // At build, we just need to change the request to serve the corresponding virtual module:
      // - if pwa disabled, use dist/client/dev stubs
      // - if pwa enabled, use dist/client/build modules
      // At dev, we need to replace just the register virtual module (virtual:pwa-register), why?
      // because the other virtual modules just imports the register module, we only need to replace
      // that import with @pwa/register
      // At dev with PWA disabled, we use dist/client/dev stubs

      const map = new Map<keyof typeof VIRTUAL_MODULES_MAP, [path: string, key: string]>()
      const reverseMap = new Set<string>()
      api.onBeforeCreateCompiler(() => {
        ctx.virtualModulesDisabled = ctx.resolvedOptions.disable || (ctx.devEnvironment && !ctx.resolvedOptions.devOptions?.enabled)
        const folder = ctx.virtualModulesDisabled
          ? '../../client/dev'
          : '../../client/build'
        for (const [name, fileName] of Object.entries(VIRTUAL_MODULES_MAP)) {
          const stub = path.resolve(base, folder, `${fileName}.js`)
          map.set(name, [
            stub,
            fileName,
          ])
          reverseMap.add(`${stub}?pwa=${fileName}`)
        }
      })

      api.resolve(async ({ resolveData }) => {
        const entry = map.get(resolveData.request)
        if (entry) {
          // prevent generate and register registerSW.js
          ctx.useImportRegister = true
          // return dev stub if virtual modules disabled or build virtual modules when building
          if (api.context.action === 'build' || ctx.virtualModulesDisabled) {
            resolveData.request = entry[0]
          }
          else {
            resolveData.request = `${entry[0]}?pwa=${entry[1]}`
          }
        }
      })

      if (api.context.action === 'dev') {
        // resolve virtual:pwa-register and virtual:pwa-register/<framework> to the corresponding virtual module
        api.transform(
          {
            test: (p) => {
              if (ctx.virtualModulesDisabled) {
                return false
              }
              return reverseMap.has(p)
            },
            resourceQuery: /pwa=/,
          },
          async ({ resourceQuery }) => {
            return await generateVirtualModule(ctx, resourceQuery)
          },
        )
      }
    },
  }
}
