'use client'

// The "?" shortcut is a single-character key shortcut, so WCAG 2.1.4 asks for a
// way to turn it off. The choice lives in localStorage ("off" disables it);
// storage can throw, in which case the shortcut stays on and the choice holds
// only until the next page load.

import { useSyncExternalStore } from 'react'

export const KEYBOARD_HELP_SHORTCUT_KEY = 'kbd-help-shortcut'
const CHANGE_EVENT = 'kbd-help-shortcut-change'

// Fallback for when storage is blocked: the last value set in this page load.
let memory = true

export function helpShortcutEnabled(): boolean {
  try {
    return localStorage.getItem(KEYBOARD_HELP_SHORTCUT_KEY) !== 'off'
  } catch {
    return memory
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
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => window.removeEventListener(CHANGE_EVENT, onChange)
}

/** True while the "?" shortcut is on. Server render and first client render say true. */
export function useHelpShortcut(): boolean {
  return useSyncExternalStore(subscribe, helpShortcutEnabled, () => true)
}
