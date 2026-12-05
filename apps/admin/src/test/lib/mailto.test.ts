import { describe, expect, it } from 'vitest'
import { mailtoHref } from '@/lib/mailto'

describe('mailtoHref', () => {
  it.each(['ada@example.com', 'a.b+tag@mail.example.co.uk', 'first_last-1@sub-domain.example.test'])(
    'links a normal address: %s',
    (address) => {
      const href = mailtoHref(address)
      expect(href).toMatch(/^mailto:/)
      expect(href).toBe(`mailto:${encodeURIComponent(address).replace('%40', '@')}`)
    },
  )

  it.each([
    'a?bcc=x@evil.example',
    'a&cc=x@evil.example',
    'a=b@example.com',
    'a#b@example.com',
    'a%41@example.com',
    'a b@example.com',
    'a@example.com\nbcc:x@evil.example',
    'a@example.com?subject=hi',
    'a@exa mple.com',
    'a@example',
    'a@@example.com',
    '',
  ])('refuses %j', (address) => {
    expect(mailtoHref(address)).toBeNull()
  })
})
