import clsx from 'clsx'
import { NavLink, Outlet } from 'react-router'
import { isMockMode } from '../api'

const navClass = ({ isActive }: { isActive: boolean }) =>
  clsx(
    'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
    isActive ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:text-slate-900',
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
          <NavLink to="/upload" className={navClass}>
            Upload
          </NavLink>
          <NavLink to="/documents" className={navClass}>
            Documents
          </NavLink>
          <NavLink to="/demo" className={navClass}>
            Demo
          </NavLink>
        </nav>
        {isMockMode && (
          <span
            className="ml-auto rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-amber-800 ring-1 ring-amber-200"
            title="Running on bundled sample data. Changes reset when you reload the page."
          >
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
