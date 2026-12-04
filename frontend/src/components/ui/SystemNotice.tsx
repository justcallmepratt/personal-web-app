import { ReactNode } from 'react'

interface Props {
  children: ReactNode
  className?: string
}

/** One line of system text shown when a page has nothing to list. */
export default function SystemNotice({ children, className = '' }: Props) {
  return <p className={`text-cp-red font-[var(--font-mono)] ${className}`.trim()}>{children}</p>
}
