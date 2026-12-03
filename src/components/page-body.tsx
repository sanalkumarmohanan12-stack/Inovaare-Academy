/** The space around an ordinary page. */
export function PageBody({ children }: { children: React.ReactNode }) {
  return <div className="px-4 py-6 sm:px-8 sm:py-8 xl:px-10">{children}</div>;
}
