import { ClipboardList, ExternalLink, Upload, Users } from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { TeachingSession } from '@/features/teaching/api'
import { Link } from '@/lib/router'
import { sessionWhen } from '@/lib/schedule'
import { AttendanceDialog, RecordingBadge, useRecordingUpload } from '@/pages/console/programs/LiveSessions'

/** One session line used across Teaching (M32): when, which group, the register and recording.
 * `actions` picks what the line offers: the register, the recording upload or a join link. */
export function SessionList({ sessions, actions = ['register'], empty }: { sessions: TeachingSession[]; actions?: ('register' | 'recording' | 'join')[]; empty?: React.ReactNode }) {
  const [register, setRegister] = useState<{ id: string; title: string } | null>(null)
  const upload = useRecordingUpload('session')
  if (!sessions.length) return <>{empty}</>
  const now = Date.now()
  return (
    <>
      {upload.element}
      <ul className="stagger divide-y divide-border">
        {sessions.map((s) => {
          const started = new Date(s.starts_at).getTime() <= now
          const live = started && new Date(s.ends_at).getTime() >= now
          return (
            <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1 basis-56">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  <span className="truncate">{s.title}</span>
                  {live ? <Badge tone="success">On now</Badge> : null}
                  {s.status === 'cancelled' ? <Badge tone="neutral">Cancelled</Badge> : null}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted">
                  <span className="tabular">{sessionWhen(s.starts_at, s.ends_at)}</span> ·{' '}
                  <Link to={`/teaching/groups/${s.group_id}`} className="hover:underline">
                    {s.group_name}
                  </Link>{' '}
                  · {s.cohort_name}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {started && actions.includes('register') ? (
                  <Badge tone={s.marked ? 'success' : 'warning'}>
                    <Users className="size-3" aria-hidden /> {s.marked ? `${s.marked} of ${s.learners} marked` : 'Register not taken'}
                  </Badge>
                ) : null}
                {actions.includes('recording') ? <RecordingBadge state={s.recording_state} /> : null}
                {actions.includes('join') && s.join_url && !started ? (
                  <Button size="sm" variant="secondary" asChild>
                    <a href={s.join_url} target="_blank" rel="noreferrer">
                      <ExternalLink /> Meeting link
                    </a>
                  </Button>
                ) : null}
                {actions.includes('join') && s.join_url && live ? (
                  <Button size="sm" asChild>
                    <a href={s.join_url} target="_blank" rel="noreferrer">
                      <ExternalLink /> Join
                    </a>
                  </Button>
                ) : null}
                {started && actions.includes('register') ? (
                  <Button size="sm" variant={s.marked ? 'secondary' : 'primary'} onClick={() => setRegister({ id: s.id, title: `${s.title} · ${s.group_name}` })}>
                    <ClipboardList /> {s.marked ? 'Correct register' : 'Take register'}
                  </Button>
                ) : null}
                {started && actions.includes('recording') && s.recording_state !== 'pending' && s.recording_state !== 'processing' ? (
                  <Button size="sm" variant="secondary" disabled={upload.busy} onClick={() => upload.pick(s.id)}>
                    <Upload /> {s.recording_state === 'ready' ? 'Replace recording' : 'Upload recording'}
                  </Button>
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>
      <AttendanceDialog kind="session" target={register} onOpenChange={(o) => !o && setRegister(null)} />
    </>
  )
}
