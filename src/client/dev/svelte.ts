import type { RegisterSWOptions } from '@unplugin-pwa/core/types'
import type { Writable } from 'svelte/store'
import { writable } from 'svelte/store'

export type { RegisterSWOptions }

export function useRegisterSW(_options: RegisterSWOptions = {}): {
  needRefresh: Writable<boolean>
  offlineReady: Writable<boolean>
  updateServiceWorker: () => Promise<void>
} {
  const needRefresh = writable(false)
  const offlineReady = writable(false)

  return {
    needRefresh,
    offlineReady,
    updateServiceWorker: () => Promise.resolve(),
  }
}
