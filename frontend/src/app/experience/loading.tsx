function SkeletonEntry() {
  return (
    <div className="hud-clip bg-cp-panel border border-cp-border p-5 space-y-3 animate-pulse">
      <div className="h-5 w-40 bg-cp-border" />
      <div className="h-3 w-28 bg-cp-border" />
      <div className="h-3 w-full bg-cp-border" />
      <div className="h-3 w-5/6 bg-cp-border" />
    </div>
  )
}

// Narrow: stacked cards. Wide (lg+): a list column and one detail panel, like the journal.
export default function ExperienceLoading() {
  return (
    <section className="max-w-6xl mx-auto px-4 py-16 min-h-screen">
      <div className="h-8 w-48 bg-cp-border animate-pulse mx-auto mb-12" />
      <div className="lg:grid lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-10">
        <div className="hidden lg:block space-y-2 animate-pulse">
          {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-16 bg-cp-border/60" />)}
        </div>
        <div className="space-y-12 lg:space-y-0">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={i === 0 ? '' : 'lg:hidden'}><SkeletonEntry /></div>
          ))}
        </div>
      </div>
    </section>
  )
}
