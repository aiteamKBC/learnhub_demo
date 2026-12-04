import { CheckCircle2, Loader2, MailCheck, XCircle } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { useMe, useVerifyEmail } from '@/features/identity/auth'
import { useVisibility } from '@/features/identity/visibility'
import { pendingInvite } from '@/lib/next'

import { LoginShell } from './LoginShell'
import { Link } from '@/lib/router'

/** The confirmation link opens here; the user submits the key to allauth. */
export function VerifyEmailPage() {
  const { key = '' } = useParams()
  const verify = useVerifyEmail()
  const { data: me } = useMe()
  const [invite] = useState(pendingInvite)
  const inviteNext = invite ? `?next=${encodeURIComponent(invite)}` : ''
  // M25: an organisation account carries on into its company, not the learner pages
  const { company, manages } = useVisibility()
  const home = company ? (manages.length ? '/business' : '/business/start') : '/learn'
  const homeLabel = company ? (manages.length ? 'Open your workspace' : 'Set up your company') : 'Start learning'
  const title = verify.isPending ? 'Confirming your email' : verify.isSuccess ? 'Email confirmed' : verify.isError && me ? 'You’re already logged in' : verify.isError ? 'Check your email link' : 'Confirm your email'
  const subtitle = verify.isPending ? 'Please wait while we confirm your email address.' : verify.isSuccess ? 'Your account is ready for its next chapter.' : verify.isError && me ? 'Continue to your account below.' : verify.isError ? 'We can help you get back on track.' : 'One final step to finish setting up your account.'

  return (
    <LoginShell verification title={title} subtitle={subtitle}>
      <div className="login-verification" aria-busy={verify.isPending}>
        {verify.isPending ? (
          <div role="status">
            <span className="login-verification-icon"><Loader2 className="animate-spin" aria-hidden /></span>
            <p className="mt-4 text-sm text-muted">Confirming your email address…</p>
          </div>
        ) : verify.isSuccess ? (
          <>
            <span className="login-verification-icon" data-state="success"><CheckCircle2 aria-hidden /></span>
            <p className="mt-3 font-medium">Your email is confirmed.</p>
            <Button size="lg" className="login-submit mt-6 w-full" asChild>
              {invite ? (
                <Link to={verify.data ? invite : `/login?next=${encodeURIComponent(invite)}`}>Continue to your invitation</Link>
              ) : (
                <Link to={verify.data ? home : '/login'}>{verify.data ? homeLabel : 'Log in'}</Link>
              )}
            </Button>
          </>
        ) : (
          <>
            {verify.isError && me ? (
              <>
                <span className="login-verification-icon" data-state="success"><CheckCircle2 aria-hidden /></span>
                <p className="mt-3 font-medium">You’re already logged in.</p>
                {invite ? <p className="mt-2 text-sm text-muted">Continue to your invitation and we’ll finish joining you.</p> : null}
                <Button size="lg" className="login-submit mt-6 w-full" asChild>
                  <Link to={invite ?? home}>{invite ? 'Continue to your invitation' : company ? homeLabel : 'Go to My learning'}</Link>
                </Button>
              </>
            ) : verify.isError ? (
              <>
                <span className="login-verification-icon" data-state="error"><XCircle aria-hidden /></span>
                <p className="mt-3 font-medium">This link has expired or was already used.</p>
                <p className="mt-2 text-sm text-muted">If you've confirmed your email already, just log in. If not, log in with the password you chose and we'll send you a fresh link.</p>
                <div className="mt-5 grid gap-2">
                  <Button size="lg" className="login-submit w-full" asChild>
                    <Link to={`/login${inviteNext}`}>Log in to continue</Link>
                  </Button>
                </div>
              </>
            ) : (
              <>
                <span className="login-verification-icon"><MailCheck aria-hidden /></span>
                <p className="mt-4 text-sm text-muted">One click confirms this email address and finishes setting up your account.</p>
                <Button size="lg" className="login-submit mt-6 w-full" onClick={() => verify.mutate(key)}>
                  Confirm email address
                </Button>
              </>
            )}
          </>
        )}
      </div>
    </LoginShell>
  )
}
