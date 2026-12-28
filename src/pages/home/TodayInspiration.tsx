import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Feather } from 'lucide-react'
import { fetchTodayInspiration, todayInspirationKey } from '@/core/api/inspirations'
import { useToday } from '@/core/hooks/useToday'
import { useCoreT } from '@/core/i18n/useCoreT'
import s from './HomePage.module.scss'

/** What the slot looked like last time: while it loads, it holds that shape, so Home doesn't jump. */
const SHAPE_KEY = 'iapp:inspiration-shape'

/** At the top of Home: one of the user's own entries, the same all day; its kind first, quietly. */
export function TodayInspiration() {
  const t = useCoreT().settings.inspiration
  const today = useToday()
  const { data: entry, isLoading } = useQuery({
    queryKey: todayInspirationKey(today),
    queryFn: () => fetchTodayInspiration(today),
  })

  if (isLoading) {
    if (localStorage.getItem(SHAPE_KEY) !== 'empty') {
      return <div className={s.inspiration} aria-busy="true" />
    }
    // The empty link itself, unseen: exactly its height on any screen.
    return (
      <span className={s.inspirationEmpty} style={{ visibility: 'hidden' }} aria-busy="true">
        <Feather size={16} aria-hidden /> {t.homeEmpty} <ChevronRight size={16} aria-hidden />
      </span>
    )
  }
  localStorage.setItem(SHAPE_KEY, entry ? 'filled' : 'empty')
  if (!entry) {
    return (
      <Link to="/settings/inspirations" className={s.inspirationEmpty}>
        <Feather size={16} aria-hidden /> {t.homeEmpty} <ChevronRight size={16} aria-hidden />
      </Link>
    )
  }
  return (
    <figure className={s.inspiration}>
      {/* A quill (words the user wrote for themselves) and what kind they are, quietly, on one line. */}
      <div className={s.inspirationHead}>
        <Feather size={16} className={s.inspirationIcon} aria-hidden />
        {/* None is a Note, as in the reminders. */}
        <figcaption className={s.inspirationKind}>{t.kinds[entry.kind ?? 'note']}</figcaption>
      </div>
      <blockquote className={s.inspirationText}>{entry.text}</blockquote>
    </figure>
  )
}
