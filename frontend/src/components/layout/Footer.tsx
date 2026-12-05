import Link from 'next/link'
import { DISCLAIMER_SHORT } from '@/lib/credits'

export default function Footer({ year = new Date().getFullYear() }: { year?: number }) {
  return (
    <footer className="border-t border-cp-border py-8 md:py-10 px-4 text-center text-sm uppercase tracking-widest text-cp-muted print:hidden">
      <p>© {year} · Compiled in Tampa, FL</p>
      <p className="mt-2 normal-case tracking-normal text-sm sm:text-base">
        {DISCLAIMER_SHORT}{' '}
        <Link
          href="/credits"
          className="inline-block py-2 underline underline-offset-4 hover:text-cp-teal"
        >
          Credits and licences
        </Link>
      </p>
    </footer>
  )
}
