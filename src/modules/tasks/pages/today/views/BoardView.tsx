import { TaskRow } from '@/modules/tasks/components/TaskRow'
import type { Task } from '@/modules/tasks/api/tasks'
import { useTasksT } from '@/modules/tasks/i18n'
import { DoneRow } from './rows'
import type { TodayViewProps } from './types'
import s from './Views.module.scss'

/**
 * Today as a board, Jira-like: To do, In progress, Done. A card's status is
 * changed in its unfolded part (a select); its tick moves it to Done (a
 * measured one asks how much), and a done card's tick takes it back.
 */
export function BoardView(p: TodayViewProps) {
  const t = useTasksT().status
  const todo = p.due.filter((x) => (x.status ?? 'todo') === 'todo')
  const doing = p.due.filter((x) => x.status === 'in_progress')

  const card = (task: Task) => (
    <div key={task.id} className={s.boardCard}>
      <TaskRow
        task={task}
        today={p.today}
        busy={p.busy(task.id)}
        groupColor={p.groupColor(task)}
        measure={p.openMeasure(task)}
        onToggle={p.tick}
        onOpen={p.onOpen}
        onEdit={p.onEdit}
      />
    </div>
  )

  const columns = [
    { key: 'todo', name: t.todo, n: todo.length, body: todo.map(card) },
    { key: 'in_progress', name: t.in_progress, n: doing.length, body: doing.map(card) },
    {
      key: 'done',
      name: t.done,
      n: p.done.length,
      body: p.done.map((item) => (
        <div key={item.completionId} className={s.boardCard}>
          <DoneRow item={item} p={p} />
        </div>
      )),
    },
  ]

  return (
    <div className={s.columns}>
      {columns.map((c) => (
        <section key={c.key} className={s.column} aria-label={c.name}>
          <div className={s.columnHead}>
            <span className={s[`boardDot_${c.key}`]} aria-hidden />
            <h2 className={s.columnTitle}>{c.name}</h2>
            <span className={s.columnCount}>{c.n}</span>
          </div>
          <div className={s.boardList}>{c.body}</div>
        </section>
      ))}
    </div>
  )
}
