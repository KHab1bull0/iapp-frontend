import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/core/components/ui/toast'
import { markPrayer, prayersKeys, unmarkPrayer, type PrayerDay, type PrayerName } from '@/modules/tasks/api/prayers'
import { useTasksT } from '@/modules/tasks/i18n'

interface Change {
  day: string
  prayer: PrayerName
  /** null: take the mark back. */
  time: string | null
}

/** Marks and unmarks a prayer, shown at once in every list of days holding it; the counts refetch after. */
export function usePrayerMarks() {
  const qc = useQueryClient()
  const t = useTasksT()
  const mutation = useMutation({
    mutationFn: ({ day, prayer, time }: Change) => (time ? markPrayer(day, prayer, time) : unmarkPrayer(day, prayer)),
    onMutate: async ({ day, prayer, time }: Change) => {
      await qc.cancelQueries({ queryKey: [...prayersKeys.all, 'days'] })
      const before = qc.getQueriesData<PrayerDay[]>({ queryKey: [...prayersKeys.all, 'days'] })
      qc.setQueriesData<PrayerDay[]>({ queryKey: [...prayersKeys.all, 'days'] }, (days) =>
        days?.map((d) => (d.day === day ? { ...d, times: { ...d.times, [prayer]: time } } : d)),
      )
      return { before }
    },
    onError: (_e, _v, ctx) => {
      ctx?.before.forEach(([key, data]) => qc.setQueryData(key, data))
      toast(t.prayers.failed, 'error')
    },
    onSettled: () => qc.invalidateQueries({ queryKey: prayersKeys.all }),
  })
  return (change: Change) => mutation.mutate(change)
}
