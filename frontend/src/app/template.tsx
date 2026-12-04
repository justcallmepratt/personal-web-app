import { ViewTransition } from 'react'

// A template remounts on every navigation, so each page gets a fresh enter.
//
// The `.route-enter` wrapper wipes the new screen in on every mount (first
// load, link click, back and forward), with or without view transitions. Where
// the browser has them, <ViewTransition> also hands the old page to
// `::view-transition-old(.route)` (globals.css), which fades out under the wipe.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="route" exit="route" default="none">
      <div className="route-enter">{children}</div>
    </ViewTransition>
  )
}
