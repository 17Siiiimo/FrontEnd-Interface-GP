import type { LucideIcon } from 'lucide-react'
import {
  ChevronDown,
  Landmark,
  LineChart,
  Table2,
  Wallet,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ANALYSE_CIH_NAV, CREDIT_EMPLOYMENT_NAV, RESSOURCES_CLIENTELE_NAV } from './analyseCihNav'

const OTHER_NAV: { to: string; label: string; icon: LucideIcon }[] = [
  {
    to: '/financial-table-extractor',
    label: 'Financial Table Extractor',
    icon: Table2,
  },
]

function NavItem({ to, label, icon: Icon }: { to: string; label: string; icon: LucideIcon }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
          isActive
            ? 'bg-orange-100 font-semibold text-brand'
            : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            className="size-[18px] shrink-0"
            strokeWidth={isActive ? 2.25 : 2}
            aria-hidden
          />
          {label}
        </>
      )}
    </NavLink>
  )
}

function AnalyseCihExpandable() {
  const loc = useLocation()
  const navigate = useNavigate()
  const onAw = loc.pathname.startsWith('/analyse-cih')
  const prevPath = useRef(loc.pathname)
  const [expanded, setExpanded] = useState(() => onAw)

  useEffect(() => {
    const was = prevPath.current
    prevPath.current = loc.pathname
    const wasAw = was.startsWith('/analyse-cih')
    const nowAw = loc.pathname.startsWith('/analyse-cih')
    if (nowAw && !wasAw) setExpanded(true)
    if (!nowAw && wasAw) setExpanded(false)
  }, [loc.pathname])

  const parentActive = onAw

  return (
    <div className="rounded-lg">
      <button
        type="button"
        onClick={() => {
          setExpanded((e) => {
            const next = !e
            if (next && !loc.pathname.startsWith('/analyse-cih')) {
              navigate('/analyse-cih/analyse-marche')
            }
            return next
          })
        }}
        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
          expanded
            ? 'bg-zinc-200/60 text-zinc-800'
            : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
        }`}
        aria-expanded={expanded}
        aria-controls="analyse-cih-sous-menu"
      >
        <LineChart
          className="size-[18px] shrink-0"
          strokeWidth={parentActive ? 2.25 : 2}
          aria-hidden
        />
        <span className="min-w-0 flex-1 truncate">AnalyseCIH</span>
        <ChevronDown
          className={`size-4 shrink-0 text-zinc-500 transition-transform duration-200 ${
            expanded ? 'rotate-180' : ''
          }`}
          aria-hidden
        />
      </button>

      {expanded && (
        <div
          id="analyse-cih-sous-menu"
          className="mt-1 space-y-0.5 border-l-2 border-brand/35 py-0.5 pl-2 ml-3"
          role="group"
          aria-label="Sections AnalyseCIH"
        >
          {ANALYSE_CIH_NAV.map((item) => {
            const to = `/analyse-cih/${item.slug}?vue=${item.view}`
            const isActive = loc.pathname === `/analyse-cih/${item.slug}`
            const Icon = item.icon
            return (
              <Link key={item.view} to={to} aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-2 rounded-md py-2 pl-2 pr-2 text-left text-[13px] font-semibold transition-colors ${isActive ? 'bg-orange-100 text-brand' : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'}`}>
                <Icon className="size-[15px] shrink-0" strokeWidth={isActive ? 2.25 : 2} aria-hidden />
                <span className="min-w-0 leading-snug">{item.label}</span>
              </Link>
            )
          })}
          <CreditsEmploymentExpandable />
          <ResourcesClienteleExpandable />
        </div>
      )}
    </div>
  )
}

function CreditsEmploymentExpandable() {
  const loc = useLocation()
  const activeProduct = CREDIT_EMPLOYMENT_NAV.some((item) => loc.pathname === `/analyse-cih/${item.slug}`)
  const activeSummary = loc.pathname === '/analyse-cih/synthese'
  const [expanded, setExpanded] = useState(activeProduct)
  const [expandedChildren, setExpandedChildren] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (activeProduct) setExpanded(true)
  }, [activeProduct])

  return (
    <div className="rounded-md">
      <div className="flex items-center gap-0.5">
        <NavLink
          to="/analyse-cih/synthese"
          onClick={() => setExpanded(true)}
          aria-current={activeSummary ? 'page' : undefined}
          className={`flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-2 text-[13px] font-medium transition-colors ${
            activeSummary
              ? 'bg-orange-100 font-semibold text-brand'
              : expanded
                ? 'bg-zinc-200/60 text-zinc-800'
                : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
          }`}
        >
          <Landmark className="size-[15px] shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 leading-snug">Crédits</span>
        </NavLink>
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-label={`${expanded ? 'Masquer' : 'Afficher'} les rubriques Crédits`}
          aria-expanded={expanded}
          aria-controls="credits-emplois-sous-menu"
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          <ChevronDown className={`size-3.5 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} aria-hidden />
        </button>
      </div>

      {expanded && (
        <div
          id="credits-emplois-sous-menu"
          className="ml-4 mt-1 space-y-0.5 border-l border-zinc-300/80 py-1 pl-2"
          role="group"
          aria-label="Rubriques Crédits et emplois"
        >
          {CREDIT_EMPLOYMENT_NAV.filter((item) => !item.parentSlug && item.kind !== 'summary').map((item) => {
            const children = CREDIT_EMPLOYMENT_NAV.filter((child) => child.parentSlug === item.slug)
            const activeChild = children.some((child) => loc.pathname === `/analyse-cih/${child.slug}`)
            const childrenExpanded = activeChild || Boolean(expandedChildren[item.slug])
            return (
              <div key={item.slug}>
                <div className="flex items-center gap-0.5">
                  <NavLink
                    to={`/analyse-cih/${item.slug}`}
                    aria-current={loc.pathname === `/analyse-cih/${item.slug}` ? 'page' : undefined}
                    className={({ isActive }) => `flex min-w-0 flex-1 items-start gap-2 rounded-md px-2 py-1.5 text-[12px] font-semibold leading-snug transition-colors ${
                      isActive
                        ? 'bg-orange-100 text-brand'
                        : activeChild
                          ? 'bg-zinc-200/60 text-zinc-800'
                          : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
                    }`}
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={`mt-[5px] size-1.5 shrink-0 rounded-full transition-colors ${
                            isActive ? 'bg-brand' : activeChild ? 'bg-zinc-400' : 'bg-zinc-300'
                          }`}
                          aria-hidden
                        />
                        <span className="min-w-0">{item.label}</span>
                      </>
                    )}
                  </NavLink>
                  {children.length > 0 && (
                    <button
                      type="button"
                      aria-label={`${childrenExpanded ? 'Masquer' : 'Afficher'} les sous-rubriques de ${item.label}`}
                      aria-expanded={childrenExpanded}
                      aria-controls={`credits-emploi-${item.slug}-children`}
                      title={`${childrenExpanded ? 'Masquer' : 'Afficher'} les sous-rubriques`}
                      onClick={() => setExpandedChildren((current) => ({ ...current, [item.slug]: !childrenExpanded }))}
                      className="flex size-6 shrink-0 items-center justify-center rounded text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                    >
                      <ChevronDown size={13} className={`transition-transform duration-200 ${childrenExpanded ? '' : '-rotate-90'}`} aria-hidden />
                    </button>
                  )}
                </div>
                {children.length > 0 && childrenExpanded && (
                  <div className="ml-4 mt-0.5 space-y-0.5 border-l border-zinc-200 py-0.5 pl-2" role="group" aria-label={`Sous-rubriques ${item.label}`}>
                    {children.map((child) => (
                      <NavLink
                        key={child.slug}
                        to={`/analyse-cih/${child.slug}`}
                        aria-current={loc.pathname === `/analyse-cih/${child.slug}` ? 'page' : undefined}
                        className={({ isActive }) => `flex items-start gap-2 rounded-md px-2 py-1.5 text-[11px] font-normal leading-snug transition-colors ${
                          isActive
                            ? 'bg-orange-100 text-brand'
                            : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
                        }`}
                      >
                        {({ isActive }) => (
                          <>
                            <span className={`mt-[5px] size-1.5 shrink-0 rounded-full ${isActive ? 'bg-brand' : 'bg-zinc-300'}`} aria-hidden />
                            <span className="min-w-0">{child.label}</span>
                          </>
                        )}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function ResourcesClienteleExpandable() {
  const loc = useLocation()
  const activeSummary = loc.pathname === '/analyse-cih/ressources-clientele/synthese'
  const activeResource = RESSOURCES_CLIENTELE_NAV.find((item) =>
    item.kind !== 'group' && loc.pathname === `/analyse-cih/ressources-clientele/${item.slug}`,
  )
  const activePath = new Set<string>()
  let activeAncestor = activeResource
  while (activeAncestor) {
    activePath.add(activeAncestor.slug)
    activeAncestor = activeAncestor.parentSlug
      ? RESSOURCES_CLIENTELE_NAV.find((item) => item.slug === activeAncestor?.parentSlug)
      : undefined
  }
  const [expanded, setExpanded] = useState(Boolean(activeResource))
  const [expandedChildren, setExpandedChildren] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (!activeResource) return
    setExpanded(true)
    setExpandedChildren((current) => {
      const next = { ...current }
      let ancestor = activeResource
      while (ancestor.parentSlug) {
        const parent = RESSOURCES_CLIENTELE_NAV.find((item) => item.slug === ancestor.parentSlug)
        if (!parent) break
        next[parent.slug] = true
        ancestor = parent
      }
      return next
    })
  }, [activeResource])

  function toggleChildren(slug: string, isExpanded: boolean) {
    setExpandedChildren((current) => ({ ...current, [slug]: !isExpanded }))
  }

  function renderResourceItem(item: (typeof RESSOURCES_CLIENTELE_NAV)[number], depth: number): ReactNode {
    const children = RESSOURCES_CLIENTELE_NAV.filter((child) => child.parentSlug === item.slug)
    const isCurrent = activeResource?.slug === item.slug
    const isInActivePath = activePath.has(item.slug)
    const childrenExpanded = expandedChildren[item.slug] ?? isInActivePath
    const controlId = `ressources-clientele-${item.slug}-children`
    const rowSize = depth === 0 ? 'px-2 py-1.5 text-[12px]' : depth > 2 ? 'px-2 py-1 text-[10px]' : 'px-2 py-1.5 text-[11px]'
    const itemWeight = depth === 0 ? 'font-semibold' : 'font-normal'

    if (item.kind === 'group') {
      return (
        <div key={item.slug}>
          <button
            type="button"
            aria-expanded={childrenExpanded}
            aria-controls={controlId}
            onClick={() => toggleChildren(item.slug, childrenExpanded)}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[10px] font-normal uppercase tracking-[0.08em] text-zinc-600 transition-colors hover:bg-zinc-200/70 hover:text-zinc-800"
          >
            <span className="size-1.5 shrink-0 rounded-full bg-zinc-400" aria-hidden />
            <span className="min-w-0 flex-1">{item.label}</span>
            <ChevronDown size={13} className={`shrink-0 text-zinc-400 transition-transform duration-200 ${childrenExpanded ? '' : '-rotate-90'}`} aria-hidden />
          </button>
          {children.length > 0 && childrenExpanded && (
            <div id={controlId} className={`ml-3 mt-0.5 space-y-0.5 border-l py-0.5 pl-2 ${isInActivePath ? 'border-orange-200/80' : 'border-zinc-200/80'}`} role="group" aria-label={item.label}>
              {children.map((child) => renderResourceItem(child, depth + 1))}
            </div>
          )}
        </div>
      )
    }

    const to = `/analyse-cih/ressources-clientele/${item.slug}`
    const linkClass = `flex min-w-0 flex-1 items-start gap-2 rounded-md ${rowSize} ${itemWeight} leading-snug transition-colors ${
      isCurrent
        ? 'bg-orange-100 text-brand'
        : isInActivePath
          ? 'bg-zinc-200/60 text-zinc-800'
          : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
    }`

    return (
      <div key={item.slug}>
        <div className="flex items-center gap-0.5">
          <NavLink to={to} aria-current={isCurrent ? 'page' : undefined} className={linkClass}>
            <span className={`mt-[5px] size-1.5 shrink-0 rounded-full ${isCurrent ? 'bg-brand' : isInActivePath ? 'bg-orange-300' : 'bg-zinc-300'}`} aria-hidden />
            <span className="min-w-0">{item.label}</span>
          </NavLink>
          {children.length > 0 && (
            <button
              type="button"
              aria-label={`${childrenExpanded ? 'Masquer' : 'Afficher'} les sous-rubriques de ${item.label}`}
              aria-expanded={childrenExpanded}
              aria-controls={controlId}
              title={`${childrenExpanded ? 'Masquer' : 'Afficher'} les sous-rubriques`}
              onClick={() => toggleChildren(item.slug, childrenExpanded)}
              className="flex size-6 shrink-0 items-center justify-center rounded text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <ChevronDown size={13} className={`transition-transform duration-200 ${childrenExpanded ? '' : '-rotate-90'}`} aria-hidden />
            </button>
          )}
        </div>
        {children.length > 0 && childrenExpanded && (
          <div id={controlId} className={`ml-3 mt-0.5 space-y-0.5 border-l py-0.5 pl-2 ${isInActivePath ? 'border-orange-200/80' : 'border-zinc-200/80'}`} role="group" aria-label={`Sous-rubriques ${item.label}`}>
            {children.map((child) => renderResourceItem(child, depth + 1))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="rounded-md">
      <div className="flex items-center gap-0.5">
        <NavLink
          to="/analyse-cih/ressources-clientele/synthese"
          onClick={() => setExpanded(true)}
          aria-current={activeSummary ? 'page' : undefined}
          className={`flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-2 text-[13px] font-medium transition-colors ${
            activeSummary
              ? 'bg-orange-100 text-brand'
              : expanded || Boolean(activeResource)
                ? 'bg-zinc-200/60 text-zinc-800'
                : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
          }`}
        >
          <Wallet className="size-[15px] shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 leading-snug">Ressources Clientèle</span>
        </NavLink>
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-label={`${expanded ? 'Masquer' : 'Afficher'} les rubriques Ressources Clientèle`}
          aria-expanded={expanded}
          aria-controls="ressources-clientele-sous-menu"
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          <ChevronDown className={`size-3.5 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} aria-hidden />
        </button>
      </div>

      {expanded && (
        <div
          id="ressources-clientele-sous-menu"
          className="ml-4 mt-1 space-y-0.5 border-l border-zinc-300/80 py-1 pl-2"
          role="group"
          aria-label="Rubriques Ressources Clientèle"
        >
          {RESSOURCES_CLIENTELE_NAV.filter((item) => !item.parentSlug && item.kind !== 'summary').map((item) => renderResourceItem(item, 0))}
        </div>
      )}
    </div>
  )
}

export function Sidebar({ mobileOpen = false, onNavigate }: { mobileOpen?: boolean; onNavigate?: () => void }) {
  return (
    <aside id="portal-sidebar" className={`${mobileOpen ? 'flex' : 'hidden'} absolute left-0 top-[74px] z-40 max-h-[calc(100dvh-74px)] w-64 shrink-0 flex-col overflow-y-auto border-r border-zinc-200/80 bg-[#f3f4f6] px-3 py-6 md:static md:flex md:max-h-none`} onClick={(event) => { if (event.target instanceof Element && event.target.closest('a')) onNavigate?.() }}>
      <div className="mb-8 px-2">
        <p className="text-[15px] font-bold leading-tight text-brand">
          Portail Financial Analyst
        </p>
        <p className="mt-1 text-xs font-medium text-zinc-500">CIH BANK</p>
      </div>
      <nav className="flex flex-col gap-1" aria-label="Navigation principale">
        <AnalyseCihExpandable />
        {OTHER_NAV.map((item) => (
          <NavItem key={item.to} to={item.to} label={item.label} icon={item.icon} />
        ))}
      </nav>
    </aside>
  )
}
