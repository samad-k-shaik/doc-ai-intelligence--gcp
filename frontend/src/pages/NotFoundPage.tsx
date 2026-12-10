import { Link } from 'react-router'
import { buttonClass } from '../components/buttonClass'

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center motion-safe:animate-enter">
      <p className="text-sm font-semibold text-indigo-600">404</p>
      <h1 className="mt-2 text-xl font-semibold">Page not found</h1>
      <Link to="/documents" className={buttonClass('primary', 'md', 'mt-6')}>
        Go to documents
      </Link>
    </div>
  )
}
