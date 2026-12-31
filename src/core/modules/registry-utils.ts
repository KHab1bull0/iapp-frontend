import type { BottomNavItem, ModuleManifest, QuickAddAction } from './types'

const ID_PATTERN = /^[a-z][a-z0-9-]*$/

/** Top-level paths the shell owns; a module may not take them. */
const RESERVED_IDS = new Set(['home', 'settings', 'auth', 'menu'])

/**
 * Bottom nav has five slots (Material's and iOS's upper limit): Home, three
 * for modules and Settings last ("+" floats above the bar's right end
 * instead). Settings has a slot of its own, reachable from anywhere, not
 * only behind the avatar on Home.
 */
const MAX_BOTTOM_NAV_MODULES = 3
const MAX_BOTTOM_NAV_ITEMS = 5

/** Throws on the first registry mistake, so it surfaces at startup rather than as a broken route. */
/** Where a module opens: its entry page, else its basePath. */
export const entryOf = (m: ModuleManifest): string => m.entry ?? m.basePath

export function validateRegistry(modules: ModuleManifest[]): void {
  const seen = new Set<string>()
  for (const m of modules) {
    if (!ID_PATTERN.test(m.id)) throw new Error(`Module id "${m.id}" must match ${ID_PATTERN}`)
    if (RESERVED_IDS.has(m.id)) throw new Error(`Module id "${m.id}" is reserved by the shell`)
    if (seen.has(m.id)) throw new Error(`Duplicate module id "${m.id}"`)
    if (m.basePath !== `/${m.id}`) {
      throw new Error(`Module "${m.id}" basePath must be "/${m.id}", got "${m.basePath}"`)
    }
    if (m.entry && !m.pages.some((p) => p.path === m.entry)) {
      throw new Error(`Module "${m.id}" entry "${m.entry}" is not one of its pages`)
    }
    seen.add(m.id)
  }
}

export function activeModule(modules: ModuleManifest[], pathname: string): ModuleManifest | undefined {
  return modules.find((m) => pathname === m.basePath || pathname.startsWith(`${m.basePath}/`))
}

/**
 * Whether pathname is one of the module's menu pages. A module can keep routes
 * out of its menu (finance's settings, reached from Settings); those get no
 * desktop top bar.
 */
export function isModulePage(module: ModuleManifest, pathname: string): boolean {
  return module.pages.some(({ path, end }) =>
    end ? pathname === path : pathname === path || pathname.startsWith(`${path}/`),
  )
}

/** The module page `pathname` is on (its overview page only on an exact match). */
export function activePage(module: ModuleManifest, pathname: string) {
  // Longest path first, so /tasks/all wins over /tasks.
  return [...module.pages]
    .sort((a, b) => b.path.length - a.path.length)
    .find(({ path, end }) => (end ? pathname === path : pathname === path || pathname.startsWith(`${path}/`)))
}

/**
 * The phone's bottom bar. Outside a module: Home and the modules. Inside one
 * (`current`): Home and that module's own pages, so its menu sits under the
 * thumb instead of at the top; its settings gear too when a slot is left
 * (otherwise it is reached from Settings → Modules).
 */
export function bottomNavItems(modules: ModuleManifest[], current?: ModuleManifest): BottomNavItem[] {
  if (current) {
    const room = MAX_BOTTOM_NAV_ITEMS - 1
    const pages = current.pages.slice(0, room).map((page): BottomNavItem => ({ kind: 'page', page }))
    const gear: BottomNavItem[] =
      current.settingsPath && pages.length < room ? [{ kind: 'settings', path: current.settingsPath }] : []
    return [{ kind: 'home' }, ...pages, ...gear]
  }
  // Those that ask for a place first, by it; the rest as registered (a stable sort).
  const ordered = [...modules].sort(
    (a, b) => (a.bottomNavOrder ?? Infinity) - (b.bottomNavOrder ?? Infinity),
  )
  const shown =
    ordered.length <= MAX_BOTTOM_NAV_MODULES ? ordered : ordered.slice(0, MAX_BOTTOM_NAV_MODULES - 1)
  return [
    { kind: 'home' },
    ...shown.map((module): BottomNavItem => ({ kind: 'module', module })),
    ...(shown.length < modules.length ? [{ kind: 'menu' } as const] : []),
    { kind: 'settings', path: '/settings' },
  ]
}

/**
 * Every module's quick-add actions, those of `current` (the module on screen)
 * first: on the Finance page "+" offers a transaction before a task.
 */
/**
 * Where "+" shows: the all-modules add on Home only; inside a module, only on
 * its pages marked `adds`, where it adds that module's first thing.
 */
export function addHere(
  modules: ModuleManifest[],
  pathname: string,
): { global: boolean; action?: QuickAddAction } {
  if (pathname === '/') return { global: true }
  const module = activeModule(modules, pathname)
  const action = module?.quickAdd?.[0]
  if (!module || !action || !activePage(module, pathname)?.adds) return { global: false }
  return { global: false, action }
}

export function quickAddActions(modules: ModuleManifest[], current?: ModuleManifest): QuickAddAction[] {
  const ordered = current ? [current, ...modules.filter((m) => m !== current)] : modules
  return ordered.flatMap((m) => m.quickAdd ?? [])
}

// Pre-module URLs, still opened by installed PWAs and bookmarks. Remove once
// those have updated (docs/adding-a-module.md).
const LEGACY_ROUTES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^\/transactions\/?$/, () => '/finance/transactions'],
  [/^\/transactions\/new\/?$/, () => '/finance/transactions/new'],
  [/^\/transactions\/([^/]+)\/edit\/?$/, (m) => `/finance/transactions/${m[1]}/edit`],
]

export function legacyRedirect(pathname: string, search: string): string | null {
  for (const [pattern, to] of LEGACY_ROUTES) {
    const match = pathname.match(pattern)
    if (match) return to(match) + search
  }
  return null
}
