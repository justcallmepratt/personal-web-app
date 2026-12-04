import GlitchText from '@/components/ui/GlitchText'

interface Props {
  /** Heading text, e.g. "// PROJECTS". */
  title: string
  /** Spacing and alignment for the page it sits on. */
  className?: string
}

/** The page's h1: display type with the glitch treatment. */
export default function PageHeader({ title, className = '' }: Props) {
  return (
    <h1 className={`font-[var(--font-display)] text-2xl sm:text-3xl tracking-wider ${className}`.trim()}>
      <GlitchText text={title} />
    </h1>
  )
}
