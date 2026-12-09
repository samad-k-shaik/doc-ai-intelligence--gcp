import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Layout } from './components/Layout'
import { UploadsProvider } from './features/upload/UploadsProvider'
import { DocumentsPage } from './pages/DocumentsPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { UploadPage } from './pages/UploadPage'

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/documents" replace /> },
      { path: 'upload', element: <UploadPage /> },
      { path: 'documents', element: <DocumentsPage /> },
      {
        path: 'documents/:id',
        // PDF.js is large, so the review screen loads on first use.
        lazy: async () => ({ Component: (await import('./pages/ReviewPage')).ReviewPage }),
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
