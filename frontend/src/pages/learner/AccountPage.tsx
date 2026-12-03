import { ArrowRight, Award, BookOpen, Building2, CheckCircle2, ChevronRight, KeyRound, Mail, Trophy, User } from 'lucide-react'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { ErrorState, PageHeader } from '@/components/ui/misc'
import { PasswordInput, PasswordStrength } from '@/components/ui/password'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { CountUp } from '@/components/ui/count-up'
import { useCurrencies } from '@/features/commerce/api'
import { usePreferences, useSetPreference } from '@/features/engagement/api'
import { AuthError, useChangePassword, useHasPassword, useMe, useUpdateMe } from '@/features/identity/auth'
import { useNavWho } from '@/features/identity/nav-access'
import { useMyCertificates, useMyCourses } from '@/features/learning/api'
import { bottomNav, learnerNav } from '@/features/learning/nav'
import { usePublicSettings } from '@/features/platform/api'
import { useCurrency } from '@/lib/currency'
import { reducedMotion } from '@/lib/motion'
import { type NavLeaf, visibleNav } from '@/lib/nav'
import { Link } from '@/lib/router'
import { useUnsavedChanges } from '@/lib/unsaved'

import { TwoStepCard } from './TwoStepCard'

/** Phones have no sidebar: the account page doubles as the way to everything the bottom bar
 * doesn't show (the same list as the sidebar, features/learning/nav.ts). */
function usePhoneShortcuts() {
  const who = useNavWho()
  return useMemo(() => {
    const onBar = new Set<string>(bottomNav.map((b) => b.to))
    return visibleNav(learnerNav, who)
      .flatMap((g) => g.entries)
      .flatMap((e): NavLeaf[] => (e.children ? e.children.map((c) => ({ ...c, Icon: c.Icon ?? e.Icon })) : [e]))
      .filter((e) => !onBar.has(e.to))
  }, [who])
}

function zones(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone')
  } catch {
    return ['UTC', 'Europe/London']
  }
}

function Profile() {
  const { data: me } = useMe()
  const update = useUpdateMe()
  const currencies = useCurrencies()
  const { setCurrency } = useCurrency()
  const [name, setName] = useState(me?.full_name ?? '')
  const [tz, setTz] = useState(me?.timezone || 'UTC')
  const [cur, setCur] = useState(me?.preferred_currency ?? '')
  const all = useMemo(() => {
    const list = zones()
    const current = me?.timezone || 'UTC'
    return list.includes(current) ? list : [current, ...list] // "UTC" is not in every browser's list
  }, [me?.timezone])
  useEffect(() => {
    if (me) (setName(me.full_name), setTz(me.timezone || 'UTC'), setCur(me.preferred_currency))
  }, [me])
  const dirty = !!me && (name.trim() !== me.full_name || tz !== (me.timezone || 'UTC') || cur !== me.preferred_currency)
  useUnsavedChanges(dirty && !update.isPending)
  if (!me) return null

  const save = (e: FormEvent) => {
    e.preventDefault()
    update.mutate(
      { full_name: name.trim(), timezone: tz },
      {
        onSuccess: async () => {
          if (cur && cur !== me.preferred_currency) await setCurrency(cur)
          toast.success('Profile saved')
        },
        onError: (er) => toast.error(er.message),
      },
    )
  }

  return (
    <Card id="profile">
      <CardHeader title="Profile" description="Your name, and how dates and prices are shown to you." level={2} />
      <CardBody>
        <form onSubmit={save} className="grid gap-4">
          <Field label="Full name" hint="Printed on your certificates exactly as you type it here.">
            {(f) => <Input {...f} value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required autoComplete="name" />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Time zone" hint="Deadlines and live sessions are shown in it.">
              {(f) => (
                <NativeSelect {...f} value={tz} onChange={(e) => setTz(e.target.value)}>
                  {all.map((z) => (
                    <option key={z} value={z}>
                      {z.replace(/_/g, ' ')}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Field label="Currency" hint="Prices are shown and charged in it.">
              {(f) => (
                <NativeSelect {...f} value={cur} onChange={(e) => setCur(e.target.value)}>
                  <option value="">Automatic</option>
                  {(currencies.data ?? []).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} · {c.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={update.isPending} disabled={!dirty || !name.trim()}>
              Save changes
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  )
}

function Password() {
  const has = useHasPassword()
  const minLength = usePublicSettings().settings['security.password_min_length']
  const change = useChangePassword()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  useUnsavedChanges(!!(current || next || confirm) && !change.isPending)
  const save = (e: FormEvent) => {
    e.preventDefault()
    setErrors({})
    if (next !== confirm) return setErrors({ confirm: "The passwords don't match." })
    change.mutate(
      { current_password: has.data ? current : undefined, new_password: next },
      {
        onSuccess: () => {
          setCurrent('')
          setNext('')
          setConfirm('')
          toast.success('Password changed')
        },
        onError: (er) => (er instanceof AuthError && Object.keys(er.fields).length ? setErrors(er.fields) : toast.error(er.message)),
      },
    )
  }
  return (
    <Card id="password">
      <CardHeader level={2} title={has.data === false ? 'Set a password' : 'Password'} description={has.data === false ? 'You sign in with Google or Microsoft. Add a password to sign in with your email too.' : `Use at least ${minLength} characters. A passphrase is easier to remember.`} />
      <CardBody>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          {has.data !== false ? (
            <Field label="Current password" error={errors.current_password}>
              {(f) => <PasswordInput {...f} value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />}
            </Field>
          ) : null}
          <div className="grid content-start gap-2">
            <Field label="New password" error={errors.new_password}>
              {(f) => <PasswordInput {...f} value={next} onChange={(e) => (setNext(e.target.value), setErrors({}))} autoComplete="new-password" minLength={minLength} required />}
            </Field>
            <PasswordStrength password={next} minLength={minLength} />
          </div>
          <Field label="Confirm new password" error={errors.confirm}>
            {(f) => <PasswordInput {...f} value={confirm} onChange={(e) => (setConfirm(e.target.value), setErrors({}))} autoComplete="new-password" required />}
          </Field>
          <div className="flex justify-end sm:col-span-2">
            <Button type="submit" variant="secondary" loading={change.isPending} disabled={!next || !confirm || (has.data !== false && !current)}>
              <KeyRound /> {has.data === false ? 'Set password' : 'Change password'}
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  )
}

function NotificationSettings() {
  const prefs = usePreferences()
  const set = useSetPreference()
  return (
    <Card id="notifications">
      <CardHeader title="Notifications" description="Choose what reaches you, and how." level={2} />
      <CardBody className="pt-3">
        {prefs.error ? (
          <ErrorState message={prefs.error.message} onRetry={() => void prefs.refetch()} />
        ) : prefs.isLoading ? (
          <div className="grid gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-2 font-medium">About</th>
                <th className="w-20 py-2 text-center font-medium">In app</th>
                <th className="w-20 py-2 text-center font-medium">Email</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(prefs.data ?? []).map((p) => {
                const save = (patch: { email?: boolean; in_app?: boolean }) => set.mutate({ kind: p.kind, email: p.email, in_app: p.in_app, ...patch }, { onError: (e) => toast.error(e.message) })
                return (
                  <tr key={p.kind}>
                    <td className="py-3 pr-3">{p.title}</td>
                    <td className="py-3 text-center">
                      <Switch checked={p.in_app} onCheckedChange={(v) => save({ in_app: v })} aria-label={`${p.title}: in the app`} />
                    </td>
                    <td className="py-3 text-center">
                      {p.email_available ? <Switch checked={p.email} onCheckedChange={(v) => save({ email: v })} aria-label={`${p.title}: by email`} /> : <span className="text-xs text-subtle">—</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </CardBody>
    </Card>
  )
}

const roles: Record<string, string> = { owner: 'Owner', admin: 'Admin', manager: 'Manager', learner: 'Learner' }

/** Who you are, at a glance (mockup 14): the details you can change are in the cards below. */
function IdentityCard() {
  const { data: me } = useMe()
  if (!me) return <Skeleton className="h-24 rounded-lg" />
  const companies = me.memberships ?? []
  return (
    <Card className="flex flex-wrap items-center gap-4 p-5">
      <Avatar name={me.full_name || me.email} src={me.avatar_url} size="lg" />
      <div className="min-w-0 flex-1">
        <p className="text-lg font-semibold tracking-tight break-words">{me.full_name || 'Add your name'}</p>
        <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-muted">
          <Mail className="size-3.5 shrink-0" aria-hidden /> <span className="min-w-0 break-all">{me.email}</span>
        </p>
        {companies.length ? (
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
            <Building2 className="size-3.5 shrink-0" aria-hidden /> {companies.length === 1 ? companies[0]!.name : `${companies.length} companies`}
          </p>
        ) : null}
      </div>
      <Button variant="secondary" asChild>
        <a href="#profile">Edit profile</a>
      </Button>
    </Card>
  )
}

/** The learner's numbers and the places they lead to (mockup 14's right-hand column). */
function LearningOverview() {
  const courses = useMyCourses()
  const certs = useMyCertificates()
  const items = courses.data?.pages.flatMap((p) => p.items) ?? []
  const more = !!courses.hasNextPage
  const rows: [string, number | undefined, boolean, typeof BookOpen, string][] = [
    ['Courses enrolled', courses.data ? items.length : undefined, more, BookOpen, '/learn'],
    ['Courses completed', courses.data ? items.filter((i) => i.progress_pct >= 100).length : undefined, more, CheckCircle2, '/learn'],
    [certs.data?.length === 1 ? 'Certificate earned' : 'Certificates earned', certs.data?.length, false, Award, '/learn/certificates'],
  ]
  return (
    <Card>
      <CardHeader title="Learning overview" level={2} />
      <CardBody className="grid gap-1 pt-3">
        {rows.map(([label, n, plus, Icon, to]) => (
          <Link key={label} to={to} className="group -mx-2 flex items-center gap-3 rounded-md px-2 py-2 transition-colors duration-150 hover:bg-surface-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-text">
              <Icon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-lg leading-tight font-semibold tabular">
                {n == null ? <Skeleton className="h-5 w-8" /> : <><CountUp value={n} />{plus ? '+' : ''}</>}
              </div>
              <div className="text-xs text-muted">{label}</div>
            </div>
            <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
          </Link>
        ))}
        <Link to="/learn/achievements" className="mt-2 inline-flex items-center gap-1.5 justify-self-start text-sm font-medium text-primary hover:underline">
          <Trophy className="size-4" aria-hidden /> See your achievements <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </CardBody>
    </Card>
  )
}

const SECTIONS = [
  ['profile', 'Profile'],
  ['password', 'Password and sign-in'],
  ['notifications', 'Notifications'],
  ['companies', 'Companies'],
] as const

export function AccountPage() {
  const { data: me } = useMe()
  const companies = me?.memberships ?? []
  const shortcuts = usePhoneShortcuts()
  useEffect(() => {
    // arriving from "Settings" on the notifications page: go to that section
    const id = location.hash.slice(1)
    if (id) window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' }), 120)
  }, [])
  return (
    <>
      <PageHeader title="Account" description="Your profile, sign-in, notifications and companies." />
      <nav aria-label="Account" className="mb-6 overflow-hidden rounded-lg border border-border bg-surface shadow-sm md:hidden">
        {shortcuts.map(({ to, label, Icon }) => (
          <Link key={to} to={to} className="flex items-center gap-3 border-b border-border px-4 py-3 text-sm transition-colors duration-150 last:border-0 hover:bg-surface-2">
            {Icon ? <Icon className="size-[18px] shrink-0 text-muted" aria-hidden /> : null} <span className="min-w-0 flex-1">{label}</span> <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
          </Link>
        ))}
      </nav>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,48rem)_320px]">
      <div className="stagger grid min-w-0 gap-6 [&>*]:scroll-mt-24">
        <IdentityCard />
        {/* jump to a section: the page is long on a laptop */}
        <nav aria-label="Account sections" className="-mt-2 hidden flex-wrap gap-1 md:flex">
          {SECTIONS.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="rounded-full border border-border bg-surface px-3 py-1.5 text-[13px] font-medium text-muted transition-colors duration-150 hover:border-primary/40 hover:text-text">
              {label}
            </a>
          ))}
        </nav>
        <Profile />
        <Password />
        <TwoStepCard />
        <NotificationSettings />
        <Card id="companies">
          <CardHeader level={2} title="Companies" description="Workspaces you belong to. Training they assign appears in My learning." />
          <CardBody>
            {companies.length ? (
              <ul className="divide-y divide-border">
                {companies.map((m) => (
                  <li key={m.org_id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary-soft-text">
                      <Building2 className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1 font-medium break-words">{m.name}</span>
                    <Badge>{roles[m.role] ?? m.role}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-start gap-2 text-sm text-muted">
                <User className="mt-0.5 size-4 shrink-0" /> You're not part of a company. If your employer invites you, the company shows here.
              </p>
            )}
          </CardBody>
        </Card>
      </div>
      <aside aria-label="Your learning" className="hidden content-start gap-6 xl:grid">
        <div className="sticky top-24">
          <LearningOverview />
        </div>
      </aside>
      </div>
    </>
  )
}
