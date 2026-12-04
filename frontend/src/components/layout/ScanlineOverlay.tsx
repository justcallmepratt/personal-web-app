// Purely decorative. The scanline texture is static; `.crt-overlay`
// (globals.css) adds a slow sweep beam when motion is allowed. `aria-hidden` keeps it out of
// the accessibility tree, `pointer-events-none` lets clicks through, and it
// contains nothing focusable.
export default function ScanlineOverlay() {
  return (
    <div
      aria-hidden="true"
      className="crt-overlay pointer-events-none fixed inset-0 z-50 print:hidden"
      style={{
        background:
          'repeating-linear-gradient(transparent, transparent 2px, rgba(0,0,0,0.06) 2px, rgba(0,0,0,0.06) 4px)',
      }}
    />
  )
}
