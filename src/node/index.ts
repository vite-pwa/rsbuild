import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAOptions, VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import { BuildPwaAssetsPlugin } from './plugins/build-pwa-assets.ts'
import { BuildSWPlugin } from './plugins/build-sw.ts'
import { DevSWMiddlewarePlugin } from './plugins/dev-sw-middleware.ts'
import { HtmlPlugin } from './plugins/html.ts'
import { MainPlugin } from './plugins/main.ts'
import { RegisterSWPlugin } from './plugins/register-sw.ts'
import { VirtualPWAAssetsPlugin } from './plugins/virtual-pwa-assets.ts'
import { createPWAContext } from './rsbuild-context.ts'

export function RsbuildPWA<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  options: Partial<VitePWAOptions<UserStrategy, T>> = {},
): RsbuildPlugin[] {
  const ctx = createPWAContext(
    options,
  )

  return [
    MainPlugin(ctx),
    HtmlPlugin(ctx),
    BuildPwaAssetsPlugin(ctx),
    BuildSWPlugin(ctx),
    DevSWMiddlewarePlugin(ctx),
    RegisterSWPlugin(ctx),
    VirtualPWAAssetsPlugin(ctx),
  ]
}
