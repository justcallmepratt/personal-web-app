'use client'

import { ElementType, useEffect, useState } from 'react'
import { BOOT_DURATION_MS, bootPlaying, motionAllowed } from '@/lib/fx'

interface Props {
  text: string
  as?: ElementType
  className?: string
  /**
   * Scramble the text on mount and resolve it left to right. The scrambled
   * copy is drawn over the real text, which keeps its place in the layout, so
   * nothing shifts. Give the surrounding heading an `aria-label`: the real
   * text is visually hidden while the effect runs.
   */
  decode?: boolean
}

const GLYPHS = 'ABCDEFGHKLMNPRSTUVXYZ0123456789#%&/<>'
export const DECODE_STEP_MS = 45
export const DECODE_STEPS = 20

export function scramble(text: string, solved: number, random: () => number = Math.random): string {
  return Array.from(text, (ch, i) =>
    i < solved || ch === ' ' ? ch : GLYPHS[Math.floor(random() * GLYPHS.length)],
  ).join('')
}

export default function GlitchText({ text, as: Tag = 'span', className = '', decode = false }: Props) {
  // null: show the plain text (server render, effect off, or effect finished).
  const [scrambled, setScrambled] = useState<string | null>(null)

  useEffect(() => {
    if (!decode || !motionAllowed()) return
    let step = 0
    let interval = 0
    const start = () => {
      interval = window.setInterval(() => {
        step += 1
        if (step >= DECODE_STEPS) {
          window.clearInterval(interval)
          setScrambled(null)
        } else {
          setScrambled(scramble(text, Math.floor((step / DECODE_STEPS) * text.length)))
        }
      }, DECODE_STEP_MS)
    }
    // On a first visit the boot screen covers the page; start as it lifts.
    const delay = window.setTimeout(start, bootPlaying() ? BOOT_DURATION_MS - 250 : 0)
    return () => {
      window.clearTimeout(delay)
      window.clearInterval(interval)
    }
  }, [decode, text])

  if (scrambled === null) {
    return (
      <Tag data-text={text} className={`glitch-text ${className}`}>
        {text}
      </Tag>
    )
  }
  return (
    <Tag data-text={scrambled} className={`glitch-text ${className}`}>
      <span className="invisible">{text}</span>
      <span aria-hidden="true" className="absolute inset-0 text-cp-teal">{scrambled}</span>
    </Tag>
  )
}
