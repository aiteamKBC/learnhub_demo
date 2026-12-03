import { Activity, Building2, Cpu, CreditCard, Database, FileClock, HardDrive, Mail, Video } from 'lucide-react'
import type { ReactNode } from 'react'

import type { components } from '@/api/schema'
import { cn } from '@/lib/cn'

/** A tile from /console/health or /admin/integrations (the same shape). */
export type HealthTile = components['schemas']['ConsoleHealthTileOut'] | components['schemas']['ConsoleIntegrationTileOut']

const ICONS: Record<string, ReactNode> = {
  database: <Database />, cache: <Cpu />, queue: <FileClock />, storage: <HardDrive />, video: <Video />, email: <Mail />,
  payments: <CreditCard />, teams: <Video />, hr: <Building2 />,
}
const TONE = {
  ok: { dot: 'bg-success', text: 'text-success', label: 'Working' },
  warning: { dot: 'bg-warning', text: 'text-warning', label: 'Check' },
  down: { dot: 'bg-danger', text: 'text-danger', label: 'Down' },
} as const

/** A status tile (green, amber, red): the health grid and the Integrations page (M35). The words
 * say the state too, so colour is never the only signal. */
export function HealthTileCard({ t, large }: { t: HealthTile; large?: boolean }) {
  const tone = TONE[t.status as keyof typeof TONE] ?? TONE.warning
  return (
    <li className={cn('min-w-0 rounded-lg border border-border bg-surface shadow-sm', large ? 'p-4' : 'p-3')} title={large ? undefined : t.detail}>
      <div className="flex items-center justify-between gap-2">
        <span className={cn('text-muted', large ? '[&_svg]:size-5' : '[&_svg]:size-4')}>{ICONS[t.key] ?? <Activity />}</span>
        <span className={cn('inline-flex items-center gap-1.5 text-[11px] font-semibold', tone.text)}>
          <span className={cn('size-2 rounded-full', tone.dot)} aria-hidden />
          {tone.label}
        </span>
      </div>
      <p className={cn('mt-2 truncate font-semibold', large ? 'text-base' : 'text-sm')}>{t.label}</p>
      <p className={cn('text-xs text-muted', large ? 'mt-0.5' : 'line-clamp-2')}>
        {t.detail}
        {t.latency_ms !== null && t.latency_ms !== undefined ? ` ${t.latency_ms} ms.` : ''}
      </p>
    </li>
  )
}
