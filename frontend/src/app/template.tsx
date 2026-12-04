// A template remounts on every navigation, so the `.route-enter` animation
// (globals.css) replays for each page: the new screen wipes in.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="route-enter">{children}</div>
}
