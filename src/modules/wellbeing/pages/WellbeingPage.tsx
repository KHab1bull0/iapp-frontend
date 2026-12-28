import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, RefreshCw, Smile } from 'lucide-react'
import { EmptyState } from '@/core/components/ui/EmptyState'
import { Skeleton, SkeletonGroup } from '@/core/components/ui/Skeleton'
import { useToday } from '@/core/hooks/useToday'
import { useDayLabel } from '@/core/hooks/useDayLabel'
import { useLang } from '@/core/i18n'
import { fetchDays, wellbeingKeys, type Day, type Sleep } from '../api/wellbeing'
import { SleepLine } from '../components/SleepLine'
import { SleepSheet } from '../components/SleepSheet'
import { MoodSheet } from '../components/MoodSheet'
import { addDays, clockOf, formatMinutes } from '../lib/sleep'
import { useWellbeingT } from '../i18n'
import { HOLAT_DAYS as DAYS } from '../lib/ranges'
import s from './WellbeingPage.module.scss'


/** The days while they load: each a card of the same size, its label, a line and two chips. */
function DaysSkeleton({ label }: { label: string }) {
  return (
    <SkeletonGroup label={label}>
      {/* Shapes only: hidden from screen readers, which hear the group's "Loading…". */}
      <ul className={s.days} aria-hidden>
        {Array.from({ length: DAYS }, (_, i) => (
          <li key={i} className={s.day}>
            <div className={s.dayHead}>
              <Skeleton width={i % 2 ? 72 : 96} height="var(--lh-ui)" />
              <Skeleton width={i % 3 ? 64 : 0} height="var(--lh-ui)" />
            </div>
            <Skeleton width="45%" height="var(--lh-meta)" />
            <div className={s.actions}>
              <Skeleton width={110} height={28} radius="var(--radius-pill)" />
              <Skeleton width={84} height={28} radius="var(--radius-pill)" />
            </div>
          </li>
        ))}
      </ul>
    </SkeletonGroup>
  )
}

/**
 * Holat: the last two weeks, newest first. Each day its sleeps on a time
 * line, how long in all, and the mood it ended with.
 */
export function WellbeingPage() {
  const t = useWellbeingT()
  const { lang } = useLang()
  const today = useToday()
  const dayLabel = useDayLabel()
  const from = addDays(today, -(DAYS - 1))
  const { data, isError, refetch } = useQuery({
    queryKey: wellbeingKeys.days(from, today),
    queryFn: () => fetchDays(from, today),
  })
  // The open form: a sleep of a day (new or one to change), or a day's mood.
  const [sleepOf, setSleepOf] = useState<{ day: string; sleep: Sleep | null } | null>(null)
  const [moodOf, setMoodOf] = useState<Day | null>(null)

  return (
    <div className={s.page}>
      <header className={s.head}>
        <h1 className={s.title}>{t.title}</h1>
        <p className={s.sub}>{t.sub}</p>
      </header>
      {isError ? (
        <EmptyState title={t.failed} action={{ label: t.retry, icon: RefreshCw, onClick: () => void refetch() }} />
      ) : !data ? (
        <DaysSkeleton label={t.loading} />
      ) : (
        <ul className={s.days} aria-label={t.days}>
          {[...data].reverse().map((d) => (
            <li key={d.day} className={s.day}>
              <div className={s.dayHead}>
                <span className={s.dayLabel}>{dayLabel(d.day)}</span>
                <span className={s.dayFacts}>
                  {d.sleeps.length > 0 && <span className={s.total}>{formatMinutes(d.sleepMinutes, lang)}</span>}
                  {d.mood && <span className={s.mood}>{t.moodOf(d.mood.score)}</span>}
                </span>
              </div>
              {d.sleeps.length > 0 ? (
                <SleepLine day={d.day} sleeps={d.sleeps} />
              ) : (
                !d.mood && <span className={s.muted}>{t.nothing}</span>
              )}
              {d.mood?.note && <p className={s.note}>{d.mood.note}</p>}
              {/* The day's sleeps to open, then add another or rate the day. */}
              <div className={s.actions}>
                {d.sleeps.map((sl) => (
                  <button key={sl.id} type="button" className={s.chip} onClick={() => setSleepOf({ day: d.day, sleep: sl })}>
                    {clockOf(sl.start)}–{clockOf(sl.end)} · {formatMinutes(sl.minutes, lang)}
                  </button>
                ))}
                <button type="button" className={s.chip} onClick={() => setSleepOf({ day: d.day, sleep: null })}>
                  <Plus size={14} aria-hidden /> {t.addSleep}
                </button>
                <button type="button" className={s.chip} onClick={() => setMoodOf(d)}>
                  <Smile size={14} aria-hidden /> {t.mood}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <SleepSheet open={sleepOf !== null} day={sleepOf?.day ?? today} sleep={sleepOf?.sleep} onClose={() => setSleepOf(null)} />
      <MoodSheet open={moodOf !== null} day={moodOf?.day ?? today} mood={moodOf?.mood} onClose={() => setMoodOf(null)} />
    </div>
  )
}
