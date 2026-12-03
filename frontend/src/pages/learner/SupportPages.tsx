import { BookOpen, ChevronRight, LifeBuoy, Lock, MessageSquarePlus, Paperclip, Send } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { toast } from 'sonner'

import { BackLink } from '@/components/layout/BackLink'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect, Textarea } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { openTicketAttachment, useCloseTicket, useOpenTicket, useReplyTicket, useTicket, useTickets } from '@/features/engagement/api'
import { useDebounced } from '@/features/org/ui'
import { usePlatformName } from '@/features/platform/api'
import { useHelpSuggestions } from '@/features/support/api'
import { cn } from '@/lib/cn'
import { relativeDate } from '@/lib/format'
import { Link, useNavigate } from '@/lib/router'
import { useUnsavedChanges } from '@/lib/unsaved'

const CATEGORIES = [
  ['course', 'Course content'],
  ['payment', 'Payments and refunds'],
  ['account', 'Account and sign-in'],
  ['technical', 'Technical problem'],
  ['business', 'Business account'],
  ['instructor', 'Teaching and payouts'],
] as const

const STATUS: Record<string, { label: string; tone: 'primary' | 'warning' | 'success' | 'neutral' }> = {
  open: { label: 'Open', tone: 'primary' },
  waiting: { label: 'Waiting for you', tone: 'warning' },
  resolved: { label: 'Resolved', tone: 'success' },
  closed: { label: 'Closed', tone: 'neutral' },
}

/** Help pages live at /support, and inside the company area at /business/support. */
function useSupportBase() {
  return useLocation().pathname.startsWith('/business') ? '/business/support' : '/support'
}

/** M35: help articles that match the subject, before someone sends a request. */
function HelpSuggestions({ subject }: { subject: string }) {
  const q = useDebounced(subject).trim()
  const list = useHelpSuggestions(q, q.length >= 3)
  const rows = q.length >= 3 ? (list.data?.items ?? []) : []
  if (!rows.length) return null
  return (
    <div className="animate-reveal rounded-lg border border-border bg-surface-2/60 p-3" aria-live="polite">
      <p className="flex items-center gap-1.5 text-[13px] font-medium">
        <BookOpen className="size-4 shrink-0 text-primary" aria-hidden /> These may answer it straight away
      </p>
      <ul className="mt-1.5 grid gap-1">
        {rows.map((a) => (
          <li key={a.slug}>
            <Link to={`/help/${a.slug}`} target="_blank" className="text-sm text-primary hover:underline">
              {a.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function NewTicket({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const base = useSupportBase()
  const create = useOpenTicket()
  const navigate = useNavigate()
  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState('course')
  const [body, setBody] = useState('')
  const send = (e: FormEvent) => {
    e.preventDefault()
    create.mutate(
      { subject: subject.trim(), category, body: body.trim() },
      {
        onSuccess: (t) => {
          toast.success(`Request ${t.reference} sent. We'll reply on its page and let you know.`)
          onOpenChange(false)
          setSubject('')
          setBody('')
          navigate(`${base}/${t.id}`)
        },
        onError: (er) => toast.error(er.message),
      },
    )
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Contact support" description="Tell us what happened, which course or page it was on, and what you expected to see.">
        <form onSubmit={send} className="grid gap-4">
          <Field label="Topic">
            {(f) => (
              <NativeSelect {...f} value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Subject" hint="A few words, like “Refund for my last order”.">{(f) => <Input {...f} value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} required />}</Field>
          <HelpSuggestions subject={subject} />
          <Field label="Message">{(f) => <Textarea {...f} className="min-h-36" value={body} onChange={(e) => setBody(e.target.value)} maxLength={10000} required />}</Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending} disabled={!subject.trim() || !body.trim()}>
              <Send /> Send request
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function TicketList({ title, tickets, base }: { title: string; tickets: NonNullable<ReturnType<typeof useTickets>['data']>; base: string }) {
  if (!tickets.length) return null
  return (
    <section aria-label={title} className="grid gap-3">
      <h2 className="text-base font-semibold">
        {title} <span className="font-normal text-muted tabular">({tickets.length})</span>
      </h2>
      <ul className="stagger grid gap-3">
        {tickets.map((t) => {
          const s = STATUS[t.status] ?? STATUS.open!
          return (
            <li key={t.id}>
              <Link to={`${base}/${t.id}`} className="group flex items-center gap-3 rounded-lg border border-border bg-surface p-4 shadow-sm transition-[translate,box-shadow] duration-150 hover:-translate-y-px hover:shadow motion-reduce:transition-none motion-reduce:hover:translate-y-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium transition-colors duration-150 group-hover:text-primary">{t.subject}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    <span className="font-mono">{t.reference}</span> · {CATEGORIES.find(([v]) => v === t.category)?.[1] ?? t.category} · updated {relativeDate(t.last_message_at)}
                  </p>
                </div>
                <Badge tone={s.tone}>{s.label}</Badge>
                <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function SupportPage() {
  const base = useSupportBase()
  const q = useTickets()
  const platform = usePlatformName()
  const [open, setOpen] = useState(false)
  // requests still being worked on come first; finished ones drop below
  const active = (q.data ?? []).filter((t) => t.status === 'open' || t.status === 'waiting')
  const done = (q.data ?? []).filter((t) => t.status !== 'open' && t.status !== 'waiting')
  return (
    <>
      <PageHeader
        title="Help and support"
        description={`Ask the ${platform} team about payments, your account or a problem. For a question about a course's content, use the Q&A in that course.`}
        actions={
          <>
            <Button variant="secondary" asChild>
              <Link to="/help">
                <BookOpen /> Help centre
              </Link>
            </Button>
            <Button onClick={() => setOpen(true)}>
              <MessageSquarePlus /> Contact support
            </Button>
          </>
        }
      />
      {q.error ? (
        <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
      ) : q.isLoading ? (
        <div className="grid gap-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      ) : !q.data?.length ? (
        <Card>
          <EmptyState icon={<LifeBuoy />} title="No requests yet" body="Most answers are in the help centre. If yours isn't, send us a request and we'll reply here." action={<Button onClick={() => setOpen(true)}>Contact support</Button>} />
        </Card>
      ) : (
        <div className="grid gap-8">
          <TicketList title="Open requests" tickets={active} base={base} />
          <TicketList title="Earlier requests" tickets={done} base={base} />
        </div>
      )}
      <NewTicket open={open} onOpenChange={setOpen} />
    </>
  )
}

export function TicketPage() {
  const { id } = useParams()
  const q = useTicket(id)
  const reply = useReplyTicket(id)
  const close = useCloseTicket(id)
  const platform = usePlatformName()
  const [body, setBody] = useState('')
  useUnsavedChanges(body.trim() !== '' && !reply.isPending)
  const base = useSupportBase()
  // in the company area the layout's breadcrumb already leads back
  const back = base === '/support' ? <BackLink fallback={{ to: base, label: 'all requests' }} /> : null
  if (q.error)
    return (
      <>
        {back}
        <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />
      </>
    )
  if (q.isLoading || !q.data) return <Skeleton className="h-96 rounded-lg" />
  const t = q.data
  const s = STATUS[t.status] ?? STATUS.open!
  const closed = t.status === 'closed'
  return (
    <>
      <PageHeader
        back={back}
        title={t.subject}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="font-mono">{t.reference}</span> <Badge tone={s.tone}>{s.label}</Badge>
          </span>
        }
        actions={
          closed ? null : (
            <Button variant="secondary" size="sm" loading={close.isPending} onClick={() => close.mutate(undefined, { onSuccess: () => toast.success('Request closed') })}>
              <Lock /> Close request
            </Button>
          )
        }
      />
      <ol className="stagger grid max-w-3xl gap-3">
        {t.messages.map((m) => (
          <li key={m.id} className={cn('flex gap-3', m.is_staff ? '' : 'flex-row-reverse')}>
            <Avatar name={m.author.name} src={m.author.avatar_url} size="sm" />
            <div className={cn('max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm', m.is_staff ? 'rounded-tl-sm border border-border bg-surface' : 'rounded-tr-sm bg-primary text-on-primary')}>
              <p className={cn('text-xs font-medium', m.is_staff ? 'text-primary' : 'text-on-primary/80')}>
                {m.is_staff ? `${m.author.name} · ${platform} support` : 'You'} · {relativeDate(m.created_at)}
              </p>
              {m.body_html ? (
                // cleaned on the server (nh3) before it is stored or sent
                <div className="prose-sm mt-1 [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5" dangerouslySetInnerHTML={{ __html: m.body_html }} />
              ) : (
                <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
              )}
              {m.attachment ? (
                <button type="button" className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-md border border-current/20 px-2 py-1 text-xs font-medium break-all hover:underline" onClick={() => void openTicketAttachment(t.id, m.id).catch((e: Error) => toast.error(e.message))}>
                  <Paperclip className="size-3.5 shrink-0" /> {m.attachment.name}
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
      {closed ? (
        <p className="mt-6 text-sm text-muted">
          This request is closed. Need more help?{' '}
          <Link to={base} className="font-medium text-primary hover:underline">
            Send a new request
          </Link>
          .
        </p>
      ) : (
        <form
          className="mt-6 max-w-3xl rounded-lg border border-border bg-surface p-3 shadow-sm transition-shadow duration-150 focus-within:ring-2 focus-within:ring-primary/40"
          onSubmit={(e) => {
            e.preventDefault()
            reply.mutate(body.trim(), { onSuccess: () => setBody(''), onError: (er) => toast.error(er.message) })
          }}
        >
          <label htmlFor="reply" className="sr-only">
            Reply
          </label>
          <Textarea id="reply" value={body} onChange={(e) => setBody(e.target.value)} maxLength={10000} placeholder="Write a reply" className="min-h-24 border-0 shadow-none focus-visible:ring-0" />
          <div className="flex justify-end pt-2">
            <Button size="sm" type="submit" loading={reply.isPending} disabled={!body.trim()}>
              <Send /> Send reply
            </Button>
          </div>
        </form>
      )}
    </>
  )
}
