import { describe, expect, it } from 'vitest'
import { mailtoHref } from '@/lib/mailto'

describe('mailtoHref', () => {
  it.each([
    ['ada@example.com', 'mailto:ada@example.com'],
    ['a.b+tag@mail.example.co.uk', 'mailto:a.b%2Btag@mail.example.co.uk'],
    ['first_last-1@sub-domain.example.test', 'mailto:first_last-1@sub-domain.example.test'],
  ])('links a normal address: %s', (address, expected) => {
    expect(mailtoHref(address)).toBe(expected)
  })

  it('percent-encodes a plus sign in the local part', () => {
    expect(mailtoHref('a+b@example.test')).toBe('mailto:a%2Bb@example.test')
  })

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
