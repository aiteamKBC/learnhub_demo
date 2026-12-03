/** Asking to join by email domain (M24, W7). Admins approve or decline on the Invitations page;
 * a person with a verified work email on a company's domain sees an "Ask to join" banner on
 * My learning. Joining is free: an approved person is a learner with no seat (W5). */
import { Building2, Check, UserCheck, X } from 'lucide-react'
import { toast } from 'sonner'

import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useMe } from '@/features/identity/auth'
import { relativeDate } from '@/lib/format'

import { useAskToJoin, useDecideJoin, useJoinOptions, useJoinRequests } from './api'
import { usePlatformName } from '@/features/platform/api'

export function JoinRequests() {
  const q = useJoinRequests()
  const decide = useDecideJoin()
  if (q.error) return <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
  if (q.isLoading) return <Skeleton className="h-28 rounded-lg" />
  if (!q.data?.length) return null // nothing waiting: the card stays out of the way
  const act = (id: string, approve: boolean, name: string) =>
    decide.mutate(
      { id, approve },
      { onSuccess: () => toast.success(approve ? `${name} joined your company` : 'Request declined'), onError: (e) => toast.error((e as Error).message) },
    )
  return (
    <Card className="animate-reveal">
      <CardHeader title="Asking to join" description="They signed up with your company's email domain. Joining is free; give seats separately." />
      <CardBody>
        <ul className="stagger grid gap-2">
          {q.data.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
              <Avatar name={r.name} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{r.name}</span>
                <span className="block truncate text-xs text-muted">
                  {r.email} · {relativeDate(r.created_at)}
                </span>
              </span>
              <span className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={decide.isPending} onClick={() => act(r.id, false, r.name)} aria-label={`Decline ${r.name}`}>
                  <X /> Decline
                </Button>
                <Button size="sm" disabled={decide.isPending} onClick={() => act(r.id, true, r.name)} aria-label={`Approve ${r.name}`}>
                  <Check /> Approve
                </Button>
              </span>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  )
}

/** My learning: companies the person may ask to join (their verified work email's domain). */
export function JoinCompanyBanner() {
  const platform = usePlatformName()
  const { data: me } = useMe()
  const q = useJoinOptions(!!me)
  const ask = useAskToJoin()
  if (!q.data?.length) return null
  return (
    <div className="stagger mb-6 grid gap-2">
      {q.data.map((o) => (
        <div key={o.org_id} className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/30 bg-primary-soft/60 p-4 animate-reveal">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-primary">
            <Building2 className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-medium">{o.name} uses {platform}</span>
            <span className="block text-muted">{o.requested ? 'You asked to join. An admin will approve it soon.' : 'Your email address is on their domain. Ask to join to get your company training.'}</span>
          </span>
          {o.requested ? (
            <span className="inline-flex items-center gap-1.5 text-sm text-success">
              <UserCheck className="size-4" aria-hidden /> Request sent
            </span>
          ) : (
            <Button
              size="sm"
              loading={ask.isPending && ask.variables === o.org_id}
              onClick={() => ask.mutate(o.org_id, { onSuccess: () => toast.success(`We've asked ${o.name} to let you in`), onError: (e) => toast.error((e as Error).message) })}
            >
              Ask to join
            </Button>
          )}
        </div>
      ))}
    </div>
  )
}
