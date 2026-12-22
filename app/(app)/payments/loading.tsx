export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton mb-2 h-9 w-56" />
      <div className="skeleton mb-8 h-4 w-72 max-w-full" />
      <div className="skeleton mb-6 h-44 lg:h-28" />
      <div className="skeleton mb-6 h-48 lg:h-24" />
      <div className="card space-y-3 p-4">
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-10" />)}
      </div>
    </div>
  );
}
