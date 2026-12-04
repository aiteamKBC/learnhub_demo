import { NativeSelect } from '@/components/ui/input'
import { useMyTeaching } from '@/features/programs/api'
import { useTeachingCalendar } from '@/features/teaching/api'
import { useUrlState } from '@/lib/url-state'
import { type RangeHook, TimetableCalendar } from '@/pages/staff/curriculum/delivery/DeliveryCalendarPage'

/** /teaching/timetable (M32): my groups' sessions and their cohorts' workshops, by month or week. */
export function TeachingTimetablePage() {
  const [group, setGroup] = useUrlState('group')
  const groups = useMyTeaching()
  const useRange: RangeHook = (start, end) => useTeachingCalendar(start, end, group || undefined)
  return (
    <TimetableCalendar
      title="Timetable"
      description="Your groups’ sessions and the workshops of their cohorts. Bank holidays and closures are shaded."
      useRange={useRange}
      emptyHint="Sessions appear once the cohort manager plans your group’s timetable."
      filters={
        (groups.data?.length ?? 0) > 1 ? (
          <NativeSelect aria-label="Filter by group" value={group} onChange={(e) => setGroup(e.target.value)} className="w-auto max-w-[14rem]">
            <option value="">All my groups</option>
            {(groups.data ?? []).map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} · {g.cohort_name}
              </option>
            ))}
          </NativeSelect>
        ) : null
      }
    />
  )
}
