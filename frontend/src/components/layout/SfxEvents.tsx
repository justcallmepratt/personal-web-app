'use client'

import { useEffect } from 'react'
import { playSfx } from '@/lib/sfx'

/** Clickable things that get the "select" blip; `data-sfx-silent` opts one out. */
const TARGET = 'a[href], button, [role="button"]'

/**
 * One delegated click listener for the whole site. It renders nothing, and
 * playSfx does nothing unless SFX is on and FX is not off.
 */
export default function SfxEvents() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
      if (!(e.target instanceof Element)) return
      const el = e.target.closest(TARGET)
      if (!el || el.hasAttribute('data-sfx-silent') || el.matches(':disabled, [aria-disabled="true"]')) return
      playSfx('select')
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])
  return null
}
