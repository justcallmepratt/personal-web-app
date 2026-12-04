import HUDChrome from '@/components/layout/HUDChrome'
import GlitchText from '@/components/ui/GlitchText'
import NeonButton from '@/components/ui/NeonButton'

export const metadata = { title: 'Signal lost (404)' }

export default function NotFound() {
  return (
    <section className="min-h-[60vh] flex items-center justify-center px-4 py-16">
      <HUDChrome accent="red" title="Error 404 · No route" className="w-full max-w-lg">
        <div className="space-y-5">
          <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl tracking-widest">
            <GlitchText text="// SIGNAL LOST" className="glitch-once !text-cp-red" />
          </h1>
          <p className="text-cp-text/80">
            Nothing is stored at this address. The link may be old, or the page may have moved.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <NeonButton href="/" accent="teal" className="justify-center">Return home</NeonButton>
            <NeonButton href="/projects" accent="yellow" className="justify-center">View projects</NeonButton>
          </div>
        </div>
      </HUDChrome>
    </section>
  )
}
