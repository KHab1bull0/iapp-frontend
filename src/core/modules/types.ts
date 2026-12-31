import type { ComponentType, ReactNode } from 'react'
import type { QueryClient } from '@tanstack/react-query'
import type { LucideIcon } from 'lucide-react'
import type { RouteObject } from 'react-router-dom'
import type { Text } from '@/core/i18n'

/** A page of a module, shown in its sidebar group and its mobile tabs. */
export interface ModulePage {
  label: Text
  /** Absolute, e.g. '/finance/transactions'. */
  path: string
  icon: LucideIcon
  /** Match the path exactly (the module's overview page). */
  end?: boolean
  /**
   * A hook giving the count shown beside the page in the sidebar (what's
   * waiting there), or null for none. Called on every render of the sidebar.
   */
  useBadge?: () => number | null
  /** "+" shows on this page (and its sub-pages), adding the module's first quick-add thing. */
  adds?: boolean
  /**
   * Fetches the page's code and its first data ahead (into the query cache),
   * so a first visit opens whole instead of empty and then jumping. Run once
   * the app is idle, and again when a pointer comes to the page's link.
   */
  prefetch?: (ctx: PrefetchContext) => void
}

/** What a page's prefetch gets: the app's query cache and the user's day. */
export interface PrefetchContext {
  qc: QueryClient
  today: string
}

/**
 * Something a module lets you add from anywhere: the "+" in the bottom bar,
 * the desktop sidebar's Add button and the command palette all list these.
 */
export interface QuickAddAction {
  /** Unique across modules, e.g. 'finance.transaction'. */
  id: string
  label: Text
  icon: LucideIcon
  /** Phones: the module's add page (full-screen, outside the app shell). */
  to: string
  /** Desktop: the module's add dialog/panel, opened over the current page. */
  /** Opened over the page on desktop; without one, the action always goes to `to`. */
  Editor?: ComponentType<{ open: boolean; onOpenChange: (open: boolean) => void }>
}

/**
 * Everything the shell needs to know about a module. Navigation, routes, the
 * FAB, the mobile header, Settings and the home page all read MODULES; none of
 * them names a module.
 */
export interface ModuleManifest {
  /** Stable: used in URLs, the API prefix and (later) cross-module links. */
  id: string
  /** Shown in navigation; give both languages. */
  name: Text
  icon: LucideIcon
  /** Always '/' + id. */
  basePath: string
  pages: ModulePage[]
  /** Relative to basePath, rendered inside AppLayout. */
  routes: RouteObject[]
  /** Relative to basePath, rendered outside AppLayout (full-screen tasks). */
  fullscreenRoutes?: RouteObject[]
  /** Wraps the whole app, for state shared between this module's pages and the shell. */
  provider?: ComponentType<{ children: ReactNode }>
  homeCard?: ComponentType
  /**
   * Its place among the modules on the phone's bottom bar, lowest first
   * (Holat asks for 0, the slot after Home); without one, the registry's order.
   * The sidebar keeps the registry's order.
   */
  bottomNavOrder?: number
  /**
   * The page the module opens on from the bottom bar and Home: one of its
   * pages' paths. Without one, its basePath (the index route).
   */
  entry?: string
  quickAdd?: QuickAddAction[]
  /** The module's own settings page, listed under Modules in Settings. */
  settingsPath?: string
}

export type BottomNavItem =
  | { kind: 'home' }
  | { kind: 'menu' }
  | { kind: 'module'; module: ModuleManifest }
  /** Inside a module: one of its pages. */
  | { kind: 'page'; page: ModulePage }
  /** Inside a module: the gear to its own settings. */
  | { kind: 'settings'; path: string }
