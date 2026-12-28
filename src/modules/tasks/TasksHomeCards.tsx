import { TasksHomeCard } from './TasksHomeCard'
import { PrayersHomeCard } from './prayers/PrayersHomeCard'

/** The report's cards from Tasks: the day's tasks, then the prayers (while tracked), each a card of its own. */
export function TasksHomeCards() {
  return (
    <>
      <TasksHomeCard />
      <PrayersHomeCard />
    </>
  )
}
