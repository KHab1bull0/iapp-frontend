import { lazy } from 'react'

// The pages' code, loaded on demand; the menu's pages also ahead of a visit (prefetch.ts).
export const loadToday = () => import('./today')
export const loadAll = () => import('./all')

export const TodayPage = lazy(() => loadToday().then((m) => ({ default: m.TodayPage })))
export const AllTasksPage = lazy(() => loadAll().then((m) => ({ default: m.AllTasksPage })))
export const TaskFormPage = lazy(() => import('./form').then((m) => ({ default: m.TaskFormPage })))
export const ReviewPage = lazy(() => import('./review').then((m) => ({ default: m.ReviewPage })))
export const TaskDetailPage = lazy(() => import('./detail').then((m) => ({ default: m.TaskDetailPage })))
export const TaskSettingsPage = lazy(() => import('./settings').then((m) => ({ default: m.TaskSettingsPage })))
export const PrayersPage = lazy(() => import('./prayers').then((m) => ({ default: m.PrayersPage })))
