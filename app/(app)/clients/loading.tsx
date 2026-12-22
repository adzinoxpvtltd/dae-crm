export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton mb-2 h-9 w-56" />
      <div className="skeleton mb-8 h-4 w-72 max-w-full" />
      <div className="stat-strip mb-4 grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="min-w-0 p-5"><div className="skeleton mb-3 h-3 w-16 max-w-full" /><div className="skeleton h-8 w-24 max-w-full" /></div>)}
      </div>
      <div className="skeleton mb-4 h-[70px]" />
      <div className="card overflow-hidden p-0">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="flex items-center gap-4 border-t border-line-soft px-4 py-4 first:border-t-0">
            <div className="skeleton size-9 shrink-0 rounded-xl" />
            <div className="skeleton h-4 flex-1" />
            <div className="skeleton hidden h-4 w-24 sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
