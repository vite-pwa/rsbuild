import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'

/**
 * Html plugin to register PWA assets:
 * - injects the web manifest link tag into the HTML head
 * - injects the registerSW script tag into the HTML head (only at build and when required)
 * @param ctx
 * @constructor
 */
export function HtmlPlugin<UserStrategy extends VitePWAStrategy, T extends SWType>(
  ctx: RsbuildPWAPluginContext<UserStrategy, T>,
): RsbuildPlugin {
  return {
    name: 'unplugin-pwa:rsbuild:html',
    setup(api) {
      if (api.context.action === 'preview') {
        return
      }

      api.modifyHTML(async (html, { environment }) => {
        if (!ctx.isClientEnvironment(environment.name)) {
          return html
        }

        const tags: string[] = []

        const manifest = ctx.webManifestData()
        if (manifest) {
          tags.push(manifest.toLinkTag())
        }

        // registerSW.js at dev being registered by the hmr client module (ping/pong)
        // we only need to inject the script at build
        if (!ctx.devEnvironment) {
          const register = await ctx.registerSWData()
          const script = register?.toScriptTag()
          if (script) {
            tags.push(script)
          }
        }

        if (!tags.length) {
          return html
        }

        return html.replace('</head>', `${tags.join('\n')}\n</head>`)
      })
    },
  }
}
