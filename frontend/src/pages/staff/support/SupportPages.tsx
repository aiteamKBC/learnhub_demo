import { Bell, BookOpen, FileText, Flag, Headphones, Megaphone, MessageSquare, Siren, Star, UserRoundX } from 'lucide-react'
import { Navigate, useLocation } from 'react-router-dom'

import { CountUp } from '@/components/ui/count-up'
import { ErrorState, PageHeader, StatCard } from '@/components/ui/misc'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useTabParam } from '@/features/console/ui'
import { useStaffPerm } from '@/features/identity/auth'
import { AreaHomeGrid, AreaHomeSkeleton, type AttentionItem, AttentionCard, type GoToLink, GoToCard, present } from '@/features/staff/hub'
import { useSupportOverview } from '@/features/support/api'
import { AnnouncementsTab, NotificationsTab, TemplatesTab } from '@/pages/console/comms/MessagesTabs'
import { TicketsTab } from '@/pages/console/comms/TicketsTab'

const n = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString('en-GB')} ${count === 1 ? one : many}`

/** /support-desk (M35): the Support area's home. Tickets, moderation, messages and the knowledge
 * base: figures, what is waiting, and the way into each page. */
export function SupportHomePage() {
  const q = useSupportOverview()
  const o = q.data
  const attention: AttentionItem[] = o
    ? present<AttentionItem>([
        o.tickets.urgent && { key: 'urgent', title: `${n(o.tickets.urgent, 'urgent ticket')}`, detail: 'Marked urgent and not resolved', to: '/support-desk/tickets?priority=urgent', tone: 'danger' as const, Icon: Siren },
        o.tickets.unassigned && { key: 'unassigned', title: `${n(o.tickets.unassigned, 'ticket')} with nobody assigned`, detail: 'Pick one up or assign it to a colleague', to: '/support-desk/tickets?assigned=none', tone: 'warning' as const, Icon: UserRoundX },
        o.tickets.new && { key: 'new', title: `${n(o.tickets.new, 'new ticket')} to answer`, detail: 'Nobody has replied yet', to: '/support-desk/tickets?status=open', tone: 'warning' as const, Icon: Headphones },
        o.reports_open && { key: 'reports', title: `${n(o.reports_open, 'report')} to look at`, detail: 'Reviews, questions or answers learners flagged', to: '/support-desk/reviews', tone: 'warning' as const, Icon: Flag },
      ])
    : []
  const goTo: GoToLink[] = [
    { to: '/support-desk/tickets', label: 'Tickets', detail: 'Answer, assign and close', Icon: Headphones },
    { to: '/support-desk/reviews', label: 'Reviews and reports', detail: 'Hide what breaks the rules', Icon: Star },
    { to: '/support-desk/messages', label: 'Messages and announcements', detail: o?.announcements_live !== null ? 'Notifications, banners and wording' : 'Every notification sent', Icon: MessageSquare },
    { to: '/support-desk/help', label: 'Knowledge base', detail: 'Help articles on the public Help page', Icon: BookOpen },
  ]
  return (
    <div className="grid gap-6">
      <PageHeader title="Support" description="Answer people, keep reviews clean, send messages and keep the help articles up to date." />
      {q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : !o ? (
        <AreaHomeSkeleton label="Loading Support" />
      ) : (
        <div className="grid animate-reveal gap-6">
          <section aria-label="Support at a glance" className="stagger grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard label="Open tickets" value={<CountUp value={o.tickets.new + o.tickets.in_progress} />} icon={<Headphones />} tone={o.tickets.urgent ? 'danger' : 'primary'} hint={`${o.tickets.waiting_on_customer} waiting for the customer`} />
            <StatCard label="Reports to look at" value={<CountUp value={o.reports_open} />} icon={<Flag />} tone={o.reports_open ? 'warning' : 'success'} hint="reviews and Q&A" />
            {o.announcements_live !== null ? <StatCard label="Banners showing" value={<CountUp value={o.announcements_live} />} icon={<Megaphone />} tone="info" hint="on the site now" /> : null}
            <StatCard label="Help articles" value={<CountUp value={o.articles.published} />} icon={<BookOpen />} tone="success" hint={`${n(o.articles.drafts, 'draft')}`} />
          </section>
          <AreaHomeGrid main={<AttentionCard items={attention} done="Nothing is waiting. Every ticket has an owner and every report is dealt with." />} aside={<GoToCard links={goTo} />} />
        </div>
      )}
    </div>
  )
}

/** /support-desk/tickets (M35): the ticket queue and conversations (mockup 36's tickets tab). */
export function TicketsPage() {
  return (
    <div className="grid gap-6">
      <PageHeader title="Tickets" description="Questions and problems from learners, companies and instructors. Answer, assign and close them." />
      <TicketsTab />
    </div>
  )
}

const MESSAGE_TABS = ['notifications', 'announcements', 'templates'] as const

/** /support-desk/messages (M35): notifications sent, plus announcements and notification wording,
 * which stay with Admin (settings.manage) as before. */
export function MessagesPage() {
  const [param, setTab] = useTabParam(MESSAGE_TABS, 'notifications')
  const admin = useStaffPerm('settings.manage')
  const tab = !admin && param !== 'notifications' ? 'notifications' : param
  return (
    <div className="grid gap-6">
      <PageHeader title="Messages and announcements" description="What people were sent, site banners and announcements, and the wording of every notification." />
      <Tabs value={tab} onValueChange={(t) => setTab(t as (typeof MESSAGE_TABS)[number])}>
        <div className="overflow-x-auto">
          <TabsList aria-label="Messages">
            <TabsTrigger value="notifications">
              <Bell /> Notifications
            </TabsTrigger>
            {admin ? (
              <TabsTrigger value="announcements">
                <Megaphone /> Announcements
              </TabsTrigger>
            ) : null}
            {admin ? (
              <TabsTrigger value="templates">
                <FileText /> Notification wording
              </TabsTrigger>
            ) : null}
          </TabsList>
        </div>
        <TabsContent value="notifications">
          <NotificationsTab />
        </TabsContent>
        {admin ? (
          <TabsContent value="announcements">
            <AnnouncementsTab />
          </TabsContent>
        ) : null}
        {admin ? (
          <TabsContent value="templates">
            <TemplatesTab />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  )
}

/** /support-desk/communications (before M35): tickets and messages were one page with tabs.
 * Old links (emails, bookmarks, the dashboard) go to the new page, keeping the ticket. */
export function OldCommunications() {
  const { search } = useLocation()
  const params = new URLSearchParams(search)
  const tab = params.get('tab')
  params.delete('tab')
  const rest = params.toString() ? `?${params}` : ''
  if (tab && tab !== 'tickets') return <Navigate to={`/support-desk/messages?tab=${tab}${rest ? `&${params}` : ''}`} replace />
  return <Navigate to={`/support-desk/tickets${rest}`} replace />
}

