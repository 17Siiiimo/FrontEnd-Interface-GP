import { Link, Outlet } from 'react-router-dom'
import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { Sidebar } from './Sidebar'
import cihLogo from '../assets/Logo_CIH.png'

export function AppShell() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  return (
    <div className="relative flex min-h-full bg-surface">
      {mobileMenuOpen && <button type="button" aria-label="Fermer le menu de navigation" className="fixed inset-0 top-[74px] z-30 bg-black/20 md:hidden" onClick={() => setMobileMenuOpen(false)} />}
      <Sidebar mobileOpen={mobileMenuOpen} onNavigate={() => setMobileMenuOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-4 border-b border-zinc-200/80 bg-white/90 px-6 py-3 backdrop-blur-sm">
          <button type="button" className="rounded-lg border border-zinc-200 p-2 text-zinc-600 md:hidden" aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={mobileMenuOpen} aria-controls="portal-sidebar" onClick={() => setMobileMenuOpen((open) => !open)}>
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Link
            to="/analyse-cih/analyse-marche"
            className="flex shrink-0 items-center rounded-lg border border-zinc-200/90 bg-white p-1.5 shadow-sm ring-1 ring-zinc-100"
            aria-label="CIH — accueil"
          >
            <img
              src={cihLogo}
              alt="CIH BANK"
              title="CIH"
              className="h-9 w-auto max-w-[min(100%,260px)] object-contain object-left md:h-10"
              width={230}
              height={69}
              decoding="async"
            />
          </Link>
        </header>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
