import { useEffect, useState } from 'react'
import clsx from 'clsx'
import { useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { BottomNav } from './BottomNav'
import { useHideOnScroll } from '@/core/hooks/useHideOnScroll'
import { CommandPalette } from './CommandPalette'
import { DesktopTopBar } from './DesktopTopBar'
import { ShortcutsDialog } from './ShortcutsDialog'
import { RouteSuspense } from '@/core/components/RouteSuspense'
import { usePrefetchPages } from '@/core/modules/prefetch'
import { activeModule, isModulePage } from '@/core/modules/registry-utils'
import type { ModuleManifest } from '@/core/modules/types'
import { QuickAddProvider } from '@/core/quickAdd/QuickAddProvider'
import { isDialogOpen, isTyping } from '@/core/lib/dom'
import { usePushBridge } from '@/core/notifications/usePushBridge'
import s from './AppLayout.module.scss'

const SIDEBAR_KEY = 'iapp-sidebar-collapsed'

interface AppLayoutProps {
  /** Passed in from App so core never imports a module. */
  modules: ModuleManifest[]
}

export function AppLayout({ modules }: AppLayoutProps) {
  // Remembered on this device: a folded sidebar stays folded.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === '1')
  useEffect(() => {
    localStorage.setItem(SIDEBAR_KEY, sidebarCollapsed ? '1' : '0')
  }, [sidebarCollapsed])
  const [paletteOpen, setPaletteOpen] = useState(false)
  usePushBridge()
  // Every page's code and first data, once the app is idle: first visits open whole.
  usePrefetchPages(modules)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const { pathname } = useLocation()
  const active = activeModule(modules, pathname)
  const onModulePage = Boolean(active && isModulePage(active, pathname))

  // "?" lists the shortcuts, "/" jumps to the page's search, "[" folds the sidebar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey || isDialogOpen()) return
      if (e.key === '?') {
        e.preventDefault()
        setShortcutsOpen(true)
      } else if (e.key === '/') {
        // The visible one: a page can keep a phone and a desktop search side by side.
        const search = Array.from(document.querySelectorAll<HTMLInputElement>('[data-page-search]')).find(
          (el) => el.offsetParent !== null,
        )
        if (search) {
          e.preventDefault()
          search.focus()
        }
      } else if (e.key === '[') {
        setSidebarCollapsed((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Phones: the bottom nav slides away while scrolling down.
  const barsHidden = useHideOnScroll(pathname)

  return (
    <QuickAddProvider modules={modules}>
      <div className={clsx(s.app, sidebarCollapsed && s.collapsed)}>
        <Sidebar
          modules={modules}
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed((v) => !v)}
          onSearch={() => setPaletteOpen(true)}
        />

        <main className={s.main}>
          <div className={s.scroll}>
            {active && onModulePage && (
              <DesktopTopBar module={active} pathname={pathname} onShortcuts={() => setShortcutsOpen(true)} />
            )}
            {/* Inside the shell, so the sidebar and bars stay put while a page loads.
                Keyed by the path: a new page is a new box, so its blocks come in afresh. */}
            <div key={pathname} className={s.pageEnter} data-testid="page-enter">
              <RouteSuspense />
            </div>
          </div>

          {/* Inside a module it lists that module's pages in place of the modules. */}
          <BottomNav modules={modules} current={active} hidden={barsHidden} />
        </main>
      </div>
      <CommandPalette modules={modules} open={paletteOpen} onOpenChange={setPaletteOpen} />
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </QuickAddProvider>
  )
}
