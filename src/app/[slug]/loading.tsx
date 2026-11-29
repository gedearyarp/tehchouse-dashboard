/* eslint-disable @next/next/no-img-element */
export default function Loading() {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[264px_minmax(0,1fr)]" aria-busy="true" aria-label="Loading">
      <aside className="hidden h-screen border-r border-line bg-surface/70 md:block">
        <div className="border-b border-line px-6 py-6">
          <img src="/logo.svg" alt="" className="h-[22px] w-auto" />
          <div className="mt-6 h-3 w-24 animate-pulse bg-surface-2" />
          <div className="mt-3 h-5 w-40 animate-pulse bg-surface-2" />
        </div>
        <div className="space-y-2 px-3 py-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-10 animate-pulse bg-surface-2/60" />
          ))}
        </div>
      </aside>
      <main className="px-5 pt-8 sm:px-8 md:px-12 md:pt-14 lg:px-16">
        <div className="mx-auto max-w-[820px]">
          <div className="h-3 w-28 animate-pulse bg-surface-2" />
          <div className="mt-4 h-10 w-72 animate-pulse bg-surface-2" />
          <div className="mt-4 h-4 w-96 max-w-full animate-pulse bg-surface-2/70" />
          <div className="mt-12 h-40 animate-pulse border border-line bg-surface/60" />
        </div>
      </main>
    </div>
  );
}
