import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, RefreshCw, Smile } from 'lucide-react'
import { EmptyState } from '@/core/components/ui/EmptyState'
import { useToday } from '@/core/hooks/useToday'
import { useDayLabel } from '@/core/hooks/useDayLabel'
import { useLang } from '@/core/i18n'
import { fetchDays, wellbeingKeys, type Day, type Sleep } from '../api/wellbeing'
import { SleepLine } from '../components/SleepLine'
import { SleepSheet } from '../components/SleepSheet'
import { MoodSheet } from '../components/MoodSheet'
import { addDays, clockOf, formatMinutes } from '../lib/sleep'
import { useWellbeingT } from '../i18n'
import s from './WellbeingPage.module.scss'

/** How many days back the page shows. */
const DAYS = 14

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
        <p className={s.muted}>{t.loading}</p>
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
