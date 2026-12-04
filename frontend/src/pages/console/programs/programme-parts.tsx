import { CalendarOff, Plus, RefreshCw } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { ApiError } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useConsoleCategories, useCreateCompanyCourse } from '@/features/console/courses'
import { ConfirmDialog } from '@/features/console/ui'
import { useCreateProgram, useProviderClosures, useSyncHolidays } from '@/features/programs/api'
import { ClosureDialog, ClosureRows, useClosureActions } from '@/features/programs/ui'
import { useNavigate } from '@/lib/router'

const err = (e: unknown) => toast.error((e as Error).message)

export function NewProgram({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const create = useCreateProgram()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    create.mutate(title.trim(), {
      onSuccess: (r) => {
        toast.success('Programme created. Add its modules and weeks.')
        onOpenChange(false)
        setTitle('')
        navigate(`/curriculum/build/${r.id}/curriculum`)
      },
      onError: err,
    })
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" title="New programme" description="For example a professional certificate or an MBA. You'll add modules, weeks and components next.">
        <form className="grid gap-4" onSubmit={submit}>
          <Field label="Programme name">{(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={160} required autoFocus />}</Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending}>
              Create programme
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** M30: the programme dialog and the closures card, used by Curriculum Home and Programmes and courses
 * (the old programme list became Programmes and courses). */

/** Days the provider is closed for every cohort, plus the GOV.UK bank holiday refresh. */
export function ProviderClosures({ canManage }: { canManage: boolean }) {
  const closures = useProviderClosures()
  const sync = useSyncHolidays()
  const [adding, setAdding] = useState(false)
  const actions = useClosureActions()
  const [removing, setRemoving] = useState<string | null>(null)
  const forbidden = closures.error instanceof ApiError && closures.error.status === 403
  if (forbidden) return null
  return (
    <Card>
      <CardHeader
        className="flex-wrap pb-4"
        title="Closures and bank holidays"
        description="Weeks with no teaching day are skipped in every cohort. Bank holidays come from GOV.UK and refresh each month."
        action={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" loading={sync.isPending} onClick={() => sync.mutate(undefined, { onSuccess: (r) => toast.success(`${r.saved} bank holidays up to date`), onError: err })}>
                {sync.isPending ? null : <RefreshCw />} Refresh bank holidays
              </Button>
              <Button size="sm" onClick={() => setAdding(true)}>
                <Plus /> Add closure
              </Button>
            </div>
          ) : undefined
        }
      />
      {closures.error ? (
        <ErrorState message={(closures.error as Error).message} onRetry={() => void closures.refetch()} />
      ) : !closures.data ? (
        <div className="grid gap-2 p-5">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      ) : closures.data.length === 0 ? (
        <EmptyState icon={<CalendarOff />} title="No provider-wide closures" body="Add one for times like the Christmas break." />
      ) : (
        <div className="border-t border-border">
          <ClosureRows rows={closures.data} canManage={canManage} onRemove={(id) => setRemoving(id)} />
        </div>
      )}
      <ClosureDialog open={adding} onOpenChange={setAdding} cohortId={null} />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Remove this closure?"
        body="Every cohort's week dates will be worked out again."
        confirmLabel="Remove closure"
        loading={actions.remove.isPending}
        onConfirm={() => removing && actions.remove.mutate(removing, { onSuccess: () => (toast.success('Closure removed'), setRemoving(null)), onError: err })}
      />
    </Card>
  )
}

/** A provider-owned (platform) course: "Create company course" on the Marketplace catalogue, "New short
 * course" in Curriculum. It opens in the builder. */
export function CompanyCourseDialog({ open, onOpenChange, title: heading = 'Create company course', description = 'A course owned by the platform. It opens in the course builder; company courses publish without review.' }: { open: boolean; onOpenChange: (o: boolean) => void; title?: string; description?: string }) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('')
  const cats = useConsoleCategories()
  const create = useCreateCompanyCourse()
  const navigate = useNavigate()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" title={heading} description={description}>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            create.mutate(
              { title: title.trim(), category_id: category || undefined },
              { onSuccess: (r) => (toast.success('Course created'), onOpenChange(false), navigate(`/curriculum/build/${r.id}`)), onError: (err) => toast.error((err as Error).message) },
            )
          }}
        >
          <Field label="Course title">{(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={160} required />}</Field>
          <Field label="Category">
            {(p) => (
              <NativeSelect {...p} value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">No category yet</option>
                {cats.data?.filter((c) => c.is_active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </NativeSelect>
            )}
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={create.isPending} disabled={title.trim().length < 3}>Create and open builder</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
