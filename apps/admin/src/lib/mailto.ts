// Visitor-supplied addresses must never be able to add mailto: parameters
// (bcc, subject, body) to the owner's reply link. The local part is limited to
// letters, digits and `._+-` (a literal `%` is refused too, since mail clients
// decode it) and the domain to a plain hostname; anything else gets no link.
const SAFE_ADDRESS = /^[A-Za-z0-9._+-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/

/** A `mailto:` href for a safe address, or null when the address should be shown as text. */
export function mailtoHref(address: string): string | null {
  if (!SAFE_ADDRESS.test(address)) return null
  const at = address.indexOf('@')
  return `mailto:${encodeURIComponent(address.slice(0, at))}@${address.slice(at + 1)}`
}
