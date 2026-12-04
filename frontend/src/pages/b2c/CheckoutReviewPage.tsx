import { Coins, Crown, Lock, Package } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/misc'
import {
  useMoney,
  usePackCheckout,
  usePackageCheckout,
  useSubscriptionCheckout,
  useTopUpCheckout,
  useWalletBalance,
} from '@/features/b2c/api'
import { useMe, useUpdateMe } from '@/features/identity/auth'
import { COUNTRIES } from '@/lib/countries'
import { count } from '@/lib/format'
import { BackLink } from '@/components/layout/BackLink'
import { useNavigate } from '@/lib/router'
import { leavePage } from '@/lib/unsaved'

// ------------------------------------------------------------------ types

export type ReviewItem =
  | { kind: 'pack'; packId: string; name: string; tokenAmount: number; amountMinor: number; currency: string; successPath: string; cancelPath: string }
  | { kind: 'topup'; amountMinor: number; currency: string; estTokens: number | null; successPath: string; cancelPath: string }
  | { kind: 'package'; packageId: string; name: string; courseCount: number; amountMinor: number; currency: string; successPath: string; cancelPath: string }
  | { kind: 'subscription'; planId: string; name: string; interval: string; amountMinor: number; currency: string; successPath: string; cancelPath: string }

// ------------------------------------------------------------------ page

export function CheckoutReviewPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const item = location.state as ReviewItem | null

  // If someone lands here without state (e.g. a direct link), send them back.
  useEffect(() => {
    if (!item) navigate('/plans', { replace: true })
  }, [item, navigate])

  if (!item) return null

  return (
    <div className="relative isolate min-h-[70vh]">
      <div className="relative mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <PageHeader
          title="Review your purchase"
          description="Check what you're buying and your details, then pay securely with Stripe."
          back={<BackLink fallback={{ to: item.cancelPath, label: 'the previous page' }} />}
        />
        <div className="grid gap-6">
          <ItemSummary item={item} />
          <BuyerForm item={item} />
        </div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ item summary card

function ItemSummary({ item }: { item: ReviewItem }) {
  const fmt = useMoney()
  const icon =
    item.kind === 'pack' || item.kind === 'topup' ? <Coins className="size-5" /> :
    item.kind === 'package' ? <Package className="size-5" /> :
    <Crown className="size-5" />

  const title =
    item.kind === 'pack' ? item.name :
    item.kind === 'topup' ? 'Custom top-up' :
    item.kind === 'package' ? item.name :
    item.name

  const subtitle =
    item.kind === 'pack' ? `${count(item.tokenAmount)} tokens` :
    item.kind === 'topup' ? (item.estTokens ? `≈ ${count(item.estTokens)} tokens` : 'Custom amount') :
    item.kind === 'package' ? `${item.courseCount} ${item.courseCount === 1 ? 'course' : 'courses'}` :
    `${item.interval === 'year' ? 'Yearly' : 'Monthly'} plan`

  return (
    <Card>
      <CardHeader title="Your order" level={2} />
      <CardBody className="grid gap-4">
        <div className="flex items-center gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-text">
            {icon}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold break-words">{title}</p>
            <p className="text-sm text-muted">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-t border-border pt-4">
          <span className="font-semibold">Total to pay</span>
          <span className="text-2xl font-bold tracking-tight tabular-nums">{fmt(item.amountMinor, item.currency)}</span>
        </div>
      </CardBody>
    </Card>
  )
}

// ------------------------------------------------------------------ buyer form + confirm

function BuyerForm({ item }: { item: ReviewItem }) {
  const { data: me } = useMe()
  const updateMe = useUpdateMe()
  const fmt = useMoney()
  const wallet = useWalletBalance({ enabled: item.kind === 'pack' || item.kind === 'topup' })

  const packCheckout = usePackCheckout()
  const topUpCheckout = useTopUpCheckout()
  const packageCheckout = usePackageCheckout()
  const subCheckout = useSubscriptionCheckout()

  // Pre-fill from profile; keyed on me.id so it only runs once per user load
  const [init, setInit] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [countryCode, setCountryCode] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (me && init !== me.id) {
    setInit(me.id)
    setEmail(me.email)
    setPhone(me.phone || '')
    setCountryCode(me.country || '')
  }

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  const phoneValid = phone.trim().length >= 6
  const countryValid = countryCode.length === 2
  const canSubmit = emailValid && phoneValid && countryValid && !submitting

  /** Remember the real pre-checkout balance: the result page says "Tokens added" only once
   * the balance rises above it. Without a known balance it stores nothing and the result
   * page only points to the wallet, never claiming a credit it cannot see. */
  const rememberBalance = async () => {
    const before = (await wallet.refetch()).data?.balance // fresh, not a cached figure
    try {
      if (before == null) sessionStorage.removeItem('b2c-token-baseline')
      else sessionStorage.setItem('b2c-token-baseline', String(before))
    } catch { /* private mode */ }
  }

  const confirm = async () => {
    if (!canSubmit) return
    setSubmitting(true)

    try {
      // 1. Save phone + country to profile (fire and forget — these are for CRM, not gating)
      await updateMe.mutateAsync({ phone: phone.trim(), country: countryCode })
    } catch {
      // Profile save is best-effort; don't block checkout
    }

    // 2. Call the appropriate checkout endpoint
    const customerEmail = email !== me?.email ? email : undefined

    const onSuccess = (r: { url: string }) => leavePage(r.url)
    const onError = (e: unknown) => {
      setSubmitting(false)
      toast.error((e as Error).message)
    }

    try {
      if (item.kind === 'pack') {
        await rememberBalance()
        const r = await packCheckout.mutateAsync({
          packId: item.packId,
          successPath: item.successPath,
          cancelPath: item.cancelPath,
          customerEmail,
        })
        onSuccess(r)
      } else if (item.kind === 'topup') {
        await rememberBalance()
        const r = await topUpCheckout.mutateAsync({
          amountMinor: item.amountMinor,
          currency: item.currency,
          successPath: item.successPath,
          cancelPath: item.cancelPath,
          customerEmail,
        })
        onSuccess(r)
      } else if (item.kind === 'package') {
        const r = await packageCheckout.mutateAsync({
          packageId: item.packageId,
          successPath: item.successPath,
          cancelPath: item.cancelPath,
          customerEmail,
        })
        onSuccess(r)
      } else if (item.kind === 'subscription') {
        const r = await subCheckout.mutateAsync({
          planId: item.planId,
          successPath: item.successPath,
          cancelPath: item.cancelPath,
          customerEmail,
        })
        onSuccess(r)
      }
    } catch (e) {
      onError(e)
    }
  }

  return (
    <Card>
      <CardHeader title="Your details" description="We need these for your receipt and invoice." level={2} />
      <form
        className="grid gap-4 p-5"
        onSubmit={(e) => {
          e.preventDefault()
          void confirm()
        }}
      >
        <Field label="Email" error={email && !emailValid ? 'Enter a full email address, like name@example.com.' : undefined} hint="We send your receipt here.">
          {(p) => <Input {...p} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />}
        </Field>
        <Field label="Phone number" error={phone && !phoneValid ? 'Enter at least 6 digits.' : undefined} hint="Include your country code.">
          {(p) => <Input {...p} type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+44 7700 900123" />}
        </Field>
        <Field label="Country">
          {(p) => (
            <NativeSelect {...p} autoComplete="country" value={countryCode} onChange={(e) => setCountryCode(e.target.value)}>
              <option value="">Choose your country</option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>{c.name}</option>
              ))}
            </NativeSelect>
          )}
        </Field>

        <div className="grid gap-2 border-t border-border pt-4">
          <Button type="submit" className="w-full" size="lg" disabled={!canSubmit} loading={submitting}>
            <Lock /> Pay {fmt(item.amountMinor, item.currency)}
          </Button>
          <p className="text-center text-xs text-muted">You'll finish paying on Stripe's secure page, then come back here.</p>
        </div>
      </form>
    </Card>
  )
}
