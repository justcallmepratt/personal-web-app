'use client'

import { useEffect, useRef, useState } from 'react'
import { markBooted } from '@/lib/fx'

const LINES = [
  'PS//SYS :: cold start',
  '> mounting /profile ............ ok',
  '> linking interface ............ ok',
  '> decrypting portfolio ......... ok',
]

// First-visit boot sequence. It is drawn and timed by CSS alone (globals.css,
// `.boot-screen`): shown only when <html> has no `data-booted`, FX is on and
// the OS allows motion, and it fades itself out. This component only removes
// it from the DOM afterwards and lets any key or click skip it.
// Decorative: the page underneath is already rendered and readable.
export default function BootScreen() {
  const [done, setDone] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (done || !el) return
    const finish = () => {
      markBooted()
      setDone(true)
    }
    const skip = finish
    // Child lines bubble their own animationend; only the fade-out counts.
    const onAnimationEnd = (e: Event) => {
      if (e.target === el) finish()
    }
    window.addEventListener('keydown', skip)
    window.addEventListener('pointerdown', skip)
    el.addEventListener('animationend', onAnimationEnd)
    return () => {
      window.removeEventListener('keydown', skip)
      window.removeEventListener('pointerdown', skip)
      el.removeEventListener('animationend', onAnimationEnd)
    }
  }, [done])

  if (done) return null
  return (
    <div ref={ref} aria-hidden="true" className="boot-screen print:hidden">
      <div className="w-[min(90vw,26rem)] space-y-2 text-xs sm:text-sm">
        {LINES.map((line, i) => (
          <p
            key={line}
            className={`boot-line whitespace-pre ${i === 0 ? 'text-cp-yellow tracking-[0.3em] uppercase pb-2' : 'text-cp-teal'}`}
            style={{ animationDelay: `${(0.1 + i * 0.2).toFixed(1)}s` }}
          >
            {line}
          </p>
        ))}
        <div className="boot-bar"><span /></div>
        <p className="boot-line text-cp-red uppercase tracking-[0.4em] pt-2" style={{ animationDelay: '1s' }}>
          access granted
        </p>
      </div>
    </div>
  )
}
