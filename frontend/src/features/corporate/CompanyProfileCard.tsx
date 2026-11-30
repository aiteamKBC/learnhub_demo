/** Company settings (M24): billing details printed on receipts (W11) and whether people on the
 * company's email domain may ask to join (W7, W12). The domain itself comes from the owner's
 * email and can't be typed in. Owners and admins edit; everyone else reads. */
import { AtSign, Save } from 'lucide-react'
import { type FormEvent, useEffect, useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { useIsOrgAdmin } from '@/features/org/api'
import { COUNTRIES } from '@/lib/countries'

import { useCompanyProfile, useUpdateCompanyProfile } from './programSeats'

const SIZES = ['1-10', '11-50', '51-200', '201-1000', '1000+']
const EMPTY = { line1: '', line2: '', city: '', state: '', postal_code: '', country: '' }

export function CompanyProfileCard() {
  const admin = useIsOrgAdmin()
  const q = useCompanyProfile(admin)
  const save = useUpdateCompanyProfile()
  const [legal, setLegal] = useState('')
  const [vat, setVat] = useState('')
  const [size, setSize] = useState('')
  const [sector, setSector] = useState('')
  const [address, setAddress] = useState(EMPTY)
  useEffect(() => {
    if (!q.data) return
    setLegal(q.data.legal_name)
    setVat(q.data.vat_number)
    setSize(q.data.size_band)
    setSector(q.data.sector)
    setAddress({ ...EMPTY, ...q.data.billing_address })
  }, [q.data])
  if (!admin) return null
  if (q.error) return <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
  if (q.isLoading || !q.data) return <Skeleton className="h-80 rounded-lg" />
  const at = (k: keyof typeof EMPTY) => ({ value: address[k], onChange: (e: { target: { value: string } }) => setAddress((a) => ({ ...a, [k]: e.target.value })) })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate(
      { legal_name: legal.trim(), vat_number: vat.trim(), size_band: size, sector: sector.trim(), billing_address: address },
      { onSuccess: () => toast.success('Company details saved'), onError: (err) => toast.error((err as Error).message) },
    )
  }
  const toggleJoin = (on: boolean) =>
    save.mutate({ domain_join: on }, { onSuccess: () => toast.success(on ? 'People on your domain can ask to join' : 'Asking to join is off'), onError: (err) => toast.error((err as Error).message) })

  return (
    <>
      <Card>
        <CardHeader title="Your company's domain" description="People who sign up with an email address on it can ask to join. You approve each one, and joining is free." />
        <CardBody>
          {q.data.email_domain ? (
            <label className="flex items-center justify-between gap-4 rounded-lg border border-border p-4">
              <span className="flex min-w-0 items-center gap-3 text-sm">
                <AtSign className="size-4 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0">
                  <span className="block font-medium break-all">@{q.data.email_domain}</span>
                  <span className="block text-muted">Let people on this domain ask to join</span>
                </span>
              </span>
              <Switch checked={q.data.domain_join} onCheckedChange={toggleJoin} disabled={save.isPending} aria-label="Let people on your domain ask to join" />
            </label>
          ) : (
            <p className="text-sm text-muted">Your company was set up with a personal email address, so there's no company domain. Invite people by email instead.</p>
          )}
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Billing details" description="Printed on your receipts." />
        <CardBody>
          <form className="grid gap-4" onSubmit={submit}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Legal name">{(p) => <Input {...p} maxLength={200} value={legal} onChange={(e) => setLegal(e.target.value)} />}</Field>
              <Field label="VAT number">{(p) => <Input {...p} maxLength={40} value={vat} onChange={(e) => setVat(e.target.value)} />}</Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Address line 1">{(p) => <Input {...p} maxLength={120} autoComplete="address-line1" {...at('line1')} />}</Field>
              <Field label="Address line 2">{(p) => <Input {...p} maxLength={120} autoComplete="address-line2" {...at('line2')} />}</Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Town or city">{(p) => <Input {...p} maxLength={120} autoComplete="address-level2" {...at('city')} />}</Field>
              <Field label="Postcode">{(p) => <Input {...p} maxLength={20} autoComplete="postal-code" {...at('postal_code')} />}</Field>
              <Field label="Country">
                {(p) => (
                  <NativeSelect {...p} {...at('country')}>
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
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Company size">
                {(p) => (
                  <NativeSelect {...p} value={size} onChange={(e) => setSize(e.target.value)}>
                    <option value="">Not given</option>
                    {SIZES.map((v) => (
                      <option key={v} value={v}>
                        {v} people
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
              <Field label="Sector">{(p) => <Input {...p} maxLength={80} value={sector} onChange={(e) => setSector(e.target.value)} />}</Field>
            </div>
            <div>
              <Button type="submit" loading={save.isPending}>
                <Save /> Save details
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </>
  )
}
