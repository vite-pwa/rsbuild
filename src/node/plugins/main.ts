import type { EnvironmentConfig, RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAOptions } from '@unplugin-pwa/core'
import { createRsbuildPWAContext } from '../rsbuild-context.ts'
import { preparePWAContextDefaults } from '../helpers.ts'

function isClientEnvironment(config: EnvironmentConfig): boolean {
  const target = config.output?.target
  return target === undefined || target === 'web'
}

export function VitePWA(userOptions: Partial<VitePWAOptions> = {}): RsbuildPlugin {
  const ctx = createRsbuildPWAContext(true, userOptions)
  let clientEnvName: string | undefined
  let initialized = false

  return {
    name: 'vite-pwa:rsbuild',
    setup(api) {
      ctx.rootPath = api.context.rootPath

      // todo: move this to another plugin
      api.modifyEnvironmentConfig(async (config, { name }) => {
        if (!isClientEnvironment(config)) {
          return config
        }

        clientEnvName ??= name
        if (name !== clientEnvName || initialized) {
          return config
        }

        initialized = true
        ctx.rsbuildConfig = api.getNormalizedConfig()
        const normalizedOutput = ctx.rsbuildConfig.environments[name]?.output ?? ctx.rsbuildConfig.output
        await preparePWAContextDefaults(true, normalizedOutput, ctx, ctx.rootPath)
        return config
      })

      // todo: move this to another plugin
      api.onBeforeStartDevServer(({ server }) => {
        const hotServer = clientEnvName ? server.environments[clientEnvName]?.hot : undefined
        if (!hotServer) {
          return
        }
      })
    },
  }
}
