import Link from 'next/link'
import { DISCLAIMER_SHORT } from '@/lib/credits'

const BRAND = 'CD PROJEKT RED'

// Keeps the brand name on one line; the text is unchanged for screen readers.
function withBrandUnbroken(text: string) {
  const [before, ...rest] = text.split(BRAND)
  if (rest.length === 0) return text
  return (
    <>
      {before}
      <span className="whitespace-nowrap">{BRAND}</span>
      {rest.join(BRAND)}
    </>
  )
}

// One compact line from `sm` up; stacked and centred below that. The credits
// link keeps a 24px-tall hit area (WCAG 2.2 target size minimum). A decorative
// dot separates the two items once they share a row.
export default function Footer({ year = new Date().getFullYear() }: { year?: number }) {
  return (
    <footer className="flex flex-col items-center justify-center gap-x-4 border-t border-cp-border px-4 py-2 text-center text-xs uppercase tracking-wider text-cp-muted sm:flex-row sm:flex-wrap print:hidden">
      <p>© {year} · Compiled in Tampa, FL</p>
      <span aria-hidden="true" className="hidden text-cp-teal/60 sm:inline">
        ·
      </span>
      <p className="normal-case tracking-normal">
        {withBrandUnbroken(DISCLAIMER_SHORT)}{' '}
        <Link
          href="/credits"
          className="inline-flex min-h-6 items-center underline underline-offset-4 hover:text-cp-teal"
        >
          Credits and licences
        </Link>
      </p>
    </footer>
  )
}
