import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import App from './App'
import './index.css'

const queryClient = new QueryClient()

const rootRoute = createRootRoute({
  component: () => <App />
})
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/'
})
const routeTree = rootRoute.addChildren([indexRoute])
const router = createRouter({ routeTree })

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </React.StrictMode>,
)
