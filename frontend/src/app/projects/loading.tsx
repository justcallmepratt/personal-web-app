function SkeletonCard() {
  return (
    <div className="hud-clip bg-cp-panel border border-cp-border p-5 space-y-3 animate-pulse">
      <div className="h-4 w-1/2 bg-cp-border" />
      <div className="h-3 w-full bg-cp-border" />
      <div className="h-3 w-3/4 bg-cp-border" />
      <div className="flex gap-2 pt-2">
        <div className="h-5 w-16 bg-cp-border" />
        <div className="h-5 w-12 bg-cp-border" />
      </div>
    </div>
  )
}

// Narrow: the card grid. Wide (lg+): a list column and one detail panel, like the journal.
export default function ProjectsLoading() {
  return (
    <section className="max-w-6xl mx-auto px-4 py-16 min-h-screen">
      <div className="h-8 w-48 bg-cp-border animate-pulse mb-8" />
      <div className="lg:grid lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-10">
        <div className="hidden lg:block space-y-2 animate-pulse">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-14 bg-cp-border/60" />)}
        </div>
        <div className="grid sm:grid-cols-2 gap-6 lg:grid-cols-1">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={i === 0 ? '' : 'lg:hidden'}><SkeletonCard /></div>
          ))}
        </div>
      </div>
    </section>
  )
}
