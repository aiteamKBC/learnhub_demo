import { MailWarning, UserCog } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardBody } from '@/components/ui/card'
import { EmptyState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useMe } from '@/features/identity/auth'
import { useAcceptStaffInvite, useStaffInvitePreview } from '@/features/staff/people'
import { STAFF_AREA_META } from '@/lib/area-entry'
import { Link, useNavigate } from '@/lib/router'

/** /staff/invite/:token (M29): the link in the "Invite staff" email. Signed-out visitors sign in
 * (or create an account with the invited address) first (RequireAuth). */
export function StaffInvitePage() {
  const { token = '' } = useParams()
  const invite = useStaffInvitePreview(token)
  const me = useMe()
  const accept = useAcceptStaffInvite()
  const navigate = useNavigate()
  const d = invite.data
  const wrongAccount = !!d && !!me.data && me.data.email.toLowerCase() !== d.email
  const area = STAFF_AREA_META.find((a) => a.key === d?.main_area)

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Join the team" description="You’ve been invited to join the staff. Check the details, then accept." />
      <Card>
        {invite.isPending ? (
          <CardBody className="grid gap-3" aria-busy="true" aria-label="Loading invitation">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-16" />
            <Skeleton className="h-10 w-40" />
          </CardBody>
        ) : invite.isError || !d ? (
          <EmptyState
            icon={<MailWarning />}
            title="This invitation can’t be used"
            body={(invite.error as Error | null)?.message || 'It may have expired. Ask the person who invited you to send a new one.'}
            action={
              <Button asChild variant="secondary">
                <Link to="/learn">Go to my learning</Link>
              </Button>
            }
          />
        ) : (
          <CardBody className="animate-reveal grid gap-4">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-text">
                <UserCog className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="font-medium">Invitation for {d.email}</p>
                <p className="text-sm text-muted">{d.invited_by ? `${d.invited_by} invited you.` : 'You were invited.'} Your learner account stays as it is.</p>
              </div>
            </div>
            <dl className="grid gap-3 rounded-lg border border-border p-4 text-sm">
              <div>
                <dt className="text-xs text-muted">Your roles</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {d.roles.map((r) => (
                    <Badge key={r} tone="primary">
                      {r}
                    </Badge>
                  ))}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Where you’ll start</dt>
                <dd className="mt-1 flex items-center gap-2">
                  {area ? <area.Icon className="size-4 text-muted" aria-hidden /> : null}
                  {area?.label ?? d.main_area}
                </dd>
              </div>
            </dl>
            {wrongAccount ? (
              <p role="alert" className="rounded-lg bg-warning-soft p-3 text-sm">
                You’re signed in as {me.data!.email}. Sign out and sign in as {d.email} to accept.
              </p>
            ) : null}
            <div className="flex flex-wrap justify-end gap-2">
              <Button asChild variant="secondary">
                <Link to="/learn">Not now</Link>
              </Button>
              <Button
                disabled={wrongAccount}
                loading={accept.isPending}
                onClick={() =>
                  accept.mutate(token, {
                    onSuccess: async (r) => {
                      await me.refetch() // the staff guards read the new permissions
                      toast.success('Welcome to the team.')
                      navigate(STAFF_AREA_META.find((a) => a.key === r.main_area)?.home ?? '/learn')
                    },
                    onError: (e) => toast.error((e as Error).message),
                  })
                }
              >
                Accept invitation
              </Button>
            </div>
          </CardBody>
        )}
      </Card>
    </div>
  )
}
