import { ArrowRightLeft, CalendarDays, Clock } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog'
import { Field, NativeSelect } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useChooseMySlot, useMoveIntake, useMyLivePlace } from '@/features/catalog/api'
import { SlotPicker } from '@/features/catalog/SlotPicker'
import { dayLong } from '@/lib/schedule'

type Place = NonNullable<NonNullable<ReturnType<typeof useMyLivePlace>['data']>['place']>

/** M38 (plan L1, L2, L7): a personal learner's live intake and weekly class time on the
 * programme page. They pick or change the slot until the intake starts, and move to a later
 * intake until booking closes. Company places are managed by the company admin: nothing shows. */
export function MyLivePlace({ programId }: { programId: string }) {
  const q = useMyLivePlace(programId)
  const [open, setOpen] = useState<'slot' | 'move' | null>(null)
  if (q.isPending) return <Skeleton className="mt-4 h-16" />
  if (q.isError)
    return (
      <p className="mt-4 flex flex-wrap items-center gap-2 rounded-md bg-surface-2 px-3 py-3 text-[13px] text-muted" role="alert">
        Your live place didn’t load.
        <Button size="sm" variant="ghost" onClick={() => q.refetch()}>
          Try again
        </Button>
      </p>
    )
  const place = q.data?.place
  if (!place) return null
  const needsSlot = !place.slot && place.slots.length > 0
  return (
    <div className="mt-4 grid animate-reveal gap-2 rounded-md bg-surface-2 px-3 py-3 text-[13px]">
      <p className="flex items-start gap-1.5">
        <CalendarDays className="mt-0.5 size-4 shrink-0 text-muted" />
        <span>
          <span className="font-medium">{place.intake}</span> intake, starts {dayLong(place.start_date)}
        </span>
      </p>
      <p className="flex items-start gap-1.5">
        <Clock className="mt-0.5 size-4 shrink-0 text-muted" />
        {place.slot ? (
          <span>{place.slot}</span>
        ) : needsSlot ? (
          <span className="font-medium text-warning">Choose your weekly class time{place.slot_deadline ? ` by ${dayLong(place.slot_deadline)}` : ''}</span>
        ) : (
          <span className="text-muted">Weekly class times aren't set yet. We'll ask you to choose one.</span>
        )}
      </p>
      {place.can_choose && place.slots.length ? (
        <div className="flex flex-wrap gap-2 pt-1">
          <Button size="sm" variant={needsSlot ? 'primary' : 'secondary'} onClick={() => setOpen('slot')}>
            {needsSlot ? 'Choose a time' : 'Change time'}
          </Button>
          {place.can_move && place.later_intakes.length ? (
            <Button size="sm" variant="ghost" onClick={() => setOpen('move')}>
              <ArrowRightLeft /> Move intake
            </Button>
          ) : null}
        </div>
      ) : place.can_move && place.later_intakes.length ? (
        <div className="pt-1">
          <Button size="sm" variant="ghost" onClick={() => setOpen('move')}>
            <ArrowRightLeft /> Move to a later intake
          </Button>
        </div>
      ) : null}
      {open === 'slot' ? <ChooseSlot programId={programId} place={place} onClose={() => setOpen(null)} /> : null}
      {open === 'move' ? <MoveIntake programId={programId} place={place} onClose={() => setOpen(null)} /> : null}
    </div>
  )
}

function ChooseSlot({ programId, place, onClose }: { programId: string; place: Place; onClose: () => void }) {
  const choose = useChooseMySlot(programId)
  const [slot, setSlot] = useState<string | null>(place.group_id ?? null)
  const save = () =>
    slot &&
    choose.mutate(slot, {
      onSuccess: () => {
        toast.success('Weekly class time saved')
        onClose()
      },
      onError: (e) => toast.error((e as Error).message),
    })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title="Your weekly class time" description={`You can change it until the ${place.intake} intake starts.`}>
        <SlotPicker slots={place.slots} value={slot} onChange={setSlot} current={place.group_id} />
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <Button loading={choose.isPending} disabled={!slot || slot === place.group_id} onClick={save}>
            Save time
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function MoveIntake({ programId, place, onClose }: { programId: string; place: Place; onClose: () => void }) {
  const move = useMoveIntake(programId)
  const [target, setTarget] = useState(place.later_intakes[0]?.id ?? '')
  const [slot, setSlot] = useState<string | null>(null)
  const intake = place.later_intakes.find((i) => i.id === target)
  const needsSlot = !!intake?.has_groups
  const save = () =>
    move.mutate(
      { cohort_id: target, group_id: needsSlot ? slot : null },
      {
        onSuccess: () => {
          toast.success(`Moved to the ${intake?.name ?? 'new'} intake`)
          onClose()
        },
        onError: (e) => toast.error((e as Error).message),
      },
    )
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title="Move to a later intake" description={`Free of charge until booking for ${place.intake} closes on ${dayLong(place.move_until)}. Your progress moves with you.`}>
        <div className="grid gap-4">
          <Field label="New intake">
            {(p) => (
              <NativeSelect
                {...p}
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value)
                  setSlot(null)
                }}
              >
                {place.later_intakes.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}, starts {dayLong(i.start_date)}
                    {i.places_left != null && i.places_left <= 5 ? `, ${i.places_left} places left` : ''}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          {needsSlot && intake ? (
            <SlotPicker slots={intake.slots} value={slot} onChange={setSlot} />
          ) : (
            <p className="text-[13px] text-muted">This intake's class times aren't set yet. We'll ask you to choose one before it starts.</p>
          )}
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <DialogClose asChild>
            <Button variant="secondary">Keep my intake</Button>
          </DialogClose>
          <Button loading={move.isPending} disabled={!target || (needsSlot && !slot)} onClick={save}>
            Move intake
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
