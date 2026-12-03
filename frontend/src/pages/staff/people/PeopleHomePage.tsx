import { Building2, CreditCard, KeyRound, MailPlus, School, UserCog, UserX, Users } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { CountUp } from '@/components/ui/count-up'
import { ErrorState, PageHeader, StatCard } from '@/components/ui/misc'
import { AreaHomeGrid, AreaHomeSkeleton, type AttentionItem, AttentionCard, type GoToLink, GoToCard, present } from '@/features/staff/hub'
import { usePeopleOverview } from '@/features/staff/people'
import { Link } from '@/lib/router'

const n = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString('en-GB')} ${count === 1 ? one : many}`

/** /people (M29): everyone the platform works with. Figures, what is waiting, and the way into
 * each People page this person may open (the server leaves out the rest). */
export function PeopleHomePage() {
  const q = usePeopleOverview()
  const d = q.data
  const stats = d
    ? [
        d.staff && { label: 'Staff', value: d.staff.active, hint: `${d.staff.invited} invited`, icon: <UserCog />, tone: 'primary' as const },
        d.learners && { label: 'Learners', value: d.learners.total, hint: `${d.learners.new_30d} new in 30 days`, icon: <Users />, tone: 'info' as const },
        d.instructors && { label: 'Instructors', value: d.instructors.approved, hint: `${d.instructors.pending} applying`, icon: <School />, tone: 'success' as const },
        d.companies && { label: 'Companies', value: d.companies.total, hint: 'business customers', icon: <Building2 />, tone: 'warning' as const },
      ].filter((s) => !!s)
    : []
  const attention: AttentionItem[] = d
    ? present<AttentionItem>([
        d.instructors?.pending && { key: 'applications', title: `${n(d.instructors.pending, 'instructor application')} to review`, detail: 'Approve or decline people who want to teach', to: '/people/instructors', tone: 'warning' as const, Icon: School },
        d.companies?.payment_failed && { key: 'payment-failed', title: `${n(d.companies.payment_failed, 'company', 'companies')} with a failed subscription payment`, detail: 'Their last payment didn’t go through. Stripe is retrying, or has stopped', to: '/people/companies?billing=payment_failed', tone: 'danger' as const, Icon: CreditCard },
        d.companies?.awaiting_payment && { key: 'payment', title: `${n(d.companies.awaiting_payment, 'company', 'companies')} waiting for payment`, detail: 'Signed up but not paid yet', to: '/people/companies?billing=awaiting_payment', tone: 'warning' as const, Icon: Building2 },
        d.roles?.unassigned_staff && { key: 'no-role', title: `${n(d.roles.unassigned_staff, 'staff member')} with no role`, detail: 'They can’t open any staff area until you give them one', to: '/people/staff?role=none', tone: 'warning' as const, Icon: KeyRound },
        d.staff?.invited && { key: 'invited', title: `${n(d.staff.invited, 'invitation')} not accepted yet`, detail: 'Send them again or withdraw them', to: '/people/staff?tab=invitations', tone: 'info' as const, Icon: MailPlus },
        d.staff?.suspended && { key: 'suspended', title: `${n(d.staff.suspended, 'staff member')} suspended`, detail: 'They can’t sign in to any staff area', to: '/people/staff?status=suspended', tone: 'info' as const, Icon: UserX },
        d.learners?.suspended && { key: 'learners-suspended', title: `${n(d.learners.suspended, 'learner')} suspended`, detail: 'They can’t sign in until you restore them', to: '/people/learners?status=suspended', tone: 'info' as const, Icon: UserX },
      ])
    : []
  const goTo: GoToLink[] = d
    ? present<GoToLink>([
        d.staff && { to: '/people/staff', label: 'Staff', detail: 'Invite colleagues, give roles, suspend access', Icon: UserCog },
        d.roles && { to: '/people/roles', label: 'Roles and permissions', detail: `${n(d.roles.roles, 'role')}: what each can do`, Icon: KeyRound },
        d.learners && { to: '/people/learners', label: 'Learners', detail: 'Courses, progress and orders', Icon: Users },
        d.instructors && { to: '/people/instructors', label: 'Instructors', detail: 'Marketplace instructors and applications', Icon: School, count: d.instructors.pending },
        d.companies && { to: '/people/companies', label: 'Companies and employers', detail: 'Business customers and their teams', Icon: Building2 },
      ])
    : []
  return (
    <div className="grid gap-6">
      <PageHeader
        title="People"
        description="Staff, learners, instructors and companies, and what is waiting for you."
        actions={
          d?.staff ? (
            <Button asChild>
              <Link to="/people/staff?invite=1">
                <MailPlus /> Invite staff
              </Link>
            </Button>
          ) : undefined
        }
      />
      {q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : !d ? (
        <AreaHomeSkeleton label="Loading People" />
      ) : (
        <div className="grid animate-reveal gap-6">
          {stats.length ? (
            <section aria-label="People at a glance" className="stagger grid grid-cols-2 gap-4 xl:grid-cols-4">
              {stats.map((s) => (
                <StatCard key={s.label} label={s.label} value={<CountUp value={s.value} />} icon={s.icon} tone={s.tone} hint={s.hint} />
              ))}
            </section>
          ) : null}
          <AreaHomeGrid main={<AttentionCard items={attention} done="Nothing is waiting. Every application is reviewed and every invitation accepted." />} aside={<GoToCard links={goTo} />} />
        </div>
      )}
    </div>
  )
}
