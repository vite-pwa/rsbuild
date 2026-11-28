import type { VitePWAOptions, VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPlugin } from '@rsbuild/core'
import { MainPlugin } from './plugins/main.ts'
import { pwaAssetsResolver } from './pwa-assets-resolver.ts'
import { createRsbuildPWAContext } from './rsbuild-context.ts'

export function VitePWA<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  options: Partial<VitePWAOptions<UserStrategy, T>> = {},
): RsbuildPlugin[] {
  const ctx = createRsbuildPWAContext(
    false,
    options,
  )

  ctx.customPwaAssetResolver = pwaAssetsResolver(ctx)

  return [
    MainPlugin(ctx),
  ]
}
