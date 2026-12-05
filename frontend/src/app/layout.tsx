import type { Metadata } from 'next'
import { Rajdhani, Orbitron, Share_Tech_Mono } from 'next/font/google'
import './globals.css'
import BootScreen from '@/components/layout/BootScreen'
import CommandPalette from '@/components/layout/CommandPalette'
import SfxEvents from '@/components/layout/SfxEvents'
import KeyboardHelp from '@/components/layout/KeyboardHelp'
import HudFrame from '@/components/layout/HudFrame'
import ScanlineOverlay from '@/components/layout/ScanlineOverlay'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import SkipLink, { MAIN_CONTENT_ID } from '@/components/layout/SkipLink'
import { FX_INIT_SCRIPT } from '@/lib/fxScript'
import { rootMetadata, websiteJsonLd } from '@/lib/site'

const rajdhani = Rajdhani({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ui',
  display: 'swap',
})

const orbitron = Orbitron({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
})

const shareTechMono = Share_Tech_Mono({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-mono',
  display: 'swap',
})

// Short SHA of the deployed commit (set by Vercel at build time); absent locally.
const buildId = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7)

export const metadata: Metadata = rootMetadata

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: FX_INIT_SCRIPT sets data-fx / data-booted on
    // <html> before React hydrates. It covers this element's attributes only.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${rajdhani.variable} ${orbitron.variable} ${shareTechMono.variable} h-full antialiased`}
    >
      {/* Bottom padding keeps the footer clear of the fixed HUD status bar. No
          background here: it lives on <html> (globals.css). */}
      <body className="min-h-full flex flex-col text-cp-text pb-[calc(2rem+1px+env(safe-area-inset-bottom))] print:pb-0">
        {/* Before first paint: restore the FX switch and the boot flag (lib/fxScript.ts). A constant string, no user input. */}
        <script dangerouslySetInnerHTML={{ __html: FX_INIT_SCRIPT }} />
        <BootScreen />
        <SkipLink />
        <ScanlineOverlay />
        <Navbar />
        {/* tabIndex -1 lets the skip link move focus here in every browser */}
        <main id={MAIN_CONTENT_ID} tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <Footer />
        <HudFrame build={buildId} />
        <SfxEvents />
        <CommandPalette />
        <KeyboardHelp />
        {/* Structured data: the site only. `<` is escaped so the JSON cannot close the script tag. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd).replace(/</g, '\\u003c') }}
        />
      </body>
    </html>
  )
}
