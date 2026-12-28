import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Skeleton } from '@/core/components/ui/Skeleton'
import { Moon, Smile } from 'lucide-react'
import { HomeCard } from '@/core/components/HomeCard'
import { useToday } from '@/core/hooks/useToday'
import { useLang } from '@/core/i18n'
import { fetchDays, wellbeingKeys } from './api/wellbeing'
import { SleepSheet } from './components/SleepSheet'
import { MoodSheet } from './components/MoodSheet'
import { formatMinutes } from './lib/sleep'
import { useWellbeingT } from './i18n'
import s from './WellbeingHomeCard.module.scss'

/** From this hour the day is ending: the card asks for its mood. */
const EVENING = 18

/**
 * Home: today's check-in. In the morning it asks for the sleep, in the
 * evening for the mood; what is given shows as one line (7 h 50 m · 8/10).
 */
export function WellbeingHomeCard() {
  const t = useWellbeingT()
  const { lang } = useLang()
  const today = useToday()
  const [form, setForm] = useState<'sleep' | 'mood' | null>(null)
  const { data } = useQuery({
    queryKey: wellbeingKeys.days(today, today),
    queryFn: () => fetchDays(today, today),
  })
  const day = data?.[0]
  const hasSleep = !!day && day.sleeps.length > 0
  const evening = new Date().getHours() >= EVENING
  const ask = !day ? null : !hasSleep ? 'sleep' : !day.mood && evening ? 'mood' : null

  return (
    <HomeCard icon={Moon} title={t.title} to="/wellbeing" linkLabel={t.card.open}>
      <div className={s.body}>
        {!data && (
          // The question and its button, as they usually come.
          <div className={s.ask} aria-busy="true">
            <Skeleton width="45%" height="var(--lh-ui)" />
            <Skeleton width={150} height={52} radius="var(--radius-md)" />
          </div>
        )}
        {(hasSleep || day?.mood) && (
          <div className={s.summary}>
            {hasSleep && (
              <span className={s.fact}>
                <Moon size={14} aria-hidden /> {formatMinutes(day.sleepMinutes, lang)}
              </span>
            )}
            {day?.mood && (
              <span className={s.fact}>
                <Smile size={14} aria-hidden /> {t.moodOf(day.mood.score)}
              </span>
            )}
          </div>
        )}
        {ask && (
          <div className={s.ask}>
            <span className={s.question}>{ask === 'sleep' ? t.card.askSleep : t.card.askMood}</span>
            <button type="button" className={s.button} onClick={() => setForm(ask)}>
              {ask === 'sleep' ? t.card.addSleep : t.card.addMood}
            </button>
          </div>
        )}
      </div>
      <SleepSheet open={form === 'sleep'} day={today} onClose={() => setForm(null)} />
      <MoodSheet open={form === 'mood'} day={today} mood={day?.mood} onClose={() => setForm(null)} />
    </HomeCard>
  )
}
