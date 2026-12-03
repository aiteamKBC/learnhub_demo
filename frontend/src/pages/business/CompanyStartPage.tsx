import { useQueryClient } from '@tanstack/react-query'
import { Building2, ChevronDown, Hourglass, Plus, X } from 'lucide-react'
import { type ChangeEvent, type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import type { components } from '@/api/schema'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useCurrencies } from '@/features/commerce/api'
import { useCompanySignup, useOpenSetup } from '@/features/corporate/programSeats'
import { useWorkspace } from '@/features/identity/workspace'
import { cn } from '@/lib/cn'
import { COUNTRIES } from '@/lib/countries'
import { Link, useNavigate } from '@/lib/router'
import { useUnsavedChanges } from '@/lib/unsaved'

const SIZES = ['1-10', '11-50', '51-200', '201-1000', '1000+']
const ADDRESS = { line1: '', line2: '', city: '', state: '', postal_code: '', country: '' }

/** A part of the company form that can be folded away (optional details). */
function Section({ title, hint, open: start = false, children }: { title: string; hint: string; open?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(start)
  return (
    <div className="rounded-lg border border-border">
      <button type="button" className="flex w-full items-center justify-between gap-3 rounded-lg p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span>
          <span className="block text-sm font-medium">{title}</span>
          <span className="block text-xs text-muted">{hint}</span>
        </span>
        <ChevronDown className={cn('size-4 shrink-0 text-muted transition-transform duration-200 motion-reduce:transition-none', open && 'rotate-180')} aria-hidden />
      </button>
      {open ? <div className="grid gap-4 border-t border-border p-3 animate-reveal">{children}</div> : null}
    </div>
  )
}

/** A short list of names typed one at a time (sites, departments): Enter or "Add" adds one. */
function NameList({ label, hint, placeholder, names, onChange }: { label: string; hint: string; placeholder: string; names: string[]; onChange: (n: string[]) => void }) {
  const [draft, setDraft] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const add = () => {
    const v = draft.trim()
    if (v && !names.some((n) => n.toLowerCase() === v.toLowerCase()) && names.length < 50) onChange([...names, v.slice(0, 160)])
    setDraft('')
    input.current?.focus()
  }
  return (
    <Field label={label} hint={hint}>
      {(p) => (
        <div className="grid gap-2">
          <div className="flex gap-2">
            <Input
              {...p}
              ref={input}
              maxLength={160}
              value={draft}
              placeholder={placeholder}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  add()
                }
              }}
            />
            <Button type="button" variant="secondary" onClick={add} disabled={!draft.trim()} aria-label={`Add to ${label.toLowerCase()}`}>
              <Plus /> Add
            </Button>
          </div>
          {names.length ? (
            <ul className="flex flex-wrap gap-1.5" aria-label={label}>
              {names.map((n) => (
                <li key={n} className="inline-flex max-w-full animate-reveal items-center gap-1 rounded-full bg-primary-soft py-1 pr-1 pl-3 text-sm text-primary-soft-text">
                  <span className="min-w-0 truncate">{n}</span>
                  <button
                    type="button"
                    className="grid size-5 shrink-0 place-items-center rounded-full transition-colors duration-150 hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    aria-label={`Remove ${n}`}
                    onClick={() => onChange(names.filter((x) => x !== n))}
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </Field>
  )
}

type Created = components['schemas']['SeatSignupOut']

function CompanyForm({ onCreated }: { onCreated: (r: Created) => void }) {
  const currencies = useCurrencies()
  const signup = useCompanySignup()
  const [name, setName] = useState('')
  const [currency, setCurrency] = useState('GBP')
  const [legal, setLegal] = useState('')
  const [vat, setVat] = useState('')
  const [address, setAddress] = useState(ADDRESS)
  const [size, setSize] = useState('')
  const [sector, setSector] = useState('')
  const [logo, setLogo] = useState('')
  const [color, setColor] = useState('')
  const [sites, setSites] = useState<string[]>([])
  const [departments, setDepartments] = useState<string[]>([])
  const [hrKey, setHrKey] = useState('')
  const [hrEnv, setHrEnv] = useState<'production' | 'sandbox'>('production')
  const at = (k: keyof typeof ADDRESS) => ({
    value: address[k],
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setAddress((a) => ({ ...a, [k]: e.target.value })),
  })
  // once the company is created nothing is unsaved: the move to the workspace happens a moment
  // later (after `me` reloads), and the form must not report its text again in between
  const billingDone = legal.trim() !== '' && (['line1', 'city', 'postal_code', 'country'] as const).every((k) => address[k].trim() !== '')
  const typed = [name, legal, vat, sector, logo, hrKey, ...Object.values(address)].some((v) => v.trim() !== '') || sites.length > 0 || departments.length > 0
  const release = useUnsavedChanges(typed &&!signup.isPending && !signup.isSuccess)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    signup.mutate(
      {
        name: name.trim(),
        currency,
        legal_name: legal.trim(),
        vat_number: vat.trim(),
        size_band: size,
        sector: sector.trim(),
        billing_address: address,
        logo_url: logo.trim(),
        primary_color: color,
        sites,
        departments,
        hr_api_key: hrKey.trim(),
        hr_environment: hrEnv,
      },
      { onSuccess: (r) => (release(), onCreated(r)), onError: (err) => toast.error((err as Error).message) },
    )
  }
  return (
    <Card className="max-w-2xl p-5 animate-reveal">
      <form className="grid gap-4" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company name">{(p) => <Input {...p} required minLength={2} maxLength={200} value={name} onChange={(e) => setName(e.target.value)} autoComplete="organization" />}</Field>
          <Field label="Pay in" hint="Your seat prices and receipts use this currency.">
            {(p) => (
              <NativeSelect {...p} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {(currencies.data ?? [{ code: 'GBP', name: 'Pound sterling', exponent: 2 }]).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {c.name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
        </div>
        <fieldset className="grid gap-4 rounded-lg border border-border p-3">
          <legend className="px-1">
            <span className="block text-sm font-medium">Billing details</span>
            <span className="block text-xs text-muted">Needed. Printed on your receipts.</span>
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Legal name">{(p) => <Input {...p} required maxLength={200} value={legal} onChange={(e) => setLegal(e.target.value)} placeholder={name || 'Acme Trading Ltd'} />}</Field>
            <Field label="VAT number (optional)">{(p) => <Input {...p} maxLength={40} value={vat} onChange={(e) => setVat(e.target.value)} placeholder="GB123456789" />}</Field>
          </div>
          <Field label="Address line 1">{(p) => <Input {...p} required maxLength={120} autoComplete="address-line1" {...at('line1')} />}</Field>
          <Field label="Address line 2 (optional)">{(p) => <Input {...p} maxLength={120} autoComplete="address-line2" {...at('line2')} />}</Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Town or city">{(p) => <Input {...p} required maxLength={120} autoComplete="address-level2" {...at('city')} />}</Field>
            <Field label="Postcode">{(p) => <Input {...p} required maxLength={20} autoComplete="postal-code" {...at('postal_code')} />}</Field>
            <Field label="Country">
              {(p) => (
                <NativeSelect {...p} required autoComplete="country" {...at('country')}>
                  <option value="">Choose…</option>
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
          </div>
        </fieldset>
        <Section title="About your company" hint="Optional. Helps us support you.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Company size">
              {(p) => (
                <NativeSelect {...p} value={size} onChange={(e) => setSize(e.target.value)}>
                  <option value="">Choose…</option>
                  {SIZES.map((v) => (
                    <option key={v} value={v}>
                      {v} people
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Field label="Sector">{(p) => <Input {...p} maxLength={80} value={sector} onChange={(e) => setSector(e.target.value)} placeholder="e.g. Construction" />}</Field>
          </div>
        </Section>
        <Section title="Sites and departments" hint="Optional. Group your people so managers see their own teams.">
          <NameList label="Sites or branches" hint="Each place you work from, such as a branch or a franchise." placeholder="e.g. Leeds branch" names={sites} onChange={setSites} />
          <NameList label="Departments" hint="Add more, and teams inside them, later on the Locations and teams page." placeholder="e.g. Finance" names={departments} onChange={setDepartments} />
        </Section>
        <Section title="HR system" hint="Optional. Bring in your people and departments from Breathe HR.">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
            <Field label="Breathe HR API key" hint="In Breathe HR: Configure, then API setup. We store it encrypted.">
              {(p) => <Input {...p} type="password" autoComplete="off" spellCheck={false} maxLength={200} value={hrKey} onChange={(e) => setHrKey(e.target.value)} />}
            </Field>
            <Field label="Breathe account">
              {(p) => (
                <NativeSelect {...p} value={hrEnv} onChange={(e) => setHrEnv(e.target.value as 'production' | 'sandbox')}>
                  <option value="production">Live account</option>
                  <option value="sandbox">Sandbox (for testing)</option>
                </NativeSelect>
              )}
            </Field>
          </div>
          <p className="text-xs text-muted">No key yet? Skip this. You can connect Breathe HR any time from the HR system page.</p>
        </Section>
        <Section title="Your brand" hint="Optional. You can change it later in Settings.">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
            <Field label="Logo web address" hint="An https:// link to your logo image.">
              {(p) => <Input {...p} type="url" maxLength={500} value={logo} onChange={(e) => setLogo(e.target.value)} placeholder="https://" />}
            </Field>
            <Field label="Brand colour">
              {(p) => (
                <span className="flex items-center gap-2">
                  <input type="color" aria-label="Pick a brand colour" className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-border bg-surface" value={color || '#6d28d9'} onChange={(e) => setColor(e.target.value)} />
                  <Input {...p} maxLength={7} value={color} onChange={(e) => setColor(e.target.value)} placeholder="#6D28D9" />
                </span>
              )}
            </Field>
          </div>
        </Section>
        <p className="text-sm text-muted">
          You'll be the company's owner, and your workspace opens straight away. From there, browse the Marketplace to buy programmes, modules and courses for your team. People with an email address on
          your company's domain can ask to join, and you approve them.
        </p>
        <div>
          <Button type="submit" loading={signup.isPending} disabled={name.trim().length < 2 || !billingDone}>
            <Building2 /> Create company
          </Button>
        </div>
      </form>
    </Card>
  )
}

/** /business/start (M22, M26): the company's details, all but the name optional, then straight to
 * the workspace (training is bought later from the Marketplace). A company left in the old
 * setup (nothing paid yet) is opened here when its owner comes back. */
export function CompanyStartPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { memberships, switchTo } = useWorkspace()
  const open = useOpenSetup()
  const settingUp = memberships.find((m) => m.onboarding_state !== 'active' && ['owner', 'admin'].includes(m.role))
  // M25: a manager can't finish someone else's set-up, or start a company while they wait for one
  const waiting = settingUp ? undefined : memberships.find((m) => m.onboarding_state !== 'active' && m.role === 'manager')
  const tried = useRef(false)

  const enter = async (orgId: string) => {
    switchTo(orgId)
    await qc.refetchQueries({ queryKey: ['me'], type: 'all' })
    navigate('/business', { replace: true })
  }

  useEffect(() => {
    if (!settingUp || tried.current) return
    tried.current = true
    switchTo(settingUp.org_id) // the open call goes to that company
    open.mutate(undefined, { onSuccess: () => void enter(settingUp.org_id) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingUp])

  const created = async (r: Created) => {
    if (r.hr_error) toast.warning(`Your company is ready, but Breathe HR wasn't connected: ${r.hr_error} You can try again on the HR system page.`, { duration: 10_000 })
    else toast.success(r.hr_connected ? 'Your company is ready. We are bringing in your people from Breathe HR.' : 'Your company is ready.')
    await enter(r.org_id)
  }

  let body
  if (settingUp && open.error) body = <ErrorState message={(open.error as Error).message} onRetry={() => open.mutate(undefined, { onSuccess: () => void enter(settingUp.org_id) })} />
  else if (settingUp) body = <Skeleton className="h-64 max-w-2xl" />
  else if (waiting)
    body = (
      <Card className="max-w-2xl animate-reveal">
        <EmptyState
          icon={<Hourglass />}
          title="Your company is still being set up"
          body={`An owner or admin of ${waiting.name} is finishing the set-up. You can open the workspace once they're done.`}
          action={
            <Button variant="secondary" asChild>
              <Link to="/learn">Go to my learning</Link>
            </Button>
          }
        />
      </Card>
    )
  else body = <CompanyForm onCreated={(r) => void created(r)} />

  return (
    <div className="mx-auto max-w-6xl">
      <div className="max-w-2xl">
        <PageHeader
          title="Set up your company"
          description="Enter your company's name and billing details. Add the rest now or later, then buy training for your team from the Marketplace in your workspace."
        />
      </div>
      {body}
    </div>
  )
}
