import clsx from 'clsx'
import { Files, Sparkles, Upload, type LucideIcon } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { isMockMode } from '../api'

const NAV: Array<{ to: string; label: string; icon: LucideIcon }> = [
  { to: '/upload', label: 'Upload', icon: Upload },
  { to: '/documents', label: 'Documents', icon: Files },
  { to: '/demo', label: 'Demo', icon: Sparkles },
]

const navClass = ({ isActive }: { isActive: boolean }) =>
  clsx(
    'flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors sm:px-3',
    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  )

export function Layout() {
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
        <NavLink to="/documents" className="flex items-center gap-2 font-semibold text-slate-900 sm:mr-3">
          <img src="/favicon.svg" alt="" className="size-7" />
          <span className="hidden sm:inline">Doc AI Review</span>
        </NavLink>
        <nav className="flex items-center gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={navClass}>
              <Icon aria-hidden className="hidden size-4 sm:block" />
              {label}
            </NavLink>
          ))}
        </nav>
        {isMockMode && (
          <span
            className="ml-auto flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-amber-800 ring-1 ring-amber-200"
            title="Running on bundled sample data. Changes reset when you reload the page."
          >
            <span aria-hidden className="size-1.5 rounded-full bg-amber-500" />
            Mock data
          </span>
        )}
      </header>
      <main className="min-h-0 flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  )
}
