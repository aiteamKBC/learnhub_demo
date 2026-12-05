import { CheckCircle2, CircleSlash, Lock, Plus, Trash2, XCircle } from 'lucide-react'
import { type FormEvent, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'

import { BackLink } from '@/components/layout/BackLink'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Field, Input, Textarea } from '@/components/ui/input'
import { ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { day } from '@/features/console/money-ui'
import { type QualityCheck, useCheck, useCheckActions } from '@/features/quality/api'
import { cn } from '@/lib/cn'

import { CHECK_STATUS, OUTCOME } from './ChecksPage'

type Result = '' | 'met' | 'not_met' | 'na'
type Answer = { result: Result; note: string }
const errText = (e: unknown) => (e as Error).message || 'That did not work. Try again.'
const CHOICES: { value: Result; label: string; Icon: typeof CheckCircle2; on: string }[] = [
  { value: 'met', label: 'Met', Icon: CheckCircle2, on: 'border-success bg-success-soft text-success' },
  { value: 'not_met', label: 'Not met', Icon: XCircle, on: 'border-danger bg-danger-soft text-danger' },
  { value: 'na', label: 'Not applicable', Icon: CircleSlash, on: 'border-border-strong bg-surface-2 text-fg' },
]

/** /curriculum/quality/checks/:id (M34): judge each item, write what needs doing, complete, and a
 * builder signs it off. A signed-off check is read only; its actions can still be closed. */
export function CheckPage() {
  const { checkId = '' } = useParams()
  const q = useCheck(checkId)
  const c = q.data
  return (
    <div className="grid gap-6">
      <PageHeader
        title={c?.title ?? 'Quality check'}
        description={c ? `${c.programme}${c.target ? ` › ${c.target}` : ''} · started ${day(c.created_at)} by ${c.run_by || 'someone'}` : undefined}
        back={<BackLink fallback={{ to: '/curriculum/quality/checks', label: 'Quality checks' }} />}
      />
      {q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : !c ? (
        <div className="grid gap-4" aria-busy="true" aria-label="Loading the check">
          <Skeleton className="h-64" />
          <Skeleton className="h-40" />
        </div>
      ) : (
        <CheckBody key={`${c.id}:${JSON.stringify(c.results)}:${c.summary}`} c={c} />
      )}
    </div>
  )
}

function CheckBody({ c }: { c: QualityCheck }) {
  const a = useCheckActions(c.id)
  const locked = c.status === 'signed_off'
  // the page remounts this when the server's answers change (CheckPage's key), so unsaved edits
  // survive an action being added (which refetches the same answers)
  const start = useMemo(() => Object.fromEntries(c.results.map((r) => [r.key, { result: r.result as Result, note: r.note }])), [c.results])
  const [answers, setAnswers] = useState<Record<string, Answer>>(start)
  const [summary, setSummary] = useState(c.summary)
  const dirty = summary !== c.summary || c.results.some((r) => answers[r.key]?.result !== r.result || answers[r.key]?.note !== r.note)
  const judged = c.results.filter((r) => answers[r.key]?.result).length
  const notMet = c.results.some((r) => answers[r.key]?.result === 'not_met')
  const set = (key: string, patch: Partial<Answer>) => setAnswers((x) => ({ ...x, [key]: { ...x[key]!, ...patch } }))
  const body = () => ({ results: c.results.map((r) => ({ key: r.key, result: answers[r.key]!.result, note: answers[r.key]!.note })), summary })
  // promises, not per-call callbacks: a saved answer remounts this body (CheckPage's key), and
  // React Query drops a call's callbacks once its component unmounts
  const say = (p: Promise<unknown>, ok: string) => void p.then(() => toast.success(ok), (e) => toast.error(errText(e)))
  const save = () => say(a.saveResults.mutateAsync(body()), 'Saved')
  // one mutation saves unsaved answers and completes (one remount, one message)
  const complete = () => say(a.complete.mutateAsync(dirty ? body() : undefined), 'Check completed')
  const s = CHECK_STATUS[c.status]
  const o = OUTCOME[c.outcome]

  return (
    <div className="grid animate-reveal gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="grid gap-6">
        <Card>
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                Items {s ? <Badge tone={s.tone}>{s.label}</Badge> : null} {o ? <Badge tone={o.tone}>{o.label}</Badge> : null}
              </span>
            }
            description={`${judged} of ${c.total} judged`}
          />
          <ol className="stagger grid gap-3 px-5 pb-5">
            {c.results.map((r, i) => {
              const ans = answers[r.key] ?? { result: '' as Result, note: '' }
              return (
                <li key={r.key} className="grid gap-2 rounded-lg border border-border p-3">
                  <div>
                    <p className="text-sm font-medium break-words">
                      {i + 1}. {r.text}
                    </p>
                    {r.help ? <p className="text-xs text-muted">{r.help}</p> : null}
                  </div>
                  <div role="radiogroup" aria-label={`Result for item ${i + 1}`} className="flex flex-wrap gap-1.5">
                    {CHOICES.map((ch) => {
                      const on = ans.result === ch.value
                      return (
                        <button
                          key={ch.value}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          disabled={locked}
                          onClick={() => set(r.key, { result: on ? '' : ch.value })}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-70',
                            on ? ch.on : 'border-border hover:bg-surface-2',
                          )}
                        >
                          <ch.Icon className="size-4" aria-hidden /> {ch.label}
                        </button>
                      )
                    })}
                  </div>
                  {locked ? (
                    ans.note ? <p className="text-sm text-muted break-words">{ans.note}</p> : null
                  ) : (
                    <Input aria-label={`Note for item ${i + 1}`} value={ans.note} maxLength={2000} onChange={(e) => set(r.key, { note: e.target.value })} placeholder="What you saw (optional)" className="h-9" />
                  )}
                </li>
              )
            })}
          </ol>
          <div className="grid gap-3 border-t border-border px-5 py-4">
            {locked ? (
              c.summary ? (
                <div>
                  <p className="text-sm font-medium">Summary</p>
                  <p className="text-sm text-muted break-words whitespace-pre-line">{c.summary}</p>
                </div>
              ) : null
            ) : (
              <>
                <Field label="Summary (optional)">{(p) => <Textarea {...p} rows={3} value={summary} maxLength={4000} onChange={(e) => setSummary(e.target.value)} />}</Field>
                {c.status === 'completed' && dirty ? <p className="text-[13px] text-muted">Saving changes puts the check back in progress: complete it again to sign it off.</p> : null}
                {notMet && !c.actions.length ? <p className="rounded-md bg-warning-soft px-3 py-2 text-[13px] text-warning">Something isn’t met: add at least one action before completing.</p> : null}
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="secondary" disabled={!dirty} loading={a.saveResults.isPending} onClick={save}>
                    Save
                  </Button>
                  {c.status === 'in_progress' ? (
                    <Button disabled={judged < c.total} loading={a.complete.isPending} onClick={complete} title={judged < c.total ? 'Judge every item first' : undefined}>
                      Complete check
                    </Button>
                  ) : null}
                </div>
              </>
            )}
          </div>
        </Card>
      </div>
      <div className="grid gap-6">
        <Actions c={c} />
        <SignOff c={c} />
      </div>
    </div>
  )
}

function Actions({ c }: { c: QualityCheck }) {
  const a = useCheckActions(c.id)
  const locked = c.status === 'signed_off'
  // a completed check with something not met keeps at least one action (the server refuses too)
  const keepLast = c.status === 'completed' && c.outcome === 'not_met' && c.actions.length === 1
  const [text, setText] = useState('')
  const [owner, setOwner] = useState('')
  const [due, setDue] = useState('')
  const add = (e: FormEvent) => {
    e.preventDefault()
    a.addAction.mutate({ text: text.trim(), owner: owner.trim(), due_on: due || null }, { onSuccess: () => (setText(''), setOwner(''), setDue(''), toast.success('Action added')), onError: (er) => toast.error(errText(er)) })
  }
  return (
    <Card>
      <CardHeader title="Actions" description={c.actions_open ? `${c.actions_open} open` : 'Nothing open'} />
      <div className="grid gap-3 px-5 pb-5">
        {c.actions.length ? (
          <ul className="stagger grid gap-2" aria-label="Actions">
            {c.actions.map((x) => (
              <li key={x.id} className="flex items-start gap-3 rounded-lg border border-border p-3">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]"
                  checked={x.done}
                  aria-label={`Done: ${x.text}`}
                  onChange={(e) => a.updateAction.mutate({ actionId: x.id, done: e.target.checked }, { onError: (er) => toast.error(errText(er)) })}
                />
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-sm break-words', x.done && 'text-muted line-through')}>{x.text}</span>
                  <span className="flex flex-wrap gap-x-2 text-xs text-muted">
                    {x.owner ? <span>{x.owner}</span> : null}
                    {x.due_on ? <span className={cn(x.overdue && 'font-medium text-danger')}>{x.overdue ? 'Overdue: ' : 'By '}{day(x.due_on)}</span> : null}
                    {x.done && x.done_by ? <span>Done by {x.done_by}</span> : null}
                  </span>
                </span>
                {locked || keepLast ? null : (
                  <Button size="icon-sm" variant="danger" aria-label={`Remove action: ${x.text}`} onClick={() => window.confirm('Remove this action?') && a.deleteAction.mutate(x.id, { onError: (er) => toast.error(errText(er)) })}>
                    <Trash2 />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No actions yet.</p>
        )}
        {locked ? null : (
          <form className="grid gap-3 rounded-lg border border-dashed border-border-strong p-3" onSubmit={add}>
            <Field label="What needs doing">{(p) => <Input {...p} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} required />}</Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Who">{(p) => <Input {...p} value={owner} onChange={(e) => setOwner(e.target.value)} maxLength={120} />}</Field>
              <Field label="By when">{(p) => <Input {...p} type="date" value={due} onChange={(e) => setDue(e.target.value)} />}</Field>
            </div>
            <Button type="submit" size="sm" className="justify-self-end" loading={a.addAction.isPending} disabled={!text.trim()}>
              <Plus /> Add action
            </Button>
          </form>
        )}
      </div>
    </Card>
  )
}

function SignOff({ c }: { c: QualityCheck }) {
  const a = useCheckActions(c.id)
  const [note, setNote] = useState('')
  if (c.status === 'signed_off')
    return (
      <Card>
        <CardHeader title={<span className="inline-flex items-center gap-2"><Lock className="size-4 text-success" aria-hidden /> Signed off</span>} description={`${c.signed_off_by || 'Someone'}${c.signed_off_at ? `, ${day(c.signed_off_at)}` : ''}`} />
        {c.sign_off_note ? <p className="px-5 pb-5 text-sm break-words">{c.sign_off_note}</p> : null}
      </Card>
    )
  if (c.status !== 'completed') return null
  return (
    <Card>
      <CardHeader title="Sign off" description={c.can_sign_off ? 'Once signed off, the check can’t change. Its actions can still be closed.' : 'Someone who builds programmes signs checks off.'} />
      {c.can_sign_off ? (
        <form
          className="grid gap-3 px-5 pb-5"
          onSubmit={(e) => {
            e.preventDefault()
            a.signOff.mutate(note.trim(), { onSuccess: () => toast.success('Check signed off'), onError: (er) => toast.error(errText(er)) })
          }}
        >
          <Field label="Note (optional)">{(p) => <Textarea {...p} rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />}</Field>
          <Button type="submit" loading={a.signOff.isPending}>
            Sign off
          </Button>
        </form>
      ) : null}
    </Card>
  )
}
