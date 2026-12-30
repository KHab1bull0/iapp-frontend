import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Brain, Eye, Pencil, Trash2 } from 'lucide-react'
import { MEMORY_MAX, fetchMemories, memoryKeys, removeMemory, updateMemory, type Memory } from '@/core/assistant/memories'
import { Sheet } from '@/core/components/ui/Sheet'
import { toast } from '@/core/components/ui/toast'
import { useCoreT } from '@/core/i18n/useCoreT'
import { StatusCard } from './StatusCard'
import s from './settings.module.scss'
import m from './AssistantMemory.module.scss'

/** One kept fact: read, or corrected in place. */
function MemoryRow({ memory }: { memory: Memory }) {
  const t = useCoreT().assistant.memory
  const qc = useQueryClient()
  const [draft, setDraft] = useState<string | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: memoryKeys.all })
  const save = useMutation({
    mutationFn: (text: string) => updateMemory(memory.id, text),
    onSuccess: () => {
      setDraft(null)
      void refresh()
    },
    onError: () => toast(t.failed, 'error'),
  })
  const remove = useMutation({
    mutationFn: () => removeMemory(memory.id),
    onSuccess: () => {
      toast(t.removed)
      void refresh()
    },
    onError: () => toast(t.failed, 'error'),
  })

  if (draft !== null) {
    const text = draft.trim()
    return (
      <li className={m.row}>
        <form
          className={m.form}
          onSubmit={(e) => {
            e.preventDefault()
            if (text) save.mutate(text)
          }}
        >
          <textarea
            className={m.field}
            value={draft}
            maxLength={MEMORY_MAX}
            rows={2}
            onChange={(e) => setDraft(e.target.value)}
            aria-label={t.field}
          />
          <div className={m.actions}>
            <button type="button" className={s.pushSecondary} onClick={() => setDraft(null)}>
              {t.cancel}
            </button>
            <button type="submit" className={s.pushPrimary} disabled={!text || save.isPending}>
              {t.save}
            </button>
          </div>
        </form>
      </li>
    )
  }

  return (
    <li className={m.row}>
      <span className={m.text}>{memory.text}</span>
      <button
        type="button"
        className={m.icon}
        onClick={() => setDraft(memory.text)}
        aria-label={t.editLabel(memory.text)}
        title={t.edit}
      >
        <Pencil size={16} aria-hidden />
      </button>
      <button
        type="button"
        className={m.icon}
        onClick={() => remove.mutate()}
        disabled={remove.isPending}
        aria-label={t.removeLabel(memory.text)}
        title={t.remove}
      >
        <Trash2 size={16} aria-hidden />
      </button>
    </li>
  )
}

/**
 * Assistant → Memory: what the AI keeps about the user (asked to, in the
 * bot: "eslab qol"), each fact correctable or deleted here.
 */
export function AssistantMemory() {
  const t = useCoreT().assistant.memory
  const [open, setOpen] = useState(false)
  const { data, isError } = useQuery({ queryKey: memoryKeys.all, queryFn: fetchMemories })
  const memories = data ?? []

  return (
    <StatusCard
      icon={Brain}
      tone={memories.length ? 'on' : 'muted'}
      title={t.title}
      hint={isError ? t.loadFailed : !data ? undefined : memories.length ? t.count(memories.length) : t.empty}
    >
      {memories.length > 0 && (
        <button type="button" className={s.pushSecondary} onClick={() => setOpen(true)} aria-label={t.openLabel}>
          <Eye size={16} aria-hidden /> {t.open}
        </button>
      )}
      <Sheet open={open} onOpenChange={setOpen} title={t.sheet} description={t.sheetHint} desktop="panel">
        <ul className={m.list} aria-label={t.sheet}>
          {memories.map((memory) => (
            <MemoryRow key={memory.id} memory={memory} />
          ))}
        </ul>
      </Sheet>
    </StatusCard>
  )
}
