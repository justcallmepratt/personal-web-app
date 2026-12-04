import { ReactNode } from 'react'
import { accents, type Accent } from '@/lib/theme'

interface Props {
  children: ReactNode
  title?: string
  /** Decorative file label shown at the end of the title strip, e.g. "GIG 01". Hidden from assistive tech. */
  index?: string
  accent?: Accent
  className?: string
}

export default function HUDChrome({ children, title, index, accent = 'red', className = '' }: Props) {
  const { line, text } = accents[accent]
  return (
    <div
      className={`hud-clip hud-panel relative bg-[#111318] border ${className}`}
      style={{ borderColor: line, boxShadow: `0 0 0 1px ${line}22, 0 0 24px ${line}11` }}
    >
      {title && (
        <div
          className="flex items-baseline justify-between gap-3 px-4 py-2 text-xs uppercase tracking-[0.2em] border-b font-[var(--font-mono)]"
          style={{ borderColor: `${line}44`, color: text }}
        >
          <span>
            <span aria-hidden="true">▰ </span>
            {title}
          </span>
          {index && <span aria-hidden="true" className="shrink-0 opacity-80">{index}</span>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </div>
  )
}
