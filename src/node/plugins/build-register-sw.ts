import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'
import { FILE_SW_REGISTER } from '@unplugin-pwa/core/constants'
import { generateRegisterSW } from '@unplugin-pwa/core/generate-register-sw'

export function BuildRegisterSWPlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>): RsbuildPlugin {
  return {
    name: 'unplugin-pwa:rsbuild:build-register-sw',
    setup(api) {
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
              development: ctx.devEnvironment,
              hotModuleReplacement: ctx.devEnvironment,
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
