import { ViewTransition } from 'react'

// A template remounts on every navigation, so each page gets a fresh enter.
//
// Where the browser has view transitions, <ViewTransition> hands the old page
// and the new one to `::view-transition-old/new(.route)` (globals.css): the
// old screen fades out while the new one wipes in. Elsewhere the `.route-enter`
// animation wipes the new screen in on its own.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="route" exit="route" default="none">
      <div className="route-enter">{children}</div>
    </ViewTransition>
  )
}
