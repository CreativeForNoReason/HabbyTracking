import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter, RouterProvider } from 'react-router'
import './index.css'
import { AppShell } from './components/AppShell'
import { requestPersistentStorage } from './db/db'
import { MainScreen } from './screens/MainScreen'
import { EditHabitScreen } from './screens/EditHabitScreen'
import { HabitScreen } from './screens/HabitScreen'
import { NewHabitScreen } from './screens/NewHabitScreen'
import { ArchivedScreen } from './screens/ArchivedScreen'
import { SessionScreen } from './screens/SessionScreen'
import { SettingsScreen } from './screens/SettingsScreen'

// Hash routing: GitHub Pages has no fallback for single-page apps.
const router = createHashRouter([
  {
    element: <AppShell />,
    children: [
      { path: '/', element: <MainScreen /> },
      { path: '/new', element: <NewHabitScreen /> },
      { path: '/habit/:habitId', element: <HabitScreen /> },
      { path: '/habit/:habitId/edit', element: <EditHabitScreen /> },
      { path: '/habit/:habitId/session/:sessionId', element: <SessionScreen /> },
      { path: '/settings', element: <SettingsScreen /> },
      { path: '/archived', element: <ArchivedScreen /> },
    ],
  },
])

void requestPersistentStorage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
