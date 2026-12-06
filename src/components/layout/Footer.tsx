/** Shown on every page. */
export function Footer() {
  return (
    <footer className="mt-16 flex flex-wrap items-start justify-between gap-x-8 gap-y-3 border-t border-line pt-4 text-sm text-muted">
      <div className="max-w-xl">
        <p>
          <b className="font-display text-ink">Beyblade Inventory</b>
          {' '}keeps your collection in a private GitHub repository that you choose.
        </p>
        <p className="mt-1">An unofficial fan tool, not affiliated with the makers of Beyblade.</p>
      </div>
      <nav aria-label="Footer" className="flex flex-wrap gap-x-4">
        <a className="inline-block py-1 underline" href="/">Home</a>
        <a className="inline-block py-1 underline" href="/how-to/">How to use</a>
      </nav>
    </footer>
  );
}
