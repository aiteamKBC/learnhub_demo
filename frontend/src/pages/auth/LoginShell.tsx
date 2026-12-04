import { ArrowLeft, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'

import { Backdrop } from '@/components/art/backdrops'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { usePublicSettings } from '@/features/platform/api'
import { Link } from '@/lib/router'

import './login.css'

export function LoginShell({ title, subtitle, footer, verification, children }: {
  title: string
  subtitle: ReactNode
  footer?: ReactNode
  verification?: boolean
  children: ReactNode
}) {
  const { settings } = usePublicSettings()
  return (
    <div className="login-page">
      <Backdrop variant="aurora" height="100%" className="login-art" />
      <header className="login-header">
        <Link to="/" className="login-back"><ArrowLeft aria-hidden /> Back to home</Link>
        <ThemeToggle />
      </header>
      <main id="main" className="login-main">
        <div className="login-intro">
          <span className="login-eyebrow"><span /> A world of possibility</span>
          <h1>{verification ? 'One more' : 'Welcome'} <span>{verification ? 'step.' : 'back.'}</span></h1>
          <p>{verification ? 'A little extra security for your account.' : 'Your next chapter starts here.'}</p>
        </div>
        <section className="login-card" aria-labelledby="login-card-title">
          <div key={title} className="login-card-heading">
            <h2 id="login-card-title">{title}</h2>
            <p>{subtitle}</p>
          </div>
          {children}
          {footer ? <div key={`footer-${title}`} className="login-card-footer">{footer}</div> : null}
        </section>
        <p className="login-security"><ShieldCheck aria-hidden /> Protected by secure sign-in. Your progress, kept safe.</p>
      </main>
      <footer className="login-bottom"><span>{settings['general.platform_name']}</span><span>{settings['general.tagline']}</span></footer>
    </div>
  )
}
