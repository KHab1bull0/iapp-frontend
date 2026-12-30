import type React from 'react'
import { useTasksT } from '@/modules/tasks/i18n'
import { DoneRow, OpenRow } from './rows'
import type { TodayViewProps } from './types'
import s from './Views.module.scss'

/**
 * Each group a column of its own, side by side (sideways on a phone), with
 * how far through it the day is; the ungrouped ones in a column of theirs.
 * The chips on top jump to a column.
 */
export function GroupsView(p: TodayViewProps) {
  const t = useTasksT()
  const v = t.todayViews.groups
  const ids = new Set(p.groups.map((g) => g.id))
  const inGroup = (groupId: string | null) => (groupId && ids.has(groupId) ? groupId : 'none')
  const columns = [
    ...p.groups.map((g) => ({ key: g.id, name: g.name, color: g.color })),
    { key: 'none', name: t.group.none, color: null as string | null },
  ]
    .map((c) => ({
      ...c,
      open: p.due.filter((x) => inGroup(x.groupId) === c.key),
      done: p.done.filter((d) => inGroup(d.task.groupId) === c.key),
    }))
    .filter((c) => c.open.length + c.done.length > 0)

  const jump = (key: string) =>
    document.getElementById(`group-col-${key}`)?.scrollIntoView?.({ behavior: 'smooth', inline: 'start', block: 'nearest' })

  return (
    <div className={s.stack}>
      <div className={s.chipRow} role="group" aria-label={v.label}>
        {columns.map((c) => (
          <button key={c.key} type="button" className={s.groupChip} onClick={() => jump(c.key)}>
            <span className={s.dot} style={c.color ? { background: c.color } : undefined} aria-hidden />
            {c.name}
            <span className={s.chipCount}>{v.progress(c.done.length, c.open.length + c.done.length)}</span>
          </button>
        ))}
      </div>
      <div className={s.columns}>
        {columns.map((c) => {
          const all = c.open.length + c.done.length
          return (
            <section
              key={c.key}
              id={`group-col-${c.key}`}
              className={s.column}
              aria-label={c.name}
              style={c.color ? ({ '--accent': c.color } as React.CSSProperties) : undefined}
            >
              <div className={s.columnHead}>
                <span className={s.dot} style={c.color ? { background: c.color } : undefined} aria-hidden />
                <h2 className={s.columnTitle}>{c.name}</h2>
                <span className={s.columnCount}>{v.progress(c.done.length, all)}</span>
              </div>
              <div className={s.bar} aria-hidden>
                <span className={s.barFill} style={{ width: `${Math.round((c.done.length / all) * 100)}%` }} />
              </div>
              <div className={s.card}>
                {c.open.map((task) => (
                  <OpenRow key={task.id} task={task} p={p} />
                ))}
                {c.done.map((item) => (
                  <DoneRow key={item.completionId} item={item} p={p} />
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
