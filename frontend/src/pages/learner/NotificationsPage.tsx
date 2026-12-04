import { BellOff, CheckCheck, Settings } from 'lucide-react'
import { useState } from 'react'

import { NotificationRow, useOpenNotification } from '@/components/layout/NotificationBell'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useMarkRead, useNotifications } from '@/features/engagement/api'
import { Link } from '@/lib/router'

export function NotificationsPage() {
  const [unreadOnly, setUnreadOnly] = useState(false)
  const q = useNotifications(unreadOnly)
  const mark = useMarkRead()
  const open = useOpenNotification()
  const items = q.data?.pages.flatMap((p) => p.items) ?? []
  const unread = q.data?.pages[0]?.unread ?? 0

  return (
    <>
      <PageHeader
        title="Notifications"
        description={unread ? `You have ${unread} unread.` : 'Answers to your questions, course news, new training and more.'}
        actions={
          <>
            <Button variant="secondary" size="sm" asChild>
              <Link to="/account#notifications">
                <Settings /> Notification settings
              </Link>
            </Button>
            {unread ? (
              <Button size="sm" onClick={() => mark.mutate(null)} loading={mark.isPending}>
                <CheckCheck /> Mark all read
              </Button>
            ) : null}
          </>
        }
      />
      <div role="group" aria-label="Show" className="mb-4 inline-flex gap-1 rounded-lg border border-border bg-surface p-1">
        <Button size="sm" variant={unreadOnly ? 'ghost' : 'soft'} aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>
          All
        </Button>
        <Button size="sm" variant={unreadOnly ? 'soft' : 'ghost'} aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>
          Unread{unread ? ` (${unread})` : ''}
        </Button>
      </div>
      {q.error ? (
        <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
      ) : q.isLoading ? (
        <div className="grid gap-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      ) : !items.length ? (
        <Card>
          <EmptyState
            icon={<BellOff />}
            title={unreadOnly ? 'Nothing unread' : 'No notifications yet'}
            body={unreadOnly ? "You're all caught up." : 'Answers to your questions, course news and new training will show up here.'}
            action={unreadOnly ? <Button variant="secondary" onClick={() => setUnreadOnly(false)}>Show all</Button> : undefined}
          />
        </Card>
      ) : (
        <>
          <ul className="stagger grid gap-3">
            {items.map((n) => (
              <li key={n.id}>
                <NotificationRow n={n} onOpen={open} />
              </li>
            ))}
          </ul>
          {q.hasNextPage ? (
            <div className="mt-6 flex justify-center">
              <Button variant="secondary" onClick={() => void q.fetchNextPage()} loading={q.isFetchingNextPage}>
                Show older
              </Button>
            </div>
          ) : null}
        </>
      )}
    </>
  )
}
