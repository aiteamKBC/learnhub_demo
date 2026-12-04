import { usePublicSettings } from '@/features/platform/api'
import { cn } from '@/lib/cn'

/** No default graphic is shown when branding has not been uploaded. */
export function LogoMark(_props: { className?: string }) {
  return null
}

/** Show uploaded branding when available, otherwise the platform name. */
export function Logo({ className, inverted: _inverted, src: source }: { className?: string; inverted?: boolean; src?: string }) {
  const { settings } = usePublicSettings()
  const name = settings['general.platform_name'] || 'Learnova'
  const src = source || settings['general.logo_url']
  if (src) return <img src={src} alt={name} className={cn('h-8 w-auto max-w-[160px] object-contain', className)} />
  return <span className={cn('inline-flex h-9 max-w-full items-center text-xl font-bold tracking-tight', className)}><span className="truncate">{name}</span></span>
}
