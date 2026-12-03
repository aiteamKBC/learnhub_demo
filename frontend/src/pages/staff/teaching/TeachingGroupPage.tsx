import { CalendarClock, Mail, Send, Users } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'

import { BackLink } from '@/components/layout/BackLink'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, Textarea } from '@/components/ui/input'
import { EmptyState, LoadError, PageHeader } from '@/components/ui/misc'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, Td, Th } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { LoadMore } from '@/features/console/ui'
import { type TeachingLearner, useMessageGroup, useTeachingGroup, useTeachingLearners } from '@/features/teaching/api'
import { sessionWhen, timetable } from '@/lib/schedule'
import { useUrlState } from '@/lib/url-state'
import { GroupSessions } from '@/pages/console/programs/LiveSessions'

type Tab = 'learners' | 'sessions'

const RAG: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' }> = {
  on_track: { label: 'On track', tone: 'success' },
  behind: { label: 'Behind', tone: 'warning' },
  at_risk: { label: 'At risk', tone: 'danger' },
}
const hours = (min: number) => `${(min / 60).toLocaleString('en-GB', { maximumFractionDigits: 1 })} h`

function Otj({ l }: { l: TeachingLearner }) {
  const rag = l.otj.rag ? RAG[l.otj.rag] : undefined
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {rag ? <Badge tone={rag.tone}>{rag.label}</Badge> : null}
      <span className="tabular text-xs text-muted">
        {hours(l.otj.counted_min)}
        {l.otj.expected_min != null ? ` of ${hours(l.otj.expected_min)} so far` : ''}
        {l.otj.pending_min ? ` · ${hours(l.otj.pending_min)} waiting` : ''}
      </span>
    </span>
  )
}

const attendance = (l: TeachingLearner) => (l.held ? `${l.attended} of ${l.held}` : 'No sessions yet')

function Learners({ groupId }: { groupId: string }) {
  const q = useTeachingLearners(groupId)
  const rows = q.data?.pages.flatMap((p) => p.items) ?? []
  if (q.error) return <LoadError error={q.error} need="Teach this group" onRetry={() => void q.refetch()} />
  if (q.isLoading)
    return (
      <div className="grid gap-2 p-4" aria-busy="true" aria-label="Loading learners">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
    )
  if (!rows.length) return <EmptyState icon={<Users />} title="No learners yet" body="Learners appear here once they are placed in this group." />
  return (
    <div className="animate-reveal">
      <ul className="stagger grid gap-3 p-3 md:hidden">
        {rows.map((l) => (
          <li key={l.enrollment_id} className="rounded-lg border border-border bg-surface p-3">
            <p className="truncate font-medium">{l.name}</p>
            <p className="truncate text-xs text-muted">{l.email}</p>
            <div className="mt-2 grid gap-1.5 text-xs">
              <Progress value={l.progress_pct} label={`${l.name}: ${Math.round(l.progress_pct)}% done`} />
              <span className="text-muted">
                {Math.round(l.progress_pct)}% done · attended {attendance(l)}
              </span>
              <Otj l={l} />
            </div>
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <Table>
          <thead>
            <tr>
              <Th>Learner</Th>
              <Th>Progress</Th>
              <Th>Attended</Th>
              <Th>Off-the-job hours</Th>
            </tr>
          </thead>
          <tbody className="stagger">
            {rows.map((l) => (
              <tr key={l.enrollment_id} className="border-b border-border last:border-0">
                <Td>
                  <span className="block max-w-[16rem] truncate font-medium">{l.name}</span>
                  <span className="block max-w-[16rem] truncate text-xs text-muted">
                    {l.email}
                    {l.company ? ` · ${l.company}` : ''}
                  </span>
                </Td>
                <Td className="w-48">
                  <div className="flex items-center gap-2">
                    <Progress value={l.progress_pct} className="w-24" label={`${l.name}: ${Math.round(l.progress_pct)}% done`} />
                    <span className="tabular text-xs text-muted">{Math.round(l.progress_pct)}%</span>
                  </div>
                </Td>
                <Td className="tabular text-sm">{attendance(l)}</Td>
                <Td>
                  <Otj l={l} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
      <LoadMore shown={rows.length} noun={rows.length === 1 ? 'learner' : 'learners'} hasMore={!!q.hasNextPage} loading={q.isFetchingNextPage} onMore={() => void q.fetchNextPage()} />
    </div>
  )
}

function MessageDialog({ groupId, groupName, open, onOpenChange }: { groupId: string; groupName: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const send = useMessageGroup(groupId)
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [key, setKey] = useState(() => crypto.randomUUID())
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (send.isPending) return
    send.mutate(
      { title: title.trim(), message: message.trim(), key },
      {
        onSuccess: (r) => {
          toast.success(r.sent ? `Message sent to ${r.sent} ${r.sent === 1 ? 'learner' : 'learners'}.` : 'Nobody to send to yet.')
          setTitle('')
          setMessage('')
          setKey(crypto.randomUUID())
          onOpenChange(false)
        },
        onError: (err) => toast.error((err as Error).message),
      },
    )
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={`Message ${groupName}`} description="Every learner in this group gets it as a notification, and by email if they have email turned on.">
        <form className="grid gap-4" onSubmit={submit}>
          <Field label="Title">{(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={120} required autoFocus />}</Field>
          <Field label="Message" hint={`${message.length} of 2,000 characters`}>
            {(p) => <Textarea {...p} rows={6} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} required />}
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={send.isPending}>
              <Send /> Send
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** /teaching/groups/:groupId (M32): one of my groups. Learners (progress, attendance, OTJ), its
 * sessions (links, registers, recordings) and a message to the whole group. */
export function TeachingGroupPage() {
  const { groupId = '' } = useParams()
  const g = useTeachingGroup(groupId)
  const [tab, setTab] = useUrlState<Tab>('tab', 'learners', { allowed: ['learners', 'sessions'] })
  const [writing, setWriting] = useState(false)
  const d = g.data
  return (
    <div className="grid gap-6">
      <PageHeader
        title={d?.name ?? 'Group'}
        description={d ? `${d.programme_title} · ${d.cohort_name} · ${timetable(d)}` : undefined}
        back={<BackLink fallback={{ to: '/teaching/groups', label: 'My groups' }} />}
        actions={
          d ? (
            <Button onClick={() => setWriting(true)}>
              <Mail /> Message the group
            </Button>
          ) : undefined
        }
      />
      {g.error ? (
        <LoadError error={g.error} need="Teach this group" onRetry={() => void g.refetch()} />
      ) : !d ? (
        <div aria-busy="true" aria-label="Loading the group">
          <Skeleton className="h-72" />
        </div>
      ) : (
        <div className="grid animate-reveal gap-4">
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-4" aria-hidden /> {d.learners} {d.learners === 1 ? 'learner' : 'learners'}
              {d.capacity ? ` of ${d.capacity}` : ''}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarClock className="size-4" aria-hidden /> {d.sessions_held} {d.sessions_held === 1 ? 'session' : 'sessions'} held
              {d.next_session_at ? ` · next ${sessionWhen(d.next_session_at)}` : ''}
            </span>
          </p>
          <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
            <TabsList aria-label="Group">
              <TabsTrigger value="learners">Learners</TabsTrigger>
              <TabsTrigger value="sessions">Sessions</TabsTrigger>
            </TabsList>
          </Tabs>
          <Card className="overflow-hidden">{tab === 'learners' ? <Learners groupId={d.id} /> : <div className="p-4 sm:p-5"><GroupSessions groupId={d.id} /></div>}</Card>
          <MessageDialog groupId={d.id} groupName={d.name} open={writing} onOpenChange={setWriting} />
        </div>
      )}
    </div>
  )
}
