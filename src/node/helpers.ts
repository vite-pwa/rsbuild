import type { NormalizedOutputConfig } from '@rsbuild/core'
import type {
  ResolvedBuildSW,
  ResolvedGenerateSW,
  ResolvedInjectManifest,
  VitePWAStrategy,
} from '@unplugin-pwa/core'
import type { ExtractStrategy } from '@unplugin-pwa/core/context-types'
import type {
  BasePartial,
  OptionalGlobDirectoryPartial,
  RequiredSWDestPartial,
  SWType,
} from '@vite-pwa/workbox-build/types'
import type { RsbuildPWAPluginContext } from './rsbuild-context.ts'
import path from 'node:path'
import process from 'node:process'
import {
  prepareSwNamesAndGlobDirectory,
} from '@unplugin-pwa/core/dev/prepare-sw-names-and-glob-directory'
import {
  normalizeManifest,
  normalizePath,
  prepareAdditionalManifestEntriesGenerator,
  preparePWAAssetsGenerator,
  resolveBasePath,
  resolveFrom,
  resolveSWSrc,
} from '@unplugin-pwa/core/helpers'
import { prepareSwNames } from '@unplugin-pwa/core/prepare-sw-names'
import { errStyle } from '@vite-pwa/workbox-build/utils/colors'

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function createImmutableAssetsRegex(assetNames: string[]): RegExp | undefined {
  const normalized = [
    ...new Set(
      assetNames
        .map(name => normalizePath(name).replace(/^\.?\//, ''))
        .filter(name => name.length > 0 && !name.endsWith('.map')),
    ),
  ]

  if (normalized.length === 0) {
    return undefined
  }

  return new RegExp(`^(?:${normalized.map(escapeRegExp).join('|')})$`)
}

function isInsidePath(parentDir: string, cwd: string, target: string): boolean {
  const resolvedParent = path.resolve(parentDir)
  const resolvedTarget = path.resolve(cwd, target)
  const prefix = resolvedParent.endsWith(path.sep)
    ? resolvedParent
    : `${resolvedParent}${path.sep}`
  return resolvedTarget === resolvedParent || resolvedTarget.startsWith(prefix)
}

export function applyImmutableAssetsMatching(
  options: { dontCacheBustURLsMatching?: RegExp, globDirectory?: string },
  compilation: import('@rspack/core').Compilation,
  outputPath: string,
  cwd: string = process.cwd(),
): void {
  if ('dontCacheBustURLsMatching' in options && options.dontCacheBustURLsMatching) {
    return
  }

  const normalizedOutput = normalizePath(path.resolve(outputPath))
  const resolvedGlobDir = options.globDirectory
    ? normalizePath(path.resolve(cwd, options.globDirectory))
    : normalizedOutput

  if (resolvedGlobDir !== normalizedOutput) {
    return
  }

  const immutableAssets = compilation
    .getAssets()
    .filter(asset => asset.info?.immutable)
    .map(asset => asset.name)

  const regex = createImmutableAssetsRegex(immutableAssets)
  if (regex)
    options.dontCacheBustURLsMatching = regex
}

export function finalizeRsbuildStrategyOptions<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  ctx: RsbuildPWAPluginContext<UserStrategy, T>,
  compilation?: import('@rspack/core').Compilation,
): void {
  const activeCompilation = compilation ?? ctx.compilation
  if (!activeCompilation) {
    return
  }

  const outputPath = activeCompilation.options?.output?.path
  if (!outputPath) {
    return
  }

  let options: { dontCacheBustURLsMatching?: RegExp, globDirectory?: string } | undefined
  switch (ctx.strategy) {
    case 'generate-sw':
      options = ctx.resolvedOptions.generateSW
      break
    case 'build-sw':
      options = ctx.resolvedOptions.buildSW
      break
    case 'inject-manifest':
      options = ctx.resolvedOptions.injectManifest
      break
  }

  if (!options) {
    return
  }

  const root = ctx.rootPath || process.cwd()

  applyImmutableAssetsMatching(
    options,
    activeCompilation,
    outputPath,
    root,
  )
}

export function resolveAndValidateBaseUrl(
  consumerBaseUrl: string | undefined,
  resolvedBase: string,
  strategyName: 'generate-sw' | 'build-sw',
  disabled: boolean,
): string {
  if (!disabled && consumerBaseUrl && consumerBaseUrl !== resolvedBase) {
    throw new Error([
      `\n${errStyle(['red', 'bold'], '[@unplugin-pwa/rsbuild]')} ${errStyle('red', 'WRONG CONFIGURATION:')}`,
      `The ${errStyle('cyan', 'baseUrl')} option in ${errStyle('cyan', strategyName)} (${errStyle('yellow', `'${consumerBaseUrl}'`)}) does not match the resolved base path (${errStyle('yellow', `'${resolvedBase}'`)}).`,
      `To fix this, you can:`,
      `  - remove ${errStyle('cyan', 'baseUrl')} from your PWA configuration to let Rsbuild handle it automatically, or`,
      `  - ensure both values are identical.\n`,
    ].join('\n'))
  }
  return resolvedBase
}

export async function preparePWAStrategy<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  ctx: RsbuildPWAPluginContext<UserStrategy, T>,
  cwd: string,
  outDir: string,
  immutableAssets: string,
  optionsOverride?: { applyImmutableFallback?: boolean },
): Promise<void> {
  const outputPath = path.resolve(cwd, outDir)
  let options: Partial<BasePartial & OptionalGlobDirectoryPartial & RequiredSWDestPartial> | undefined

  switch (ctx.strategy) {
    case 'generate-sw':
      ctx.resolvedOptions.generateSW ??= {} as ResolvedGenerateSW<ExtractStrategy<UserStrategy>, T>
      ctx.resolvedOptions.generateSW!.baseUrl = resolveAndValidateBaseUrl(
        ctx.resolvedOptions.generateSW!.baseUrl,
        ctx.resolvedOptions.base!,
        'generate-sw',
        ctx.resolvedOptions.disable || (ctx.devEnvironment && ctx.consumerOptions.devOptions?.enabled !== true),
      )
      options = ctx.resolvedOptions.generateSW
      break
    case 'inject-manifest':
      ctx.resolvedOptions.injectManifest ??= {} as ResolvedInjectManifest<ExtractStrategy<UserStrategy>, T>
      options = ctx.resolvedOptions.injectManifest
      break
    case 'build-sw':
      ctx.resolvedOptions.buildSW ??= {} as ResolvedBuildSW<ExtractStrategy<UserStrategy>, T>
      ctx.resolvedOptions.buildSW!.baseUrl = resolveAndValidateBaseUrl(
        ctx.resolvedOptions.buildSW!.baseUrl,
        ctx.resolvedOptions.base!,
        'build-sw',
        ctx.resolvedOptions.disable || (ctx.devEnvironment && ctx.consumerOptions.devOptions?.enabled !== true),
      )
      options = ctx.resolvedOptions.buildSW
      break
  }

  if (options) {
    const resolvedGlobDir = options.globDirectory
      ? normalizePath(path.resolve(cwd, options.globDirectory))
      : normalizePath(outputPath)
    const usesOutputDir = resolvedGlobDir === normalizePath(outputPath)

    Object.assign(options, {
      additionalManifestEntriesGenerator: prepareAdditionalManifestEntriesGenerator(ctx),
      globDirectory: resolvedGlobDir,
    })

    if (optionsOverride?.applyImmutableFallback && usesOutputDir && !('dontCacheBustURLsMatching' in options)) {
      let assetsOutputDir = normalizePath(path.relative(outputPath, path.resolve(outputPath, immutableAssets)))
      if (assetsOutputDir && assetsOutputDir !== '.') {
        if (!assetsOutputDir.endsWith('/'))
          assetsOutputDir += '/'

        Object.assign(options, {
          dontCacheBustURLsMatching: new RegExp(`^${assetsOutputDir.replace(/^\.*\//, '')}`),
        })
      }
    }

    if (ctx.strategy !== 'generate-sw' && 'swSrc' in options && options.swSrc) {
      Object.assign(options, {
        swSrc: resolveSWSrc(cwd, options.swSrc as string),
      })
    }

    if (ctx.strategy === 'generate-sw' && ctx.resolvedOptions.registerType === 'autoUpdate') {
      ctx.resolvedOptions.generateSW!.clientsClaim = true
      ctx.resolvedOptions.generateSW!.skipWaiting = true
    }

    if ('swDest' in options && options.swDest) {
      if (!isInsidePath(outputPath, cwd, options.swDest)) {
        Object.assign(options, {
          swDest: resolveFrom(outputPath, options.swDest),
        })
      }
    }
    else {
      Object.assign(options, {
        swDest: resolveFrom(outputPath, 'sw.js'),
      })
    }
  }
  else if (!ctx.devEnvironment && ctx.strategy === 'self-destroy-sw') {
    const data = ctx.resolvedOptions.selfDestroying
    if (data) {
      const entries = typeof data.swDest === 'string'
        ? [data.swDest]
        : data.swDest
      data.swDest = entries.map(swDest =>
        isInsidePath(outputPath, cwd, swDest)
          ? swDest
          : resolveFrom(outputPath, swDest),
      )
    }
  }
}

/**
 * Prepares the PWA defaults from main plugin.
 *
 * **NOTE**: if the PWA plugin context has `pwaConfigurationLoaded` set to `true`, this function will return immediately.
 *
 * @param forClient The Rsbuild resolved configuration is for client?.
 * @param outputConfig The Rsbuild normalized output configuration.
 * @param ctx The PWA Rsbuild plugin context.
 * @param rootPath The root path of the Rsbuild project.
 */
export async function preparePWAContextDefaults<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  forClient: boolean,
  outputConfig: NormalizedOutputConfig,
  ctx: RsbuildPWAPluginContext<UserStrategy, T>,
  rootPath: string = process.cwd(),
): Promise<void> {
  if (ctx.externalConfigurationLoader) {
    return
  }

  ctx.publicDirs = (ctx.rsbuildConfig?.server.publicDir ?? [])
    .map(dir => normalizePath(dir.name))

  ctx.publicDir = ctx.publicDirs.length > 0
    ? ctx.publicDirs[0]
    : path.resolve(rootPath, 'public')

  const { resolvePwaConfiguration } = await import('@unplugin-pwa/core/config')
  if (ctx.consumerOptions.devOptions?.inspector === 'vite-devtools') {
    ctx.consumerOptions.devOptions.inspector = 'standalone'
  }
  ctx.resolvedOptions = await resolvePwaConfiguration<UserStrategy, T>(
    ctx.consumerOptions,
    {
      isDev: ctx.devEnvironment,
      root: rootPath,
      isWrongInjectManifest: (swSrc) => {
        const swSrcDir = normalizePath(path.dirname(path.resolve(rootPath, swSrc)))
        return !ctx.publicDirs.includes(swSrcDir)
      },
    },
  )

  const serverBase = ctx.rsbuildConfig?.server.base ?? '/'
  const { assetPrefix } = outputConfig
  const isPath = assetPrefix?.startsWith('/') && !assetPrefix.startsWith('//')

  const rawBase = !ctx.devEnvironment && serverBase === '/' && isPath
    ? assetPrefix
    : serverBase

  const { base = rawBase, scope, buildBase } = ctx.resolvedOptions
  const basePath = resolveBasePath(base)

  ctx.normalizeDevServiceWorkerId ??= (hook, depType, id) => {
    if (depType === 'sw') {
      return [
        id.startsWith('/')
          ? id.slice(1)
          : id,
        id,
      ]
    }
    if (hook === 'load') {
      return [id, id]
    }
    const assetId = id.startsWith('./')
      ? id.slice(1)
      : id
    return [assetId, assetId]
  }

  ctx.resolvedOptions.scope = scope || basePath
  ctx.resolvedOptions.base = buildBase ?? basePath
  ctx.resolvedOptions.buildBase = ctx.resolvedOptions.base
  ctx.strategy = ctx.resolvedOptions.strategy!
  ctx.useImportRegister = false
  ctx.base = rawBase

  let outDir = path.resolve(rootPath, outputConfig.distPath.root)
  let immutableAssets = outputConfig.distPath.assets ?? 'static'
  let cwd = rootPath

  if (ctx.configurePWAOptions) {
    const pwaOptions = await ctx.configurePWAOptions(forClient, ctx.rsbuildConfig)
    if (pwaOptions) {
      outDir = pwaOptions.outDir
      immutableAssets = pwaOptions.immutableAssets ?? immutableAssets
      cwd = pwaOptions.cwd
    }
  }

  ctx.outDir = normalizePath(path.relative(process.cwd(), path.resolve(cwd, outDir)))

  normalizeManifest(ctx)
  await preparePWAStrategy(ctx, cwd, outDir, immutableAssets)
  preparePWAAssetsGenerator(ctx)

  if (ctx.devEnvironment) {
    if (!ctx.resolvedOptions.disable && ctx.resolvedOptions.devOptions?.enabled === true) {
      await prepareSwNamesAndGlobDirectory(ctx, rootPath)
    }
  }
  else if (!ctx.resolvedOptions.disable) {
    prepareSwNames(ctx)
  }
}
