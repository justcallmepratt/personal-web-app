'use client'

// The "?" shortcut is a single-character key shortcut, so WCAG 2.1.4 asks for a
// way to turn it off. The choice lives in localStorage ("off" disables it).
// Once the visitor has chosen in this page, that choice wins over storage, so
// it still works when storage is read-only or full (setItem throws); it then
// holds only until the next page load. A change made in another tab (a
// storage event) drops the in-page choice so storage is read again.

import { useSyncExternalStore } from 'react'

export const KEYBOARD_HELP_SHORTCUT_KEY = 'kbd-help-shortcut'
const CHANGE_EVENT = 'kbd-help-shortcut-change'

// The last value set in this page load, or null if none; wins over storage.
let memory: boolean | null = null

export function helpShortcutEnabled(): boolean {
  if (memory !== null) return memory
  try {
    return localStorage.getItem(KEYBOARD_HELP_SHORTCUT_KEY) !== 'off'
  } catch {
    return true
  }
}

export function setHelpShortcut(on: boolean): void {
  memory = on
  try {
    localStorage.setItem(KEYBOARD_HELP_SHORTCUT_KEY, on ? 'on' : 'off')
  } catch {
    // Not persisted; `memory` keeps the choice for this page load.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    // key is null when storage was cleared.
    if (e.key !== null && e.key !== KEYBOARD_HELP_SHORTCUT_KEY) return
    memory = null
    onChange()
  }
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener('storage', onStorage)
  }
}

/** True while the "?" shortcut is on. Server render and first client render say true. */
export function useHelpShortcut(): boolean {
  return useSyncExternalStore(subscribe, helpShortcutEnabled, () => true)
}
