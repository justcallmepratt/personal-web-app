'use client'

import { useEffect } from 'react'
import HUDChrome from '@/components/layout/HUDChrome'
import GlitchText from '@/components/ui/GlitchText'
import NeonButton from '@/components/ui/NeonButton'

export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <section role="alert" className="min-h-[60vh] flex items-center justify-center px-4 py-16">
      <HUDChrome accent="red" title="System fault" className="w-full max-w-lg">
        <div className="space-y-5">
          <p className="font-[var(--font-display)] text-2xl tracking-widest">
            <GlitchText text="// SYSTEM_ERROR //" className="glitch-once !text-cp-red" />
          </p>
          <p className="text-cp-text/80 text-sm">
            {error.message || 'An unexpected error occurred. Connection terminated.'}
          </p>
          <NeonButton accent="teal" onClick={reset}>Reconnect</NeonButton>
        </div>
      </HUDChrome>
    </section>
  )
}
