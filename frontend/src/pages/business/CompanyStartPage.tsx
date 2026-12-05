import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Building2, Check, Hourglass, Plus, X } from 'lucide-react'
import { type ChangeEvent, type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import type { components } from '@/api/schema'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { useCurrencies } from '@/features/commerce/api'
import { useCompanySignup, useOpenSetup } from '@/features/corporate/programSeats'
import { useWorkspace } from '@/features/identity/workspace'
import { cn } from '@/lib/cn'
import { COUNTRIES } from '@/lib/countries'
import { Link, useNavigate } from '@/lib/router'
import { useUnsavedChanges } from '@/lib/unsaved'

import { CompanySetupSelect } from './CompanySetupSelect'
import './company-start.css'

const SIZES = ['1-10', '11-50', '51-200', '201-1000', '1000+']
const ADDRESS = { line1: '', line2: '', city: '', state: '', postal_code: '', country: '' }

const STEPS = [
  { label: 'Company', title: 'Your company', hint: 'Start with your company name and the currency for your training.', optional: false },
  { label: 'Billing', title: 'Billing details', hint: 'Add the legal name and address to print on your receipts.', optional: false },
  { label: 'About', title: 'About your company', hint: 'Tell us a little about your company so we can support you.', optional: true },
  { label: 'Teams', title: 'Sites and departments', hint: 'Group your people so managers see their own teams.', optional: true },
  { label: 'HR system', title: 'Connect your HR system', hint: 'Bring in your people and departments from Breathe HR.', optional: true },
  { label: 'Brand', title: 'Make it your own', hint: 'Add your logo and colours. You can change them later in Settings.', optional: true },
] as const

/** Keep every step mounted so even unfinished list entries survive Back/Next. */
function StepFields({ index, step, pending, children }: { index: number; step: number; pending: boolean; children: ReactNode }) {
  return (
    <fieldset disabled={index !== step || pending} className={cn('min-w-0 gap-4', index === step ? 'grid animate-reveal' : 'hidden')}>
      <legend className="sr-only">{STEPS[index].title}</legend>
      {children}
    </fieldset>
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
            <Button type="button" variant="secondary" className="h-11" onClick={add} disabled={!draft.trim()} aria-label={`Add to ${label.toLowerCase()}`}>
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
                    className="ui-button bg-danger text-on-danger shadow-sm grid size-5 shrink-0 place-items-center rounded-full transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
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
  const [step, setStep] = useState(0)
  const stepHeading = useRef<HTMLHeadingElement>(null)
  const current = STEPS[step]
  const last = step === STEPS.length - 1
  useEffect(() => {
    // Announce the new step and keep keyboard focus near its fields.
    stepHeading.current?.focus({ preventScroll: true })
  }, [step])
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
    onChange: (e: ChangeEvent<HTMLInputElement>) => setAddress((a) => ({ ...a, [k]: e.target.value })),
  })
  // once the company is created nothing is unsaved: the move to the workspace happens a moment
  // later (after `me` reloads), and the form must not report its text again in between
  const billingDone = legal.trim() !== '' && (['line1', 'city', 'postal_code', 'country'] as const).every((k) => address[k].trim() !== '')
  const typed = [name, legal, vat, size, sector, logo, color, hrKey, ...Object.values(address)].some((v) => v.trim() !== '') || sites.length > 0 || departments.length > 0 || currency !== 'GBP' || hrEnv !== 'production'
  const release = useUnsavedChanges(typed && !signup.isPending && !signup.isSuccess)
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (signup.isPending || signup.isSuccess) return
    if (step === 0 && name.trim().length < 2) {
      toast.error('Enter a company name with at least 2 characters.')
      return
    }
    if (step === 1 && !billingDone) {
      toast.error('Complete the required billing details.')
      if (!address.country) e.currentTarget.querySelector<HTMLButtonElement>('[aria-required="true"]')?.focus()
      return
    }
    if (!last) {
      setStep((s) => s + 1)
      return
    }
    if (name.trim().length < 2 || !billingDone) {
      setStep(name.trim().length < 2 ? 0 : 1)
      return
    }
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
    <Card className="company-setup-card max-w-2xl overflow-hidden p-0 animate-reveal">
      <div className="company-setup-header border-b border-border p-5 sm:px-6">
        <Progress
          className="company-setup-progress"
          title={`Step ${step + 1} of ${STEPS.length}`}
          value={((step + 1) / STEPS.length) * 100}
          label={`Company setup: step ${step + 1} of ${STEPS.length}, ${current.title}`}
        />
        <nav aria-label="Company setup steps" className="mt-4">
          <ol className="grid grid-cols-3 gap-3 sm:grid-cols-6 sm:gap-2">
            {STEPS.map((item, i) => (
              <li key={item.label} aria-current={i === step ? 'step' : undefined}>
                <button
                  type="button"
                  disabled={i > step || signup.isPending || signup.isSuccess}
                  onClick={() => setStep(i)}
                  aria-label={`${i + 1}. ${item.label}${i < step ? ', completed' : ''}`}
                  className={cn('flex w-full flex-col items-center gap-1.5 rounded-md text-center text-xs leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-default', i <= step ? 'text-primary' : 'text-muted')}
                >
                  <span aria-hidden className={cn('grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold transition-colors', i < step ? 'border-primary bg-primary-soft text-primary' : i === step ? 'border-primary bg-primary text-on-primary' : 'border-border bg-surface/60 text-muted')}>
                    {i < step ? <Check className="size-4" /> : i + 1}
                  </span>
                  <span className={cn(i === step && 'font-semibold')}>{item.label}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </div>
      <form className="company-setup-form grid gap-6 p-5 sm:p-6" onSubmit={submit}>
        <div>
          <div className="flex items-center gap-3">
            <h2 ref={stepHeading} tabIndex={-1} className="text-lg font-semibold outline-none">{current.title}</h2>
            <span className={cn('rounded-full px-2.5 py-1 text-xs font-medium', current.optional ? 'bg-surface-2 text-muted' : 'bg-primary-soft text-primary-soft-text')}>
              {current.optional ? 'Optional' : 'Required'}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">{current.hint}</p>
        </div>
        <StepFields index={0} step={step} pending={signup.isPending}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Company name">{(p) => <Input {...p} required minLength={2} maxLength={200} value={name} onChange={(e) => setName(e.target.value)} autoComplete="organization" />}</Field>
            <Field label="Pay in" hint="Your seat prices and receipts use this currency.">
              {(p) => (
                <CompanySetupSelect
                  {...p}
                  value={currency}
                  onValueChange={setCurrency}
                  options={(currencies.data ?? [{ code: 'GBP', name: 'Pound sterling', exponent: 2 }]).map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))}
                  placeholder="Choose a currency…"
                />
              )}
            </Field>
          </div>
        </StepFields>
        <StepFields index={1} step={step} pending={signup.isPending}>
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
                <CompanySetupSelect {...p} allowEmpty aria-required="true" autoComplete="country" value={address.country} onValueChange={(country) => setAddress((a) => ({ ...a, country }))} options={COUNTRIES.map((c) => ({ value: c.code, label: c.name }))} />
              )}
            </Field>
          </div>
        </StepFields>
        <StepFields index={2} step={step} pending={signup.isPending}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Company size">
              {(p) => (
                <CompanySetupSelect {...p} allowEmpty value={size} onValueChange={setSize} options={SIZES.map((v) => ({ value: v, label: `${v} people` }))} />
              )}
            </Field>
            <Field label="Sector">{(p) => <Input {...p} maxLength={80} value={sector} onChange={(e) => setSector(e.target.value)} placeholder="e.g. Construction" />}</Field>
          </div>
        </StepFields>
        <StepFields index={3} step={step} pending={signup.isPending}>
          <NameList label="Sites or branches" hint="Each place you work from, such as a branch or a franchise." placeholder="e.g. Leeds branch" names={sites} onChange={setSites} />
          <NameList label="Departments" hint="Add more, and teams inside them, later on the Locations and teams page." placeholder="e.g. Finance" names={departments} onChange={setDepartments} />
        </StepFields>
        <StepFields index={4} step={step} pending={signup.isPending}>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
            <Field label="Breathe HR API key" hint="In Breathe HR: Configure, then API setup. We store it encrypted.">
              {(p) => <Input {...p} type="password" autoComplete="off" spellCheck={false} maxLength={200} value={hrKey} onChange={(e) => setHrKey(e.target.value)} />}
            </Field>
            <Field label="Breathe account">
              {(p) => (
                <CompanySetupSelect {...p} value={hrEnv} onValueChange={(value) => setHrEnv(value as 'production' | 'sandbox')} options={[{ value: 'production', label: 'Live account' }, { value: 'sandbox', label: 'Sandbox (for testing)' }]} />
              )}
            </Field>
          </div>
          <p className="text-xs text-muted">No key yet? Skip this. You can connect Breathe HR any time from the HR system page.</p>
        </StepFields>
        <StepFields index={5} step={step} pending={signup.isPending}>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
            <Field label="Logo web address" hint="An https:// link to your logo image.">
              {(p) => <Input {...p} type="url" maxLength={500} value={logo} onChange={(e) => setLogo(e.target.value)} placeholder="https://" />}
            </Field>
            <Field label="Brand colour">
              {(p) => (
                <span className="flex items-center gap-2">
                  <input type="color" aria-label="Pick a brand colour" className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-border bg-surface" value={color || '#176b68'} onChange={(e) => setColor(e.target.value)} />
                  <Input {...p} maxLength={7} pattern="#[0-9a-fA-F]{6}" title="Use a hex colour such as #176B68." value={color} onChange={(e) => setColor(e.target.value)} placeholder="#176B68" />
                </span>
              )}
            </Field>
          </div>
          <p className="rounded-lg bg-surface-2 p-4 text-sm text-muted">
            You'll be the company's owner, and your workspace opens straight away. From there, browse the Marketplace to buy programmes, modules and courses for your team. People with an email address on
            your company's domain can ask to join, and you approve them.
          </p>
        </StepFields>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <Button type="button" variant="secondary" disabled={step === 0 || signup.isPending || signup.isSuccess} onClick={() => setStep((s) => s - 1)}>
            <ArrowLeft aria-hidden /> Back
          </Button>
          <Button key={step} type="submit" loading={signup.isPending} disabled={signup.isSuccess}>
            {last ? <><Building2 aria-hidden /> Create company</> : <>Continue <ArrowRight aria-hidden /></>}
          </Button>
        </div>
        {current.optional ? <p className="-mt-3 text-center text-xs text-muted">You can leave these details blank and finish them later in your workspace.</p> : null}
      </form>
    </Card>
  )
}

/** /business/start (M22, M26): company and billing details, optional setup steps, then straight to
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
    <div className="mx-auto w-full max-w-2xl">
      <div className="max-w-2xl">
        <PageHeader
          title="Set up your company"
          description="Set up your workspace in a few simple steps. Start with your company and billing details, then add the rest now or later."
        />
      </div>
      {body}
    </div>
  )
}
