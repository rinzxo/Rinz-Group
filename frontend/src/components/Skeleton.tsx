type SkeletonProps = {
  className?: string
}

function joinClasses(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ')
}

export function SkeletonBlock({ className }: SkeletonProps) {
  return <div className={joinClasses('skeleton-block', className)} aria-hidden="true" />
}

function SkeletonEntryCard({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`glass-panel overflow-hidden rounded-[28px] ${compact ? 'p-4' : 'p-5 sm:p-6'}`}
      aria-hidden="true"
    >
      <SkeletonBlock className={`${compact ? 'mb-4' : 'mb-6'} aspect-video rounded-[22px]`} />
      <div className={`flex items-center justify-between gap-3 ${compact ? 'mb-3' : 'mb-4'}`}>
        <SkeletonBlock className="h-3 w-24 rounded-full" />
        <SkeletonBlock className="h-7 w-24 rounded-full" />
      </div>
      <SkeletonBlock className={`rounded-full ${compact ? 'h-10 w-3/4' : 'h-11 w-2/3'}`} />
      <div className="mt-4 space-y-3">
        <SkeletonBlock className="h-3.5 w-full rounded-full" />
        <SkeletonBlock className="h-3.5 w-5/6 rounded-full" />
      </div>
      <div className={`flex items-center justify-between gap-4 ${compact ? 'mt-7' : 'mt-8'}`}>
        <SkeletonBlock className="h-3.5 w-32 rounded-full" />
        <SkeletonBlock className="h-11 w-28 rounded-full" />
      </div>
    </div>
  )
}

function SkeletonNewsCard({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`glass-panel overflow-hidden rounded-[28px] ${compact ? 'p-4' : 'p-5 sm:p-6'}`}
      aria-hidden="true"
    >
      <SkeletonBlock className={`${compact ? 'mb-4 h-52' : 'mb-6 h-56'} rounded-[22px]`} />
      <div className="flex items-center justify-between gap-4">
        <SkeletonBlock className="h-3 w-20 rounded-full" />
        <SkeletonBlock className="h-3 w-14 rounded-full" />
      </div>
      <SkeletonBlock className={`mt-4 rounded-[999px] ${compact ? 'h-10 w-5/6' : 'h-11 w-4/5'}`} />
      <div className="mt-4 space-y-3">
        <SkeletonBlock className="h-3.5 w-full rounded-full" />
        <SkeletonBlock className="h-3.5 w-4/5 rounded-full" />
      </div>
      <SkeletonBlock className="mt-6 h-3.5 w-28 rounded-full" />
    </div>
  )
}

export function MainHubSkeleton() {
  return (
    <main className="relative overflow-hidden" aria-busy="true">
      <section className="mx-auto flex min-h-screen max-w-7xl flex-col px-6 py-24 sm:px-10 lg:px-12">
        <div className="glass-panel rounded-[32px] px-6 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-14">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl space-y-4">
              <SkeletonBlock className="h-4 w-28 rounded-full" />
              <SkeletonBlock className="h-16 w-full max-w-3xl rounded-[28px] sm:h-20" />
              <SkeletonBlock className="h-16 w-4/5 rounded-[28px] sm:h-20" />
            </div>

            <div className="max-w-md space-y-5">
              <div className="space-y-3">
                <SkeletonBlock className="h-3.5 w-full rounded-full" />
                <SkeletonBlock className="h-3.5 w-11/12 rounded-full" />
                <SkeletonBlock className="h-3.5 w-2/3 rounded-full" />
              </div>
              <div className="flex flex-wrap gap-3">
                <SkeletonBlock className="h-11 w-40 rounded-full" />
                <SkeletonBlock className="h-11 w-32 rounded-full" />
              </div>
            </div>
          </div>
        </div>

        <section className="mt-10">
          <SkeletonBlock className="mb-6 h-3 w-24 rounded-full" />
          <div className="space-y-4 md:hidden">
            <div className="flex items-center justify-between">
              <div className="flex gap-2">
                <SkeletonBlock className="h-1.5 w-8 rounded-full" />
                <SkeletonBlock className="h-1.5 w-3 rounded-full" />
                <SkeletonBlock className="h-1.5 w-3 rounded-full" />
              </div>
              <SkeletonBlock className="h-3 w-16 rounded-full" />
            </div>
            <SkeletonNewsCard compact />
          </div>
          <div className="hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-3">
            <SkeletonNewsCard />
            <SkeletonNewsCard />
            <SkeletonNewsCard />
          </div>
          <SkeletonBlock className="mt-6 h-4 w-28 rounded-full" />
        </section>

        <section className="mt-10">
          <SkeletonBlock className="mb-6 h-3 w-32 rounded-full" />
          <div className="space-y-4 md:hidden">
            <div className="flex items-center justify-between">
              <div className="flex gap-2">
                <SkeletonBlock className="h-1.5 w-8 rounded-full" />
                <SkeletonBlock className="h-1.5 w-3 rounded-full" />
                <SkeletonBlock className="h-1.5 w-3 rounded-full" />
              </div>
              <SkeletonBlock className="h-3 w-16 rounded-full" />
            </div>
            <SkeletonEntryCard compact />
          </div>
          <div className="hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-3">
            <SkeletonEntryCard />
            <SkeletonEntryCard />
            <SkeletonEntryCard />
          </div>
        </section>

        <section className="mt-10 pb-16">
          <SkeletonBlock className="mb-6 h-3 w-24 rounded-full" />
          <div className="space-y-4 md:hidden">
            <div className="flex items-center justify-between">
              <div className="flex gap-2">
                <SkeletonBlock className="h-1.5 w-8 rounded-full" />
                <SkeletonBlock className="h-1.5 w-3 rounded-full" />
              </div>
              <SkeletonBlock className="h-3 w-16 rounded-full" />
            </div>
            <SkeletonEntryCard compact />
          </div>
          <div className="hidden gap-4 md:grid md:grid-cols-2">
            <SkeletonEntryCard />
            <SkeletonEntryCard />
          </div>
        </section>
      </section>
    </main>
  )
}

export function NewsDetailSkeleton() {
  return (
    <main className="mx-auto max-w-7xl px-6 py-24 sm:px-10 lg:px-12" aria-busy="true">
      <div className="glass-panel overflow-hidden rounded-[34px]">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr]">
          <div className="space-y-6 p-6 sm:p-8 lg:p-12">
            <SkeletonBlock className="h-3 w-20 rounded-full" />
            <div className="space-y-4">
              <SkeletonBlock className="h-14 w-full max-w-3xl rounded-[28px] sm:h-16" />
              <SkeletonBlock className="h-14 w-5/6 rounded-[28px] sm:h-16" />
            </div>
            <div className="flex flex-wrap gap-4">
              <SkeletonBlock className="h-3.5 w-28 rounded-full" />
              <SkeletonBlock className="h-3.5 w-20 rounded-full" />
            </div>
          </div>
          <div className="border-t border-white/10 p-4 lg:border-t-0 lg:border-l lg:p-0">
            <SkeletonBlock className="h-full min-h-[320px] rounded-[24px] lg:rounded-none" />
          </div>
        </div>
      </div>

      <section className="mt-10 grid gap-4 lg:grid-cols-[1fr_0.6fr]">
        <div className="glass-panel rounded-[28px] p-6 sm:p-8">
          <div className="space-y-4">
            <SkeletonBlock className="h-4 w-full rounded-full" />
            <SkeletonBlock className="h-4 w-full rounded-full" />
            <SkeletonBlock className="h-4 w-11/12 rounded-full" />
            <SkeletonBlock className="h-4 w-full rounded-full" />
            <SkeletonBlock className="h-4 w-10/12 rounded-full" />
            <SkeletonBlock className="h-4 w-full rounded-full" />
            <SkeletonBlock className="h-4 w-4/5 rounded-full" />
          </div>
        </div>

        <div className="glass-panel rounded-[28px] p-6 sm:p-8">
          <SkeletonBlock className="h-3 w-32 rounded-full" />
          <div className="mt-6 space-y-4">
            <div className="rounded-[22px] border border-white/10 bg-white/4 p-4">
              <SkeletonBlock className="h-3 w-16 rounded-full" />
              <SkeletonBlock className="mt-3 h-7 w-4/5 rounded-full" />
              <div className="mt-3 space-y-3">
                <SkeletonBlock className="h-3.5 w-full rounded-full" />
                <SkeletonBlock className="h-3.5 w-5/6 rounded-full" />
              </div>
            </div>
            <div className="rounded-[22px] border border-white/10 bg-white/4 p-4">
              <SkeletonBlock className="h-3 w-20 rounded-full" />
              <SkeletonBlock className="mt-3 h-7 w-3/4 rounded-full" />
              <div className="mt-3 space-y-3">
                <SkeletonBlock className="h-3.5 w-full rounded-full" />
                <SkeletonBlock className="h-3.5 w-2/3 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}

export function BusinessSiteSkeleton() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-black text-white" aria-busy="true">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.10),_transparent_38%)]" />
      <div className="mx-auto max-w-7xl px-6 py-6 sm:px-10 lg:px-12">
        <div className="sticky top-[calc(0.875rem+var(--safe-area-top))] z-40 rounded-[999px] border border-white/10 bg-black/60 px-4 py-3 backdrop-blur-xl">
          <div className="flex flex-wrap items-center gap-4 lg:justify-between">
            <SkeletonBlock className="h-7 w-32 rounded-full" />
            <div className="flex flex-wrap gap-2">
              <SkeletonBlock className="h-9 w-20 rounded-full" />
              <SkeletonBlock className="h-9 w-24 rounded-full" />
              <SkeletonBlock className="h-9 w-[4.5rem] rounded-full" />
            </div>
            <div className="flex items-center gap-3">
              <SkeletonBlock className="h-10 w-24 rounded-full" />
              <SkeletonBlock className="h-10 w-20 rounded-full" />
              <SkeletonBlock className="h-10 w-28 rounded-full" />
            </div>
          </div>
        </div>

        <section className="space-y-6 pt-10 pb-12">
          <div className="overflow-hidden rounded-[36px] border border-white/10 bg-white/[0.03] p-6 sm:p-10">
            <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
              <div className="space-y-4">
                <SkeletonBlock className="h-4 w-28 rounded-full" />
                <SkeletonBlock className="h-16 w-full rounded-[28px] sm:h-20" />
                <SkeletonBlock className="h-16 w-4/5 rounded-[28px] sm:h-20" />
                <div className="space-y-3 pt-2">
                  <SkeletonBlock className="h-3.5 w-full rounded-full" />
                  <SkeletonBlock className="h-3.5 w-5/6 rounded-full" />
                  <SkeletonBlock className="h-3.5 w-2/3 rounded-full" />
                </div>
              </div>
              <SkeletonBlock className="min-h-[280px] rounded-[28px]" />
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[0.72fr_1fr]">
            <div className="rounded-[32px] border border-white/10 bg-white/[0.03] p-6">
              <SkeletonBlock className="mb-5 h-4 w-24 rounded-full" />
              <div className="space-y-3">
                <SkeletonBlock className="h-10 w-full rounded-full" />
                <SkeletonBlock className="h-10 w-5/6 rounded-full" />
                <SkeletonBlock className="h-10 w-4/5 rounded-full" />
                <SkeletonBlock className="h-10 w-3/4 rounded-full" />
              </div>
            </div>
            <div className="rounded-[32px] border border-white/10 bg-white/[0.03] p-6">
              <SkeletonBlock className="mb-6 h-4 w-32 rounded-full" />
              <div className="grid gap-4 md:grid-cols-2">
                <SkeletonBlock className="aspect-[4/3] rounded-[24px]" />
                <SkeletonBlock className="aspect-[4/3] rounded-[24px]" />
                <SkeletonBlock className="aspect-[4/3] rounded-[24px]" />
                <SkeletonBlock className="aspect-[4/3] rounded-[24px]" />
              </div>
            </div>
          </div>
        </section>

        <footer className="mb-8 rounded-[32px] border border-white/10 bg-white/4 p-6 sm:p-8">
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="space-y-4">
              <SkeletonBlock className="h-3 w-16 rounded-full" />
              <SkeletonBlock className="h-10 w-48 rounded-full" />
              <div className="space-y-3">
                <SkeletonBlock className="h-3.5 w-full max-w-2xl rounded-full" />
                <SkeletonBlock className="h-3.5 w-3/4 rounded-full" />
              </div>
            </div>
            <SkeletonBlock className="h-11 w-32 rounded-full" />
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
            <SkeletonBlock className="h-3 w-40 rounded-full" />
            <div className="flex gap-3">
              <SkeletonBlock className="h-3 w-14 rounded-full" />
              <SkeletonBlock className="h-3 w-16 rounded-full" />
              <SkeletonBlock className="h-3 w-[4.5rem] rounded-full" />
            </div>
          </div>
        </footer>
      </div>
    </main>
  )
}
