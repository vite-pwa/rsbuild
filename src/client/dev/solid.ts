import type { RegisterSWOptions } from '@unplugin-pwa/core/types'
import type { Signal } from 'solid-js'
import { createSignal } from 'solid-js'

export type { RegisterSWOptions }

export function useRegisterSW(_options: RegisterSWOptions = {}): {
  needRefresh: Signal<boolean>
  offlineReady: Signal<boolean>
  updateServiceWorker: () => Promise<void>
} {
  const needRefresh = createSignal(false)
  const offlineReady = createSignal(false)

  return {
    needRefresh,
    offlineReady,
    updateServiceWorker: () => Promise.resolve(),
  }
}
