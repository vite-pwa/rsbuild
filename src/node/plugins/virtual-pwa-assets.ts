import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'
import path from 'node:path'
import { rspack } from '@rsbuild/core'
import {
  DEV_READY_NAME,
  DEV_SWITCHER_NAME,
} from '@unplugin-pwa/core/constants'
import { isDualServiceWorker } from '@unplugin-pwa/core/dual-sw-utilities'
import { errStyle } from '@vite-pwa/workbox-build/utils/colors'

/**
 * VirtualPWAAssetsPlugin options.
 */
export interface VirtualPWAAssetsPluginOptions {
  /**
   * Directory path where the virtual modules will be generated.
   * If not provided, defaults to `.pwa-virtual` in the project root.
   */
  virtualOutputPath?: string
  /**
   * Enable `virtual:pwa-info` virtual module generation.
   * @default true
   */
  info?: boolean
  /**
   * Enable `virtual:pwa-assets/head` virtual module generation.
   * @default true
   */
  pwaAssetsHead?: boolean
  /**
   * Enable `virtual:pwa-assets/icons` virtual module generation.
   * @default true
   */
  pwaAssetsIcons?: boolean
}

/**
 * Plugin to generate virtual PWA assets:
 * - virtual:pwa-info
 * - virtual:pwa-assets/head
 * - virtual:pwa-assets/icons
 *
 * @param ctx The Rsbuild PWA context containing configuration and state for the PWA context.
 * @param options Options to customize the behavior of the VirtualPWAAssetsPlugin.
 * @return The Rsbuild plugin that handles the generation of the virtual PWA assets.
 */
export function VirtualPWAAssetsPlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  ctx: RsbuildPWAPluginContext<UserStrategy, T>,
  options: VirtualPWAAssetsPluginOptions = {},
): RsbuildPlugin {
  const {
    virtualOutputPath,
    info: registerInfo = true,
    pwaAssetsHead: registerPwaAssetsHead = true,
    pwaAssetsIcons: registerPwaAssetsIcons = true,
  } = options
  return {
    name: 'unplugin-pwa:rsbuild:virtual-pwa-assets',
    enforce: 'post',
    async setup(api) {
      if (api.context.action === 'preview') {
        return
      }

      const modules: Record<string, () => string | Promise<string>> = {}
      const {
        generatePwaInfo,
        generatePwaAssetsHead,
        generatePwaAssetsIcons,
      } = await import('../virtual-pwa-assets-helper.ts')
      if (registerInfo) {
        modules['virtual:pwa-info'] = () => generatePwaInfo(ctx)
      }
      if (registerPwaAssetsHead) {
        modules['virtual:pwa-assets/head'] = () => generatePwaAssetsHead(ctx)
      }
      if (registerPwaAssetsIcons) {
        modules['virtual:pwa-assets/icons'] = () => generatePwaAssetsIcons(ctx)
      }

      if (Object.keys(modules).length > 0) {
        const instances: InstanceType<typeof rspack.experiments.VirtualModulesPlugin>[] = []
        const current = new Map<string, string>()
        const files = new Map<string, string>()

        async function invalidate(id: string): Promise<boolean> {
          const file = files.get(id)
          if (!file) {
            return false
          }
          const code = await modules[id]!()
          if (code === current.get(file)) {
            return false
          }
          current.set(file, code)
          for (const vmp of instances) {
            vmp.writeModule(file, code)
          }
          return true
        }

        const outputFolder = virtualOutputPath || path.join(api.context.rootPath, '.pwa-virtual')
        for (const id of Object.keys(modules)) {
          files.set(
            id,
            path.resolve(outputFolder, `${id.replace(/[^\w-]+/g, '-')}.js`),
          )
        }

        api.resolve(async ({ resolveData }) => {
          const file = files.get(resolveData.request)
          if (file) {
            const data = current.get(file)
            if (!data || data.trim().length === 0) {
              await invalidate(resolveData.request)
            }
            resolveData.request = file
          }
        })

        api.onBeforeCreateCompiler(async ({ bundlerConfigs }) => {
          for (const [_id, file] of files) {
            current.set(file, '')
          }
          for (const config of bundlerConfigs) {
            const vmp = new rspack.experiments.VirtualModulesPlugin(Object.fromEntries(current))
            instances.push(vmp)
            config.plugins ??= []
            config.plugins.push(vmp)
          }
        })

        if (registerInfo) {
          api.onBeforeStartDevServer(async ({ server }) => {
            const clientEnvironment = ctx.getClientEnvironment(api.getNormalizedConfig().environments)
            const hotServer = clientEnvironment ? server.environments[clientEnvironment]?.hot : undefined
            if (!hotServer) {
              console.warn([
                `\n${errStyle(['yellow', 'bold'], '[@unplugin-pwa/rsbuild]')} ${errStyle('yellow', 'MISSING HMR CHANNEL:')}`,
                `No HMR server channel was found for client environment ${errStyle('cyan', `'${clientEnvironment ?? 'unknown'}'`)}.`,
                `Dev SW switcher and ${errStyle('cyan', DEV_READY_NAME)} ping/pong will not run; verify that HMR is enabled in Rsbuild dev server.\n`,
              ].join('\n'))
            }

            // HMR for SW switcher: we need to invalidate the pwa-info virtual module when the SW type changes in dev mode.
            hotServer?.on(DEV_SWITCHER_NAME, async ({ type }: { type: 'classic' | 'module' }) => {
              if (!isDualServiceWorker(ctx) || ctx.pwaDisabled) {
                return
              }
              const dev = ctx.dev.options!
              if (dev.swType === type) {
                return
              }
              await invalidate('virtual:pwa-info')
            })
          })
        }
      }
    },
  }
}
