import type { NormalizedOutputConfig } from '@rsbuild/core'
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
    const swSrc = ctx.resolvedOptions.injectManifest?.swSrc
    if (!swSrc) {
      return false
    }

    const root = ctx.rootPath
    const swSrcDir = normalizePath(path.dirname(path.resolve(root, swSrc as string)))
    const publicDir = normalizePath(ctx.publicDir || path.resolve(root, 'public'))

    return swSrcDir === publicDir
  }
}
