import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter, RouterProvider } from 'react-router'
import './index.css'
import { requestPersistentStorage } from './db/db'
import { MainScreen } from './screens/MainScreen'
import { NewHabitScreen } from './screens/NewHabitScreen'

// Hash routing: GitHub Pages has no fallback for single-page apps.
const router = createHashRouter([
  { path: '/', element: <MainScreen /> },
  { path: '/new', element: <NewHabitScreen /> },
])

void requestPersistentStorage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
