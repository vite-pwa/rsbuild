import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'

export function DevHotPlugin<UserStrategy extends VitePWAStrategy, T extends SWType>(
  ctx: RsbuildPWAPluginContext<UserStrategy, T>,
): RsbuildPlugin {
  return {
    name: 'unplugin-pwa:rsbuild:dev-hot',
    setup(api) {
      api.onBeforeStartDevServer(({ server }) => {
        const name = ctx.clientEnvName
        const hot = name ? server.environments[name]?.hot : undefined
        if (!hot) {
          return
        }

        ctx.hooks.hook('service-worker:generated', () => {
          // hot.send({ type: 'custom', event: 'pwa:sw-updated' })
        })
        ctx.hooks.hook('service-worker:switched', () => {
          // hot.send({ type: 'custom', event: 'pwa:sw-switched', data: { type: ctx.dev.options.swType } })
        })
      })
    },
  }
}
