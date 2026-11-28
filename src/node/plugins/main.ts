import type { EnvironmentConfig, RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAOptions } from '@unplugin-pwa/core'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'
import { preparePWAContextDefaults } from '../helpers.ts'
import { createRsbuildPWAContext } from '../rsbuild-context.ts'

function isClientEnvironment(config: EnvironmentConfig): boolean {
  const target = config.output?.target
  return target === undefined || target === 'web'
}

function detectServerEnvironment(environments: Record<string, EnvironmentConfig> | undefined): boolean {
  if (!environments) {
    return false
  }
  const entries = Object.values(environments)
  if (entries.length <= 1) {
    return false
  }
  return entries.some(env => !isClientEnvironment(env))
}

export function VitePWA(userOptions: Partial<VitePWAOptions> = {}): RsbuildPlugin {
  let ctx: RsbuildPWAPluginContext<any, any>
  let clientEnvName: string | undefined
  let initialized = false

  return {
    name: 'vite-pwa:rsbuild',
    enforce: 'pre',
    setup(api) {
      api.modifyRsbuildConfig((config) => {
        const hasServerEnv = detectServerEnvironment(config.environments)
        ctx ??= createRsbuildPWAContext(hasServerEnv, userOptions)
        ctx!.rootPath = api.context.rootPath
        return config
      })

      // todo: move this to another plugin
      api.modifyEnvironmentConfig(async (config, { name }) => {
        if (!isClientEnvironment(config)) {
          return config
        }

        clientEnvName ??= name
        if (name !== clientEnvName || initialized) {
          return config
        }

        const normalized = api.getNormalizedConfig()
        const hasServerEnv = detectServerEnvironment(normalized.environments)
        ctx.envApi = hasServerEnv
        ctx.rootPath = api.context.rootPath
        ctx.rsbuildConfig = normalized

        initialized = true
        const normalizedOutput = normalized.environments[name]?.output ?? normalized.output
        await preparePWAContextDefaults(true, normalizedOutput, ctx, ctx.rootPath)
        return config
      })

      // todo: move this to another plugin
      api.onBeforeStartDevServer(({ server }) => {
        if (!ctx || !clientEnvName) {
          return
        }
        const hotServer = server.environments[clientEnvName]?.hot
        if (!hotServer) {
          return
        }
      })
    },
  }
}
