/** In-page navigation that stays under the top bar. Plain anchor links, so it works without JavaScript. */
export function SectionNav({ label, items }: { label: string; items: { href: string; label: string }[] }) {
  return (
    <nav aria-label={label} className="sticky top-16 z-10 -mx-4 mb-8 border-b border-line-soft bg-[var(--glass-strong)] px-4 backdrop-blur sm:-mx-8 sm:px-8 print:hidden">
      <ul className="flex gap-1 overflow-x-auto">
        {items.map((x) => (
          <li key={x.href} className="shrink-0">
            <a href={x.href} className="flex min-h-11 items-center px-3 text-sm font-semibold text-muted transition hover:text-accent-400 focus-visible:-outline-offset-2">{x.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
