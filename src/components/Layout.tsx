import { Outlet, Link } from 'react-router-dom'

export const Layout = () => {
  return (
    <div className="min-h-screen bg-background">
      {/* ── Header ─────────────────────────────── */}
      <header className="border-b border-elevated bg-surface/90 backdrop-blur-md sticky top-0 z-40">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 py-4 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-500 text-white shadow-elevation transition-colors group-hover:bg-blue-600">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-700">
              Project<span className="text-blue-500">Manager</span>
            </span>
          </Link>

          {/* Search */}
          <div className="hidden flex-1 mx-8 max-w-md lg:block">
            <div className="relative">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="search"
                placeholder="Search projects…"
                className="input pl-10 !py-2 text-sm bg-card/50"
              />
            </div>
          </div>

          {/* Nav */}
          <nav className="flex items-center gap-3">
            <Link to="/profile" className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-card hover:text-slate-700">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <circle cx="12" cy="8" r="5" />
                <path d="M20 21a8 8 0 1 0-16 0" />
              </svg>
              <span className="hidden sm:inline">Profile</span>
            </Link>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-blue-700 font-semibold text-xs ring-2 ring-surface">
              TM
            </span>
          </nav>
        </div>
      </header>

      {/* ── Page content ───────────────────────── */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  )
}