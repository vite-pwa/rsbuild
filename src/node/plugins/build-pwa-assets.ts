import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'
import { generateWebManifest } from '@unplugin-pwa/core/generate-web-manifest'

export function BuildPwaAssetsPlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>): RsbuildPlugin {
  return {
    name: 'unplugin-pwa:rsbuild:build-pwa-assets',
    setup(api) {
      if (api.context.action === 'preview') {
        return
      }

      api.processAssets(
        { stage: 'additional' },
        async ({ compilation, sources, environment }) => {
          if (!ctx.resolvedOptions.manifest || ctx.isPreview || !ctx.isClientEnvironment(environment.name)) {
            return
          }

          const fileName = ctx.resolvedOptions.manifestFilename
          if (!fileName) {
            return
          }

          const pwaAssetsGenerator = await ctx.pwaAssetsGenerator
          pwaAssetsGenerator?.injectManifestIcons()

          compilation.emitAsset(
            fileName,
            new sources.RawSource(generateWebManifest(ctx)),
          )
        },
      )
    },
  }
}
