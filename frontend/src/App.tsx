import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Layout } from './components/Layout'
import { Spinner } from './components/Spinner'
import { UploadsProvider } from './features/upload/UploadsProvider'
import { DocumentsPage } from './pages/DocumentsPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { UploadPage } from './pages/UploadPage'

const router = createBrowserRouter([
  {
    element: <Layout />,
    // Shown for a moment when the first page opened is a lazy-loaded one (Review, Demo).
    hydrateFallbackElement: <PageLoading />,
    children: [
      { index: true, element: <Navigate to="/documents" replace /> },
      { path: 'upload', element: <UploadPage /> },
      { path: 'documents', element: <DocumentsPage /> },
      {
        path: 'documents/:id',
        // PDF.js is large, so the review screen loads on first use.
        lazy: async () => ({ Component: (await import('./pages/ReviewPage')).ReviewPage }),
      },
      {
        path: 'demo',
        lazy: async () => ({ Component: (await import('./pages/DemoPage')).DemoPage }),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export function App() {
  return (
    <UploadsProvider>
      <RouterProvider router={router} />
    </UploadsProvider>
  )
}

function PageLoading() {
  return (
    <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-500">
      <Spinner /> Loading…
    </div>
  )
}
