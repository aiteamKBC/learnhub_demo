import { useQueryClient } from '@tanstack/react-query'
import { LockKeyhole, Mail } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import type { components } from '@/api/schema'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password'
import { AuthError, SignedInAsOther, useLogin, useMfaAuthenticate, useSwitchAccount } from '@/features/identity/auth'
import { usePublicSettings } from '@/features/platform/api'
import { staffHome } from '@/lib/area-entry'

import { AudienceSwitch, orgSignupNext, useAudience } from './AudienceSwitch'
import { LoginShell } from './LoginShell'
import { LoginSubmit } from './LoginSubmit'
import { SocialButtons } from './SocialButtons'
import { Link, useNavigate } from '@/lib/router'

export function LoginPage() {
  const [params] = useSearchParams()
  // organisations land in their workspace (/business sends new companies on to set-up)
  const { audience, next, nextParam } = useAudience()
  const org = audience === 'org'
  const qc = useQueryClient()
  // the sign-in hooks refetch the user before these callbacks run. On the organisation side,
  // someone who runs a company opens its workspace; someone who runs none is offered to set one
  // up (the workspace guard would otherwise send them to their own learning)
  const land = () => {
    const me = qc.getQueryData<components['schemas']['MeOut'] | null>(['me'])
    // M29 (R6): staff start in their main area (or the first staff area they can enter)
    const staff = !nextParam && me?.is_staff ? staffHome({ perms: new Set(me.staff_permissions ?? []) }, me.staff_main_area) : null
    if (staff) return navigate(staff, { replace: true })
    // M25 (V7): a company account works in its company, whichever side of the page it used
    const company = me?.account_kind === 'company'
    if ((!org && !company) || nextParam) return navigate(next, { replace: true })
    const manages = me?.memberships?.some((m) => ['owner', 'admin', 'manager'].includes(m.role))
    navigate(manages ? '/business' : orgSignupNext, { replace: true })
  }
  const navigate = useNavigate()
  const login = useLogin()
  const switchAccount = useSwitchAccount()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const mfa = useMfaAuthenticate()
  const [step, setStep] = useState<'password' | 'code'>('password')
  const [code, setCode] = useState('')
  const { settings } = usePublicSettings()
  const err = (switchAccount.error ?? login.error) instanceof AuthError ? ((switchAccount.error ?? login.error) as AuthError) : null
  // another person is already signed in on this browser: never swap them out without asking
  const other = login.error instanceof SignedInAsOther && !switchAccount.isSuccess ? login.error : null
  const signupQuery = new URLSearchParams([...(org ? [['as', 'org']] : []), ...(params.get('next') ? [['next', next]] : [])]).toString()
  const signupHref = signupQuery ? `/signup?${signupQuery}` : '/signup'

  const submit = (e: FormEvent) => {
    e.preventDefault()
    login.mutate({ email, password }, { onSuccess: (r) => (r === 'mfa' ? setStep('code') : land()) })
  }

  if (step === 'code') {
    const codeErr = mfa.error instanceof AuthError ? mfa.error : null
    return (
      <LoginShell verification title="Enter your code" subtitle="Open your authenticator app and type the 6-digit code. Lost your phone? Use one of your recovery codes.">
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            mfa.mutate(code.replace(/\s/g, ''), { onSuccess: land })
          }}
        >
          <Field label="Code" error={codeErr?.fields.code ?? (codeErr && !Object.keys(codeErr.fields).length ? codeErr.message : undefined)}>
            {(p) => <Input {...p} inputMode="numeric" autoComplete="one-time-code" autoFocus required value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} />}
          </Field>
          <Button type="submit" size="lg" loading={mfa.isPending} disabled={code.trim().length < 6} className="w-full">
            Verify and log in
          </Button>
          <Button type="button" variant="ghost" onClick={() => (setStep('password'), setCode(''), mfa.reset())}>
            Back
          </Button>
        </form>
      </LoginShell>
    )
  }

  return (
    <LoginShell
      title={org ? 'Organisation sign in' : 'Sign in'}
      subtitle={org ? 'Your people. Their potential. Sign in to your workspace.' : 'Pick up where you left off. Sign in to continue.'}
      footer={
        settings['access.registration_enabled'] ? (
          <>
            {org ? 'New here? ' : 'No account yet? '}
            <Link to={signupHref} className="font-medium text-primary hover:underline">
              {org ? 'Set up your organisation' : 'Create an account'}
            </Link>
          </>
        ) : null
      }
    >
      <AudienceSwitch path="/login" />
      <SocialButtons next={next} />
      <form onSubmit={submit} className="login-form">
        {err && !Object.keys(err.fields).length ? (
          <p role="alert" className={err.pendingVerification ? 'rounded-md bg-info-soft px-3 py-2.5 text-sm text-info' : 'rounded-md bg-danger-soft px-3 py-2.5 text-sm text-danger'}>
            {err.message}
          </p>
        ) : null}
        <div className="login-email-field">
          <Field label="Email" error={err?.fields.email}>
            {(p) => <Input {...p} icon={<Mail aria-hidden />} type="email" name="email" placeholder="you@example.com" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}
          </Field>
        </div>
        <div className="login-password-field">
          <Field label="Password" error={err?.fields.password}>
            {(p) => <PasswordInput {...p} name="password" placeholder="Enter your password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}
          </Field>
          <LockKeyhole className="login-password-icon" aria-hidden />
          <Link to="/account/password/reset" className="login-forgot">
            Forgot password?
          </Link>
        </div>
        {other ? (
          <div role="alert" className="grid animate-reveal gap-3 rounded-md border border-warning/40 bg-warning-soft px-3 py-3 text-sm">
            <p>
              You're logged in as <strong className="break-all">{other.email}</strong> on this browser. Log out of it to log in as {email.trim() || 'someone else'}?
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                loading={switchAccount.isPending}
                onClick={() => switchAccount.mutate({ email, password }, { onSuccess: (r) => (r === 'mfa' ? setStep('code') : land()) })}
              >
                Log out and continue
              </Button>
              <Button type="button" size="sm" variant="secondary" onClick={() => navigate('/', { replace: true })}>
                Stay logged in as {other.email.split('@')[0]}
              </Button>
            </div>
          </div>
        ) : null}
        <LoginSubmit ready={!!email.trim() && !!password} loading={login.isPending || switchAccount.isPending} />
      </form>
    </LoginShell>
  )
}
