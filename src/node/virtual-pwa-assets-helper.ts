import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from './rsbuild-context.ts'
import { extractIcons } from '@unplugin-pwa/core/pwa-assets/utils'

interface VirtualPwaInfo {
  pwaInDevEnvironment: boolean
  webManifest: {
    href: string
    useCredentials: boolean
    linkTag: string
  }
  registerSW?: {
    module: boolean
    mode: 'inline' | 'script' | 'script-defer'
    inlinePath: string
    registerPath: string
    scope: string
    type: 'classic' | 'module'
    scriptTag?: string
  }
}

/**
 * Generates the virtual module content for PWA info, which includes web manifest and service worker registration data.
 * @param ctx The Rsbuild PWA context containing configuration and state for the PWA context.
 * @returns A promise that resolves to a string representing the virtual module content for PWA info.
 */
export async function generatePwaInfo<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>): Promise<string> {
  const webManifestData = ctx.webManifestData()
  if (!webManifestData) {
    return 'export const pwaInfo = undefined;'
  }

  const { href, useCredentials, toLinkTag } = webManifestData
  const registerSWData = await ctx.registerSWData()

  const entry: VirtualPwaInfo = {
    pwaInDevEnvironment: ctx.devEnvironment,
    webManifest: {
      href,
      useCredentials,
      linkTag: toLinkTag(),
    },
  }

  if (registerSWData) {
    const scriptTag = registerSWData.toScriptTag()
    if (scriptTag) {
      const { mode, inlinePath, registerPath, type, scope, module } = registerSWData
      entry.registerSW = {
        module,
        mode,
        inlinePath,
        registerPath,
        type,
        scope,
        scriptTag,
      }
    }
  }

  return `export const pwaInfo = ${JSON.stringify(entry)};`
}

/**
 * Generates the virtual module content for PWA assets head, which includes links and theme color for the PWA.
 * @param ctx The Rsbuild PWA context containing configuration and state for the PWA context.
 * @returns A promise that resolves to a string representing the virtual module content for PWA assets head.
 */
export async function generatePwaAssetsHead<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>): Promise<string> {
  const pwaAssetsGenerator = await ctx.pwaAssetsGenerator
  const head = pwaAssetsGenerator
    ? pwaAssetsGenerator.resolveHtmlAssets()
    : { links: [], themeColor: undefined }

  return `export const pwaAssetsHead = ${JSON.stringify(head)}`
}

/**
 * Generates the virtual module content for PWA assets icons, which includes the extracted icons from the PWA assets generator.
 * @param ctx The Rsbuild PWA context containing configuration and state for the PWA context.
 * @returns A promise that resolves to a string representing the virtual module content for PWA assets icons.
 */
export async function generatePwaAssetsIcons<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: RsbuildPWAPluginContext<UserStrategy, T>): Promise<string> {
  const pwaAssetsGenerator = await ctx.pwaAssetsGenerator
  const icons = extractIcons(
    pwaAssetsGenerator
      ? pwaAssetsGenerator.instructions()
      : undefined,
  )

  return `export const pwaAssetsIcons = ${JSON.stringify(icons)}`
}
