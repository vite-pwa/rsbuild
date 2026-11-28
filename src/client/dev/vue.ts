import type { RegisterSWOptions } from '@unplugin-pwa/core/types'
import type { ShallowRef } from 'vue';
import { shallowRef } from 'vue';

export type { RegisterSWOptions }

export function useRegisterSW(_options: RegisterSWOptions = {}): {
  needRefresh: ShallowRef<boolean>
  offlineReady: ShallowRef<boolean>
  updateServiceWorker: () => Promise<void>
} {
  const needRefresh = shallowRef(false)
  const offlineReady = shallowRef(false)

  return {
    offlineReady,
    needRefresh,
    updateServiceWorker: () => Promise.resolve(),
  }
}
