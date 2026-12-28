import { CalendarCheck, CircleCheck, ListChecks, ListTodo } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import type { ModuleManifest } from '@/core/modules/types'
import { TasksHomeCards } from './TasksHomeCards'
import { useDueCount } from './useDueCount'
import { AllTasksPage, PrayersPage, ReviewPage, TaskDetailPage, TaskFormPage, TaskSettingsPage, TodayPage } from './pages/lazy'
import { TaskDialog } from './components/TaskDialog'
import { prefetchAll, prefetchToday } from './prefetch'

export const tasks: ModuleManifest = {
  id: 'tasks',
  name: { uz: 'Vazifalar', en: 'Tasks' },
  icon: ListChecks,
  basePath: '/tasks',
  pages: [
    // Home · Today · Tasks · gear on the phone's bottom bar; Today is the
    // page the module opens on (its index route). The Stats page went: it
    // wasn't used.
    { label: { uz: 'Bugun', en: 'Today' }, path: '/tasks', icon: CalendarCheck, end: true, useBadge: useDueCount, prefetch: prefetchToday },
    { label: { uz: 'Vazifalar', en: 'Tasks' }, path: '/tasks/all', icon: ListTodo, adds: true, prefetch: prefetchAll },
  ],
  routes: [
    { index: true, element: <TodayPage /> },
    // Where the Stats page was: old bookmarks land on Today.
    { path: 'stats', element: <Navigate to="/tasks" replace /> },
    // Where Today used to be: old bookmarks and the notifications' links.
    { path: 'today', element: <Navigate to="/tasks" replace /> },
    { path: 'all', element: <AllTasksPage /> },
    // Opened from Stats' entry card and the Sunday notification; not a tab of its own.
    { path: 'review', element: <ReviewPage /> },
    // The five daily prayers' counts and days: from Today's prayers card and Tasks settings.
    { path: 'prayers', element: <PrayersPage /> },
    // The gear in the bottom nav and Settings → Modules: the groups, for now.
    { path: 'settings', element: <TaskSettingsPage /> },
  ],
  // Phones add/edit on these pages; desktop opens the panel instead.
  fullscreenRoutes: [
    { path: 'new', element: <TaskFormPage /> },
    { path: ':id/edit', element: <TaskFormPage /> },
    // One task in full (opened from a row): its details and its record.
    { path: ':id', element: <TaskDetailPage /> },
  ],
  homeCard: TasksHomeCards,
  settingsPath: '/tasks/settings',
  quickAdd: [{ id: 'tasks.task', label: { uz: 'Vazifa', en: 'Task' }, icon: CircleCheck, to: '/tasks/new', Editor: TaskDialog }],
}
