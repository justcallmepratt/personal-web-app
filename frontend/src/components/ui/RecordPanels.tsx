import type { ReactNode } from 'react'

/**
 * Frames for the two record types that are not projects. Projects keep the
 * chamfered HUDChrome panel; these two are deliberately different shapes so
 * the kind of record reads before the text does. Styles: .cred-plate and
 * .doc-panel in globals.css.
 */

interface PlateProps {
  /** Mono meta row: who issued it, and when. Each is its own text element. */
  issuer: string
  date: string
  /** Real-text tag at the end of the meta row, only when the data backs it. */
  tag?: string
  children: ReactNode
  className?: string
}

/** Credential chip: a compact plate with a solid accent bar on its left edge. */
export function CredentialPlate({ issuer, date, tag, children, className = '' }: PlateProps) {
  return (
    // The heading (in children) comes first in the DOM so heading navigation
    // lands on the certificate name; flex ordering keeps the meta row above it.
    <div className={`cred-plate flex flex-col h-full ${className}`}>
      <div className="order-2 mt-2 space-y-2">{children}</div>
      <div className="order-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs uppercase tracking-widest font-[var(--font-mono)]">
        <p className="flex flex-wrap gap-x-2 text-cp-teal">
          <span>{issuer}</span>
          <span aria-hidden="true" data-decor>·</span>
          <span>{date}</span>
        </p>
        {tag && (
          <span className="px-1.5 py-0.5 border border-cp-teal text-cp-teal tracking-widest">
            {tag}
            <span className="sr-only"> — credential link available</span>
          </span>
        )}
      </div>
    </div>
  )
}

interface DocProps {
  /** Year or date text; real content, so it is read out. */
  label: string
  children: ReactNode
  className?: string
}

/** Quiet reading panel: a thin top rule, a mono DOC label and the year. No chamfer, no glow. */
export function DocPanel({ label, children, className = '' }: DocProps) {
  return (
    <div className={`doc-panel h-full ${className}`}>
      <div className="flex items-baseline justify-between gap-3 text-xs uppercase tracking-[0.2em] font-[var(--font-mono)] text-cp-muted">
        <span aria-hidden="true">DOC</span>
        <span>{label}</span>
      </div>
      <div className="mt-3">{children}</div>
    </div>
  )
}
