import { ArrowRight, Mail, MailCheck } from 'lucide-react'
import { type FormEvent, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { PasswordInput, PasswordStrength } from '@/components/ui/password'
import { AuthError, useSignup } from '@/features/identity/auth'
import { usePublicSettings } from '@/features/platform/api'
import { safeNext } from '@/lib/next'

import { AudienceSwitch, orgSignupNext, useAudience } from './AudienceSwitch'
import { SignupShell } from './SignupShell'
import { SocialButtons } from './SocialButtons'
import { Link, useNavigate } from '@/lib/router'

export function SignupPage() {
  const { audience, nextParam } = useAudience()
  const org = audience === 'org'
  // from a company invitation: a staff invite opens the organisation side (a company account, M25)
  const viaInvite = !!nextParam?.startsWith('/invite/')
  // an organisation goes on to set up its company; a learner to their learning
  const next = nextParam ? safeNext(nextParam) : org ? orgSignupNext : safeNext(null)
  const loginQuery = new URLSearchParams([...(org ? [['as', 'org']] : []), ...(nextParam ? [['next', next]] : [])]).toString()
  const loginHref = loginQuery ? `/login?${loginQuery}` : '/login'
  const navigate = useNavigate()
  const signup = useSignup()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [mismatch, setMismatch] = useState(false)
  const [sent, setSent] = useState(false)
  const err = signup.error instanceof AuthError ? signup.error : null
  const { settings } = usePublicSettings()
  const minLength = settings['security.password_min_length']

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (password !== confirm) return setMismatch(true)
    signup.mutate({ email, password, audience }, { onSuccess: (r) => (r === 'verify-email' ? setSent(true) : navigate(next, { replace: true })) })
  }

  if (sent) {
    return (
      <SignupShell org={org} viaInvite={viaInvite} title="Check your inbox">
        <div className="rounded-lg border border-border bg-surface p-6 text-center shadow-sm">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary-soft-text">
            <MailCheck className="size-6" />
          </span>
          <p className="mt-4 text-sm">
            We sent a confirmation link to <span className="font-medium">{email}</span>. Open it to finish creating your account.
          </p>
          <p className="mt-3 text-xs text-muted">Nothing there? Check your junk folder.</p>
        </div>
        {/* sign-up answers the same way for known emails (no account probing), so say what happens then */}
        <p className="mt-4 text-center text-sm text-muted">
          Already have an account with this email? We've emailed you a reminder instead.{' '}
          <Link to={loginHref} className="font-medium text-primary hover:underline">
            Log in
          </Link>
        </p>
      </SignupShell>
    )
  }

  if (!settings['access.registration_enabled']) {
    // console > Settings: registration is off (the API refuses sign-ups too)
    return (
      <SignupShell org={org} viaInvite={viaInvite} title="Sign-ups are closed" subtitle="New accounts can't be created right now. If you already have one, you can still log in.">
        <Button asChild size="lg" className="w-full">
          <Link to={loginHref}>Log in</Link>
        </Button>
      </SignupShell>
    )
  }

  return (
    <SignupShell
      org={org}
      viaInvite={viaInvite}
      title={org && !viaInvite ? 'Set up your organisation' : 'Create your account'}
      subtitle={
        <>
          {viaInvite ? 'Create your account to join the company that invited you.' : org ? 'Start with your own login. Then add your company and bring your team along.' : 'Make space for your next big idea. Your learning journey starts here.'}
        </>
      }
    >
      {/* an invitation already decided the account kind (M25): no switch */}
      {viaInvite ? null : <AudienceSwitch path="/signup" />}
      <SocialButtons next={next} />
      <form onSubmit={submit} className="signup-form">
        {err && !Object.keys(err.fields).length ? (
          <p role="alert" className="rounded-md bg-danger-soft px-3 py-2.5 text-sm text-danger">
            {err.message}
          </p>
        ) : null}
        <Field label="Email" error={err?.fields.email}>
          {(p) => <Input {...p} icon={<Mail aria-hidden />} type="email" name="email" placeholder="you@example.com" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <div className="grid gap-2">
          <Field label="Password" hint={`At least ${minLength} characters, not a common password.`} error={err?.fields.password}>
            {(p) => <PasswordInput {...p} name="password" placeholder="Create a strong password" autoComplete="new-password" required minLength={minLength} value={password} onChange={(e) => (setPassword(e.target.value), setMismatch(false))} />}
          </Field>
          <PasswordStrength password={password} minLength={minLength} />
        </div>
        <Field label="Confirm password" error={mismatch ? "The passwords don't match." : undefined}>
          {(p) => <PasswordInput {...p} name="confirm-password" placeholder="Enter your password again" autoComplete="new-password" required value={confirm} onChange={(e) => (setConfirm(e.target.value), setMismatch(false))} />}
        </Field>
        <Button type="submit" size="lg" loading={signup.isPending} className="signup-submit w-full">
          Create account <ArrowRight aria-hidden />
        </Button>
        <p className="signup-terms">
          By creating an account you agree to the{' '}
          <Link to="/terms" className="font-medium text-primary hover:underline">terms of use</Link> and{' '}
          <Link to="/privacy" className="font-medium text-primary hover:underline">privacy policy</Link>.
        </p>
      </form>
      <p className="signup-existing">Already have an account? <Link to={loginHref}>Log in <span aria-hidden>↗</span></Link></p>
    </SignupShell>
  )
}
