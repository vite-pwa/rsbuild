import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAOptions, VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import { BuildPwaAssetsPlugin } from './plugins/build-pwa-assets.ts'
import { BuildRegisterSWPlugin } from './plugins/build-register-sw.ts'
import { BuildSWPlugin } from './plugins/build-sw.ts'
import { DevSWMiddlewarePlugin } from './plugins/dev-sw-middleware.ts'
import { HtmlPlugin } from './plugins/html.ts'
import { MainPlugin } from './plugins/main.ts'
import { VirtualModulesPlugin } from './plugins/virtual-modules.ts'
import { createPWAContext } from './rsbuild-context.ts'

export function VitePWA<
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
    BuildRegisterSWPlugin(ctx),
    BuildPwaAssetsPlugin(ctx),
    BuildSWPlugin(ctx),
    DevSWMiddlewarePlugin(ctx),
    VirtualModulesPlugin(ctx),
  ]
}
