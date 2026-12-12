import { NavLink, Outlet } from 'react-router-dom'

const links: ReadonlyArray<{ to: string; label: string; end?: boolean }> = [
  { to: '/', label: 'مجموعه‌ها', end: true },
  { to: '/cards', label: 'همه کارت‌ها' },
  { to: '/settings', label: 'تنظیمات' },
]

export function Layout() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <NavLink to="/" className="brand">
            <span className="brand-mark" aria-hidden="true" />
            <span>جعبه لایتنر</span>
          </NavLink>
          <nav className="nav" aria-label="اصلی">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end}>
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
