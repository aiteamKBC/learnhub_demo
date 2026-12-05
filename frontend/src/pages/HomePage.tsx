import { ArrowRight, Award, Briefcase, CheckCircle2, Code2, HeartPulse, Infinity as InfinityIcon, Layers, Megaphone, Palette, PlayCircle, Server, ShieldCheck, Sparkles, Users, type LucideIcon } from 'lucide-react'

import { Backdrop } from '@/components/art/backdrops'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useCategories, useCourses, usePlans } from '@/features/catalog/api'
import { useVisibility } from '@/features/identity/visibility'
import { CourseGrid } from '@/features/catalog/CourseCard'
import { useMe } from '@/features/identity/auth'
import { cn } from '@/lib/cn'
import { money } from '@/lib/format'
import { useReveal } from '@/lib/gsap'
import { Link } from '@/lib/router'

const categoryIcons: Record<string, LucideIcon> = { code: Code2, briefcase: Briefcase, palette: Palette, server: Server, 'shield-check': ShieldCheck, 'heart-pulse': HeartPulse, megaphone: Megaphone }

function Hero({ shop }: { shop: boolean }) {
  return (
    <section className="home-hero relative overflow-hidden border-b border-border bg-surface" aria-labelledby="home-hero-title">
      <video className="hero-background-video" autoPlay loop muted playsInline preload="metadata" poster="/images/hero-learning.jpg" aria-hidden="true" tabIndex={-1}>
        <source src="/videos/hero-background.mp4" type="video/mp4" media="(prefers-reduced-motion: no-preference)" />
      </video>
      <div className="relative page-width px-4 py-14 sm:px-6 lg:py-20">
        <div className="home-hero__copy stagger">
          <span className="home-hero__eyebrow"><Sparkles aria-hidden="true" /> Learn. Innovate. Advance.</span>
          <h1 id="home-hero-title" className="mt-5 max-w-xl text-4xl leading-[1.08] font-bold tracking-tight text-balance text-text sm:text-5xl lg:text-[56px]">Learn new <span className="text-[#92c9bf]">skills</span>, grow your career</h1>
          <p className="mt-5 max-w-xl text-lg text-muted">Courses from people who do the work. Buy one course, or subscribe and learn as much as you like, with a certificate for each one you finish.</p>
          <div className="mt-8 flex max-w-xl flex-col gap-2 sm:flex-row">
            <Button size="lg" asChild>
              <Link to="/courses">
                <PlayCircle /> Browse all courses
              </Link>
            </Button>
            {shop ? (
              <Button size="lg" variant="secondary" asChild>
                <Link to="/plans">
                  <Layers /> See subscription plans
                </Link>
              </Button>
            ) : null}
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-8 gap-y-3 text-sm text-muted">
            {[
              [Users, 'Learn at your own pace'],
              [Award, 'Earn certificates'],
              [ShieldCheck, 'Compliance training for teams'],
            ].map(([Icon, text]) => {
              const I = Icon as LucideIcon
              return (
                <li key={text as string} className="flex items-center gap-2">
                  <I className="size-4 text-primary" /> {text as string}
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}

function Section({ title, description, action, children }: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode }) {
  const reveal = useReveal<HTMLDivElement>()
  return (
    <section className="page-width px-4 py-12 sm:px-6">
      <div ref={reveal} className="mb-6 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
          {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function Categories() {
  const { data, isLoading } = useCategories()
  const reveal = useReveal<HTMLDivElement>({ ready: !isLoading && !!data, contentKey: data })
  return (
    <div ref={reveal} data-gsap className={cn('home-category-grid grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7', data && 'stagger')}>
      {isLoading || !data
        ? Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-[72px] rounded-lg" />)
        : data.map((c) => {
            const Icon = categoryIcons[c.icon] ?? Sparkles
            return (
              <Link key={c.id} to={`/courses?category=${c.slug}`} className="group flex flex-col items-center gap-2 rounded-lg border border-border bg-surface px-3 py-5 text-center shadow-sm transition-[translate,border-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow motion-reduce:transition-none motion-reduce:hover:translate-y-0">
                <span className="flex size-11 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-text transition-colors duration-150 group-hover:bg-primary group-hover:text-on-primary">
                  <Icon className="size-5" />
                </span>
                <span className="text-[13px] leading-tight font-medium">{c.name}</span>
              </Link>
            )
          })}
    </div>
  )
}

function Plans() {
  const { data } = usePlans()
  const reveal = useReveal<HTMLDivElement>()
  const personal = data?.find((p) => p.audience === 'personal')
  const team = data?.find((p) => p.audience === 'team')
  return (
    <div ref={reveal} data-gsap className="stagger grid gap-4 lg:grid-cols-[1.2fr_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col justify-center">
        <h2 className="text-2xl font-semibold tracking-tight">Choose a subscription plan</h2>
        <p className="mt-2 text-muted">Learn from the whole personal library for one monthly price, or give your team the training it needs to stay compliant.</p>
        <ul className="mt-4 grid gap-2 text-sm">
          {['New courses added regularly', 'A certificate for every course you finish', 'Cancel at any time'].map((t) => (
            <li key={t} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> {t}
            </li>
          ))}
        </ul>
      </div>
      {[
        { plan: personal, title: 'Personal Plan', unit: '/ month', note: personal?.trial_days ? `${personal.trial_days}-day free trial` : '', cta: 'Start free trial', Icon: InfinityIcon },
        { plan: team, title: 'Team Plan', unit: '/ seat / year', note: team ? 'From 5 seats · compliance dashboard' : '', cta: 'Set up a team plan', Icon: Briefcase, featured: true },
      ].map(({ plan, title, unit, note, cta, Icon, featured }) => (
        <Card key={title} className={featured ? 'relative border-primary/50 p-6 ring-1 ring-primary/30' : 'p-6'}>
          {featured ? <Badge tone="primary" className="absolute top-4 right-4">Best for teams</Badge> : null}
          <span className="flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-text">
            <Icon className="size-5" />
          </span>
          <p className="mt-4 font-semibold">{title}</p>
          <p className="home-plan-price mt-1 text-3xl font-bold tracking-tight tabular">
            <span>{plan ? money(plan.amount_minor, plan.currency, plan.exponent) : <Skeleton className="inline-block h-9 w-24 align-middle" />}</span>
            <span className="ml-1 text-sm font-normal text-muted">{unit}</span>
          </p>
          <p className="mt-1 text-sm text-muted">{note}</p>
          <Button className="mt-5 w-full" variant={featured ? 'primary' : 'secondary'} asChild>
            <Link to="/plans">{cta}</Link>
          </Button>
        </Card>
      ))}
    </div>
  )
}

export function HomePage() {
  const { data: me } = useMe()
  // M25: a company account sees no subscription offers
  const { shop } = useVisibility()
  const popular = useCourses({ sort: 'popular', limit: 8 })
  const fresh = useCourses({ sort: 'newest', limit: 4 })
  const signupReveal = useReveal<HTMLElement>({ ready: !me, contentKey: !!me })

  return (
    <>
      <Hero shop={shop} />
      <Section
        title="Explore course categories"
        description="Browse by topic and find what suits your goals."
        action={
          <Button variant="link" asChild>
            <Link to="/courses">
              All courses <ArrowRight />
            </Link>
          </Button>
        }
      >
        <Categories />
      </Section>
      <Section
        title="Popular courses"
        description="What learners are taking right now."
        action={
          <Button variant="link" asChild>
            <Link to="/courses?sort=popular">
              See all popular <ArrowRight />
            </Link>
          </Button>
        }
      >
        <CourseGrid courses={popular.data?.items} loading={popular.isLoading} variant="overlay" />
      </Section>
      {shop ? (
        <section className="border-y border-border bg-surface">
          <div className="page-width px-4 py-14 sm:px-6">
            <Plans />
          </div>
        </section>
      ) : null}
      <Section
        title="Just added"
        description="The newest courses in the library."
        action={
          <Button variant="link" asChild>
            <Link to="/courses?sort=newest" className="link-underline-sweep">
              <span>See all new</span> <ArrowRight />
            </Link>
          </Button>
        }
      >
        <CourseGrid courses={fresh.data?.items} loading={fresh.isLoading} count={4} />
      </Section>
      {!me ? (
        <section ref={signupReveal} className="page-width px-4 pb-16 sm:px-6">
          <div className="relative isolate overflow-hidden rounded-2xl bg-primary px-6 py-10 text-on-primary sm:px-10">
            <Backdrop variant="aurora" onDark height="100%" fade={false} />
            <div className="relative flex flex-wrap items-center justify-between gap-6">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight">Ready to start learning?</h2>
                <p className="mt-1 text-white/80">Create a free account to enrol, track your progress and earn certificates.</p>
              </div>
              <Button size="lg" variant="secondary" className="border-0 bg-white text-primary hover:bg-white/90" asChild>
                <Link to="/signup">
                  Create a free account <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      ) : null}
    </>
  )
}
