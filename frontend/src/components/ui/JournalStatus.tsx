'use client'

import { useState } from 'react'

/**
 * Polite live region for a journal: says which entry is now shown after the
 * selection changes. Empty on first render, so nothing is announced on load.
 * Focus is never moved; the visitor stays on the link they activated.
 *
 * The change is noticed while rendering (the documented "adjust state when a
 * prop changes" pattern), not in an effect.
 */
export default function JournalStatus({ selected, label }: { selected: string; label: string }) {
  const [seen, setSeen] = useState(selected)
  const [message, setMessage] = useState('')
  if (seen !== selected) {
    setSeen(selected)
    setMessage(`Showing ${label}`)
  }
  return (
    <div role="status" className="sr-only">
      {message}
    </div>
  )
}
