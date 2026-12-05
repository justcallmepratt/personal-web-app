'use client'

import { FormEvent, useState } from 'react'
import HUDChrome from '@/components/layout/HUDChrome'
import NeonButton from '@/components/ui/NeonButton'
import TerminalInput from '@/components/ui/TerminalInput'
import { api } from '@/lib/api'
import { publicContactEmail } from '@/lib/contactEmail'

type Status = 'idle' | 'sending' | 'sent' | 'error'

/** A page of the owner's own, offered when the form cannot be used (no script). */
export type ContactFallbackLink = { label: string; href: string }

export default function ContactForm({ fallbackLink }: { fallbackLink?: ContactFallbackLink }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [msg, setMsg] = useState('')
  const directEmail = publicContactEmail()

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setStatus('sending')
    setMsg('')
    try {
      const res = await api.sendContact({ name, email, subject, body })
      if (res.success) {
        setStatus('sent')
        setMsg(res.message)
        setName(''); setEmail(''); setSubject(''); setBody('')
      } else {
        setStatus('error')
        setMsg(res.message || 'Send failed.')
      }
    } catch {
      setStatus('error')
      setMsg('Connection terminated. Retry.')
    }
  }

  return (
    <>
    {/* The form sends through a script, so without one it is replaced by a note
        (a <noscript> is parsed as markup only when scripting is off). */}
    <noscript>
      <HUDChrome accent="teal" title="secure_channel.tx">
        <p className="text-cp-text/80 font-[var(--font-mono)] text-sm">
          The contact form needs JavaScript to send a message.{' '}
          {directEmail ? (
            'Use the email link below instead.'
          ) : fallbackLink ? (
            <>
              Message me on{' '}
              <a href={fallbackLink.href} target="_blank" rel="noreferrer" className="text-cp-yellow underline">
                {fallbackLink.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>{' '}
              instead.
            </>
          ) : (
            'Turn JavaScript on and reload this page to use it.'
          )}
        </p>
      </HUDChrome>
    </noscript>
    <HUDChrome accent="teal" title="secure_channel.tx" className="noscript:hidden">
      <form onSubmit={onSubmit} className="space-y-4" aria-busy={status === 'sending'}>
        <div className="grid md:grid-cols-2 gap-4">
          <TerminalInput label="Handle" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          <TerminalInput label="Net Address" required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <TerminalInput label="Subject" required value={subject} onChange={(e) => setSubject(e.target.value)} />
        <TerminalInput label="Payload" multiline required value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="flex items-center gap-4 flex-wrap">
          <NeonButton type="submit" accent="teal" disabled={status === 'sending'}>
            {status === 'sending' ? 'Transmitting…' : 'Send Burst'}
          </NeonButton>
          {/* Always in the DOM so screen readers announce the result when it appears. */}
          <p
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className={`text-xs uppercase tracking-widest ${status === 'sent' ? 'text-cp-teal' : 'text-cp-red'}`}
          >
            {status === 'sending' && <span className="sr-only">Sending message…</span>}
            {msg && (
              <>
                <span aria-hidden="true">» </span>
                {status === 'error' && <span className="sr-only">Error: </span>}
                {msg}
              </>
            )}
            {status === 'error' && directEmail && (
              <>
                {' '}
                <span className="normal-case tracking-normal">
                  Or email me directly:{' '}
                  <a href={`mailto:${directEmail}`} className="text-cp-yellow underline">
                    {directEmail}
                  </a>
                </span>
              </>
            )}
          </p>
        </div>
      </form>
    </HUDChrome>
    </>
  )
}
