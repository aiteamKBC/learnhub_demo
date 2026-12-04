import { ArrowLeft, ArrowUpRight, Award, BookOpen, Building2, Compass, ShieldCheck, Sparkles, Users } from 'lucide-react'
import type { ReactNode } from 'react'

import { Logo } from '@/components/ui/logo'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { Link } from '@/lib/router'

import './signup.css'

function SignupStory({ team, active }: { team: boolean; active: boolean }) {
  const benefits = team ? [
    { Icon: Building2, title: 'A home for your team', copy: 'Bring your people and their learning together.' },
    { Icon: Users, title: 'Learning with direction', copy: 'Assign the right courses to the right people.' },
    { Icon: Award, title: 'Progress you can see', copy: 'Keep track of skills, certificates and compliance.' },
  ] : [
    { Icon: Compass, title: 'Find your next interest', copy: 'Discover courses that take you somewhere new.' },
    { Icon: BookOpen, title: 'Make room to grow', copy: 'Build your skills, one lesson at a time.' },
    { Icon: Award, title: 'Turn learning into achievement', copy: 'Earn certificates that show how far you’ve come.' },
  ]

  return (
    <div className="signup-story-panel" data-active={active} data-team={team} aria-hidden={!active} inert={!active}>
      <div className="signup-story-top">
        <span className="signup-story-eyebrow"><Sparkles aria-hidden /> {team ? 'GROW BETTER, TOGETHER' : 'YOUR NEXT CHAPTER'}</span>
        <h2 id={team ? 'signup-story-team-title' : 'signup-story-learner-title'}>{team ? <>Big potential.<br /><em>One team.</em></> : <>A small step.<br /><em>A world ahead.</em></>}</h2>
        <p>{team ? 'Give your people the space to learn. Give your organisation room to grow.' : 'A new skill. A fresh perspective. Wherever you want to go, start here.'}</p>
      </div>
      <ol className="signup-benefits">
        {benefits.map(({ Icon, title, copy }, index) => (
          <li key={title}>
            <span className="signup-benefit-icon"><Icon aria-hidden /></span>
            <div><h3>{title}</h3><p>{copy}</p></div>
            <span className="signup-benefit-number" aria-hidden>0{index + 1}</span>
          </li>
        ))}
      </ol>
      <div className="signup-story-bottom"><span>{team ? 'Their growth. Your shared success.' : 'Your pace. Your path. Your potential.'}</span><ArrowUpRight aria-hidden /></div>
    </div>
  )
}

export function SignupShell({ title, subtitle, org, viaInvite, children }: {
  title: string
  subtitle?: ReactNode
  org?: boolean
  viaInvite?: boolean
  children: ReactNode
}) {
  const team = !!org && !viaInvite

  return (
    <div className="signup-page" data-audience={team ? 'org' : 'learner'}>
      <header className="signup-header">
        <Link to="/" className="signup-brand"><Logo /></Link>
        <div className="signup-header-actions">
          <Link to="/" className="signup-back"><ArrowLeft aria-hidden /> Back to home</Link>
          <ThemeToggle />
        </div>
      </header>
      <main id="main" className="signup-layout">
        <aside className="signup-story" aria-labelledby={team ? 'signup-story-team-title' : 'signup-story-learner-title'}>
          <div className="signup-story-orbits" aria-hidden><span /><span /><span /></div>
          <SignupStory team={false} active={!team} />
          <SignupStory team active={team} />
        </aside>
        <section className="signup-content" aria-labelledby="signup-title">
          <div className="signup-form-wrap">
            <div key={`${team}-${viaInvite}-${title}`} className="signup-heading">
              <span className="signup-eyebrow">{viaInvite ? 'YOU’RE INVITED' : team ? 'LET’S BUILD YOUR WORKSPACE' : 'START SOMETHING NEW'}</span>
              <h1 id="signup-title">{title}</h1>
              {subtitle ? <p>{subtitle}</p> : null}
            </div>
            {children}
            <p className="signup-security"><ShieldCheck aria-hidden /> Secure by design. Your details stay protected.</p>
          </div>
        </section>
      </main>
    </div>
  )
}
