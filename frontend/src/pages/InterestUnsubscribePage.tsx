import { BellOff, Check, LinkIcon } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { Backdrop } from '@/components/art/backdrops'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useInterestLink, useUnsubscribeInterest } from '@/features/catalog/api'
import { usePlatformName } from '@/features/platform/api'
import { Link } from '@/lib/router'

/** Public (M37): the unsubscribe link in an intake email. Opening the page changes nothing (mail
 * scanners open links); the button removes the address from that programme's interest list. */
export function InterestUnsubscribePage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const platform = usePlatformName()
  return (
    <div className="relative isolate min-h-[70dvh]">
      <Backdrop variant="signal" height={520} />
      <div className="relative mx-auto max-w-xl px-4 py-12 sm:py-20">
        <p className="text-center text-sm font-semibold text-primary">{platform ? `${platform} emails` : 'Emails'}</p>
        {token ? <Unsubscribe token={token} /> : <Panel icon={<LinkIcon />} tone="muted" title="This link is incomplete" body="Open the unsubscribe link from the email again, or copy the whole address into your browser." />}
      </div>
    </div>
  )
}

function Panel({ icon, tone, title, body, children }: { icon: React.ReactNode; tone: 'primary' | 'success' | 'muted'; title: string; body: React.ReactNode; children?: React.ReactNode }) {
  const toneClass = { primary: 'bg-primary-soft text-primary-soft-text', success: 'bg-success-soft text-success', muted: 'bg-surface-2 text-muted' }[tone]
  return (
    <div className="mt-6 animate-reveal rounded-lg border border-border bg-surface p-6 text-center shadow-sm sm:p-8" aria-live="polite">
      <span className={`mx-auto flex size-14 items-center justify-center rounded-full [&_svg]:size-7 ${toneClass}`} aria-hidden>
        {icon}
      </span>
      <h1 className="mt-4 text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-muted">{body}</p>
      {children ? <div className="mt-6 flex flex-wrap justify-center gap-2">{children}</div> : null}
    </div>
  )
}

function Unsubscribe({ token }: { token: string }) {
  const q = useInterestLink(token)
  const leave = useUnsubscribeInterest(token)
  const browse = (
    <Button variant="secondary" asChild>
      <Link to="/courses">Browse courses</Link>
    </Button>
  )
  if (leave.isSuccess)
    return (
      <Panel icon={<Check />} tone="success" title="You're unsubscribed" body={`We've removed your email from the list for ${leave.data.program_title ?? 'this programme'}. We won't email you about its new intakes.`}>
        {browse}
      </Panel>
    )
  if (q.isLoading) return <Skeleton className="mt-6 h-72 rounded-lg" />
  if (q.error) return <div className="mt-6 animate-reveal rounded-lg border border-border bg-surface shadow-sm"><ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} /></div>
  if (!q.data?.found)
    return (
      <Panel icon={<BellOff />} tone="muted" title="You're not on this list" body="This link has already been used, or the list no longer holds your email. You won't get intake emails from it.">
        {browse}
      </Panel>
    )
  return (
    <Panel icon={<BellOff />} tone="primary" title="Stop intake emails?" body={`You asked us to email you when a new live intake of ${q.data.program_title ?? 'this programme'} is announced. Unsubscribe and we'll remove your email from the list.`}>
      {browse}
      <Button loading={leave.isPending} onClick={() => leave.mutate(undefined, { onError: (e) => toast.error((e as Error).message) })}>
        <BellOff /> Unsubscribe me
      </Button>
    </Panel>
  )
}
