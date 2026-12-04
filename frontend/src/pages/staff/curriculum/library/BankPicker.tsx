import { Library, Search } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { SearchBox } from '@/features/console/money-ui'
import { useAddFromBank, useBankQuestions, useBankTags } from '@/features/library/api'
import { useDebounced } from '@/features/org/ui'
import { cn } from '@/lib/cn'
import { Link } from '@/lib/router'
import { QUESTION_KINDS, type QKind } from '@/pages/studio/builder/curriculum/QuizQuestions'
import { errText, textOf } from '@/pages/studio/builder/curriculum/shared'

export const kindLabel = (k: string) => QUESTION_KINDS[k as QKind]?.label ?? k

/** "Add from the bank" in the builder (M33): pick questions, they are COPIED to the end of this
 * draft quiz in the order picked. Later edits in the bank never change the quiz. */
export function BankPicker({ open, onOpenChange, courseId, quizId }: { open: boolean; onOpenChange: (o: boolean) => void; courseId: string; quizId: string }) {
  const [qText, setQText] = useState('')
  const q = useDebounced(qText.trim())
  const [tag, setTag] = useState('')
  const [kind, setKind] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const list = useBankQuestions({ q, tag, kind }, { enabled: open })
  const tags = useBankTags({ enabled: open })
  const add = useAddFromBank(courseId)
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const close = (o: boolean) => (o ? onOpenChange(true) : (onOpenChange(false), setPicked([])))
  const submit = () =>
    add.mutate(
      { quiz_id: quizId, ids: picked },
      {
        onSuccess: (r) => (toast.success(r.added === 1 ? '1 question added' : `${r.added} questions added`), close(false)),
        onError: (e) => toast.error(errText(e)),
      },
    )

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent size="lg" title="Add from the question bank" description="Ticked questions are copied to the end of this quiz. Editing them in the bank later won't change the quiz." className="h-[min(760px,calc(100dvh-48px))]" bodyClassName="flex flex-col gap-3 overflow-hidden px-5 py-5 sm:px-6">
        <div className="grid gap-2 sm:grid-cols-2">
          <SearchBox value={qText} onChange={setQText} label="Search the question bank" placeholder="Search questions" className="sm:col-span-2" />
          <NativeSelect aria-label="Filter by tag" value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">All tags</option>
            {tags.data?.map((t) => (
              <option key={t.tag} value={t.tag}>
                {t.tag} ({t.count})
              </option>
            ))}
          </NativeSelect>
          <NativeSelect aria-label="Filter by type" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">All types</option>
            {Object.entries(QUESTION_KINDS).map(([k, m]) => (
              <option key={k} value={k}>
                {m.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
          {list.error ? (
            <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
          ) : list.isLoading ? (
            <div className="grid gap-2" aria-busy="true" aria-label="Loading questions">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : !rows.length ? (
            <EmptyState
              icon={q || tag || kind ? <Search /> : <Library />}
              title={q || tag || kind ? 'Nothing matches' : 'The bank is empty'}
              body={
                q || tag || kind ? (
                  'Try other words or clear the filters.'
                ) : (
                  <>
                    Save questions from any quiz, or write them in{' '}
                    <Link to="/curriculum/library/questions" className="font-medium text-primary hover:underline">
                      the question bank
                    </Link>
                    .
                  </>
                )
              }
            />
          ) : (
            <ul className="stagger grid animate-reveal gap-2" aria-label="Questions in the bank">
              {rows.map((r) => {
                const on = picked.includes(r.id)
                return (
                  <li key={r.id}>
                    <label className={cn('flex cursor-pointer gap-3 rounded-lg border p-3 text-sm transition-colors duration-150', on ? 'border-primary bg-primary-soft/40' : 'border-border hover:bg-surface-2')}>
                      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]" checked={on} onChange={() => toggle(r.id)} />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 font-medium">{textOf(r.prompt)}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                          <span>
                            {kindLabel(r.kind)} · {r.points} {r.points === 1 ? 'mark' : 'marks'}
                          </span>
                          {r.tags.map((t) => (
                            <Badge key={t} tone="neutral">
                              {t}
                            </Badge>
                          ))}
                        </span>
                      </span>
                      {on ? <span className="tabular text-xs font-semibold text-primary">{picked.indexOf(r.id) + 1}</span> : null}
                    </label>
                  </li>
                )
              })}
            </ul>
          )}
          {list.hasNextPage ? (
            <Button variant="ghost" size="sm" className="mt-2 w-full" loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
              Show more
            </Button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <span className="text-sm text-muted" aria-live="polite">
            {picked.length ? `${picked.length} ticked` : 'Tick the questions to add'}
          </span>
          <Button disabled={!picked.length || picked.length > 50} loading={add.isPending} onClick={submit}>
            Add {picked.length || ''} {picked.length === 1 ? 'question' : 'questions'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
