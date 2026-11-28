import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAOptions, VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import { MainPlugin } from './plugins/main.ts'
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

  return [
    MainPlugin(ctx),
  ]
}
