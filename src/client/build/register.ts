/// <reference types="@rsbuild/core/types" />

import type { RegisterSWOptions, PWATrustedScriptURL } from '@unplugin-pwa/core/types'
import type { TrustedScriptURL } from 'trusted-types/lib'
import { isServiceWorkerModuleSupported } from '@vite-pwa/workbox-window/esm-sw-detector'

interface SWData {
  useSWType: 'classic' | 'module'
  useSWURL: string | TrustedScriptURL
}
interface SWDevData extends Omit<SWData, 'useSWURL'> {
  useSWType: 'classic' | 'module'
  useSWURL: string
}
interface ResolveWorkboxData extends SWData {
  wb: import('@vite-pwa/workbox-window').Workbox | undefined
}

async function resolveWorkbox(
  updateViaCache?: ServiceWorkerUpdateViaCache,
  trustedScriptUrl?: TrustedScriptURL | PWATrustedScriptURL,
): Promise<ResolveWorkboxData> {
  const { Workbox }= await import('@vite-pwa/workbox-window')
  let useSWURL: string | TrustedScriptURL = import.meta.PWA_SW_URL
  let useSWType = import.meta.PWA_SW_TYPE
  if (!import.meta.PWA_ESM_FALLBACK_SW) {
    if (trustedScriptUrl) {
      if (typeof trustedScriptUrl === 'function') {
        useSWURL = trustedScriptUrl(useSWType === 'classic', import.meta.PWA_SW_URL)
      }
      else {
        useSWURL = trustedScriptUrl
      }
    }
    return {
      wb: new Workbox(useSWURL, {
        scope: import.meta.PWA_SW_SCOPE,
        type: useSWType,
        updateViaCache,
      }),
      useSWType,
      useSWURL,
    }
  }

  const esmSW = isServiceWorkerModuleSupported()
  // update entries
  if (esmSW) {
    useSWType = 'module'
    useSWURL = import.meta.PWA_SW_MODULE_URL
  }
  else {
    useSWType = 'classic'
    useSWURL = import.meta.PWA_SW_CLASSIC_URL
  }
  if (import.meta.PWA_DEV_SERVER && import.meta.webpackHot) {
    if (esmSW) {
      try {
        // call endpoint for data
        const response = await fetch(import.meta.PWA_DEV_SW_INFO_URL)
        if (response?.status === 200) {
          const data: SWDevData = await response.json()
          useSWType = data.useSWType
          useSWURL = data.useSWURL
        }
        else {
          console.warn(`[VITE PWA] Failed to get service worker information, using ${useSWType}, status:`, response?.status)
        }
      }
      catch (e) {
        console.error(`[VITE PWA] Failed to get service worker information, using ${useSWType}`, e)
      }
    }
    else {
      console.warn('[VITE PWA] Your browser doesn\'t support module service workers, using classic')
    }
  }

  if (trustedScriptUrl) {
    if (typeof trustedScriptUrl === 'function') {
      useSWURL = trustedScriptUrl(useSWType === 'classic', useSWURL as string)
    }
    else {
      throw new TypeError('Cannot use fixed TrustedScriptURL at RegisterSWOptions when enabling dual service worker registration (classic and module), use a callback!')
    }
  }

  return {
    wb: new Workbox(useSWURL, {
      scope: import.meta.PWA_SW_SCOPE,
      type: useSWType,
      updateViaCache,
    }),
    useSWType,
    useSWURL,
  }
}

export function registerSW(options: RegisterSWOptions = {}): () => Promise<void> {
  const {
    immediate = false,
    trustedScriptUrl,
    onNeedReload,
    onNeedRefresh,
    onOfflineReady,
    onRegisteredSW,
    onRegisterError,
    updateViaCache = import.meta.PWA_SW_UPDATE_VIA_CACHE || 'imports',
  } = options

  let wb: import('@vite-pwa/workbox-window').Workbox | undefined
  let registerPromise: Promise<void>
  let sendSkipWaitingMessage: () => void | undefined

  const updateServiceWorker = async () => {
    await registerPromise
    if (!import.meta.PWA_SW_AUTO_UPDATE) {
      sendSkipWaitingMessage?.()
    }
  }
  let useSWURL: string | TrustedScriptURL = import.meta.PWA_SW_URL
  async function register() {
    if ('serviceWorker' in navigator) {
      const result = await resolveWorkbox(updateViaCache, trustedScriptUrl).catch((e) => {
        onRegisterError?.(e)
        return undefined
      })

      if (!result) {
        return
      }

      wb = result.wb
      if (!wb) {
        return
      }

      useSWURL = result.useSWURL

      sendSkipWaitingMessage = () => {
        // Send a message to the waiting service worker,
        // instructing it to activate.
        // Note: for this to work, you have to add a message
        // listener in your service worker. See below.
        wb?.messageSkipWaiting()
      }

      if (!import.meta.PWA_SELF_DESTROYING_SW) {
        if (import.meta.PWA_SW_AUTO_UPDATE) {
          wb.addEventListener('activated', (event) => {
            if (event.isUpdate || event.isExternal) {
              if (onNeedReload)
                onNeedReload()
              else
                window.location.reload()
            }
          })
          wb.addEventListener('installed', (event) => {
            if (!event.isUpdate) {
              onOfflineReady?.()
            }
          })
        }
        else {
          let onNeedRefreshCalled = false
          const showSkipWaitingPrompt = () => {
            onNeedRefreshCalled = true
            // \`event.wasWaitingBeforeRegister\` will be false if this is
            // the first time the updated service worker is waiting.
            // When \`event.wasWaitingBeforeRegister\` is true, a previously
            // updated service worker is still waiting.
            // You may want to customize the UI prompt accordingly.

            // Assumes your app has some sort of prompt UI element
            // that a user can either accept or reject.
            // Assuming the user accepted the update, set up a listener
            // that will reload the page as soon as the previously waiting
            // service worker has taken control.
            wb?.addEventListener('controlling', (event) => {
              if (event.isUpdate) {
                if (onNeedReload)
                  onNeedReload()
                else
                  window.location.reload()
              }
            })

            onNeedRefresh?.()
          }
          wb.addEventListener('installed', (event) => {
            if (typeof event.isUpdate === 'undefined') {
              if (typeof event.isExternal !== 'undefined') {
                if (event.isExternal)
                  showSkipWaitingPrompt()
                else
                  !onNeedRefreshCalled && onOfflineReady?.()
              }
              else {
                !onNeedRefreshCalled && onOfflineReady?.()
              }
            }
            else if (!event.isUpdate) {
              onOfflineReady?.()
            }
          })
          // Add an event listener to detect when the registered
          // service worker has installed but is waiting to activate.
          wb.addEventListener('waiting', showSkipWaitingPrompt)
        }
      }

      // register the service worker
      wb.register({ immediate }).then((r) => {
        if (import.meta.PWA_DEV_SERVER && import.meta.PWA_ESM_FALLBACK_SW) {
          const enableSwitcher = isServiceWorkerModuleSupported()
          function activatePWASwitcher(registration: ServiceWorkerRegistration) {
            if (!enableSwitcher) {
              console.warn(`[VITE PWA] Service Worker UI switcher has been activated, the browser doesn't support ESM!`)
              return
            }
            if (registration.active) {
              if (typeof window.setDevPWASwitcherReady === 'function') {
                window.setDevPWASwitcherReady()
              }
              else {
                setTimeout(() => {
                  if (typeof window.setDevPWASwitcherReady === 'function') {
                    window.setDevPWASwitcherReady()
                  }
                }, 300)
              }
              return
            }

            const sw = registration.installing || registration.waiting
            if (sw) {
              sw.addEventListener('statechange', () => {
                if (sw.state === 'activated') {
                  if (typeof window.setDevPWASwitcherReady === 'function') {
                    window.setDevPWASwitcherReady()
                  }
                  else {
                    setTimeout(() => {
                      if (typeof window.setDevPWASwitcherReady === 'function') {
                        window.setDevPWASwitcherReady()
                      }
                    }, 300)
                  }
                }
              })
            }
          }
          r && activatePWASwitcher(r)
        }
        onRegisteredSW?.(useSWURL.toString(), r)
      }).catch((e) => {
        onRegisterError?.(e)
      })
    }
  }

  registerPromise = register()

  return updateServiceWorker
}
