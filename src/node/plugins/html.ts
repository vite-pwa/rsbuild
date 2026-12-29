import type { RsbuildPlugin } from '@rsbuild/core'
import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from '../rsbuild-context.ts'

export function HtmlPlugin<UserStrategy extends VitePWAStrategy, T extends SWType>(
  ctx: RsbuildPWAPluginContext<UserStrategy, T>,
): RsbuildPlugin {
  return {
    name: 'unplugin-pwa:rsbuild:html',
    setup(api) {
      api.modifyHTML(async (html, { environment }) => {
        if (!ctx.isClientEnvironment(environment.name) || ctx.devEnvironment) {
          return html
        }

        const tags: string[] = []

        const manifest = ctx.webManifestData()
        if (manifest) {
          tags.push(manifest.toLinkTag())
        }

        const register = await ctx.registerSWData()
        const script = register?.toScriptTag()
        if (script) {
          tags.push(script)
        }

        if (!tags.length) {
          return html
        }

        return html.replace('</head>', `${tags.join('\n')}\n</head>`)
      })
    },
  }
}
