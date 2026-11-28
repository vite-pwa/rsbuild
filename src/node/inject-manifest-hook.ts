import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from './rsbuild-context'
import path from 'node:path'
import { normalizePath } from '@vite-pwa/workbox-build/utils/resolve-sw-names'

export function injectManifestSWAtPublicDir<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  ctx: RsbuildPWAPluginContext<UserStrategy, T>,
): () => boolean {
  return (): boolean => {
    const root = ctx.viteConfig.root
    const swSrcDir = normalizePath(path.dirname(path.resolve(root, ctx.resolvedOptions.injectManifest!.swSrc as string)))
    const publicDir = normalizePath(path.resolve(root, ctx.viteConfig.publicDir || 'public'))

    return swSrcDir === publicDir
  }
}
