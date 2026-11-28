import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'
import { preparePWAContextDefaults } from '../helpers.ts'

export function MainPlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>): RsbuildPlugin {
  let initialized = false

  return {
    name: 'vite-pwa:rsbuild',
    enforce: 'pre',
    setup(api) {
      api.modifyEnvironmentConfig(async (config, { name }) => {
        const target = config.output?.target
        const isClient = target === undefined || target === 'web'
        if (!isClient || initialized) {
          return config
        }
        initialized = true

        const normalized = api.getNormalizedConfig()
        const targets = Object.values(normalized.environments).map(e => e.output.target)

        ctx.envApi = targets.includes('web') && targets.includes('node')
        ctx.rootPath = api.context.rootPath
        ctx.rsbuildConfig = normalized

        const output = normalized.environments[name]?.output ?? normalized.output
        await preparePWAContextDefaults(true, output, ctx, ctx.rootPath)
        return config
      })

      // todo: move this to another plugin
      api.onBeforeStartDevServer(({ server, environments }) => {
        const clientEnv = Object.entries(environments).find(
          ([, env]) => env.config.output.target === 'web',
        )
        if (!clientEnv) {
          return
        }

        const [clientEnvName] = clientEnv
        const hotServer = server.environments[clientEnvName]?.hot
        if (!hotServer) {
          // todo: warm client
        }
      })
    },
  }
}
