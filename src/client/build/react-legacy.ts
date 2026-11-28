import type { RegisterSWOptions } from '@unplugin-pwa/core/types'
import { useState } from 'react'
import { registerSW } from './register.ts'

export type { RegisterSWOptions }

/**
 * Registers the service worker.
 * @param options The options.
 * @deprecated use `react` instead
 */
export function useRegisterSW(options: RegisterSWOptions = {}): {
  needRefresh: [boolean, (value: boolean) => void]
  offlineReady: [boolean, (value: boolean) => void]
  updateServiceWorker: () => Promise<void>
} {
  const {
    immediate = true,
    onNeedReload,
    onNeedRefresh,
    onOfflineReady,
    onRegisteredSW,
    onRegisterError,
    trustedScriptUrl,
    updateViaCache,
  } = options

  const [needRefresh, setNeedRefresh] = useState(false)
  const [offlineReady, setOfflineReady] = useState(false)

  const updateServiceWorker = registerSW({
    immediate,
    trustedScriptUrl,
    updateViaCache,
    onNeedReload,
    onOfflineReady() {
      setOfflineReady(true)
      onOfflineReady?.()
    },
    onNeedRefresh() {
      setNeedRefresh(true)
      onNeedRefresh?.()
    },
    onRegisteredSW,
    onRegisterError,
  })

  return {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  }
}
