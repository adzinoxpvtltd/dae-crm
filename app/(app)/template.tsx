/** Re-mounts on every navigation, so each page plays its entrance animation again. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="route-enter">{children}</div>;
}
