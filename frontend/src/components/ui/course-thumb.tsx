import { Briefcase, Code2, HeartPulse, Megaphone, Palette, Server, ShieldCheck, Sparkles, type LucideIcon } from 'lucide-react'

import { useId, useState } from 'react'

import { cn } from '@/lib/cn'

// Keep the branded cover as a fallback if neither the uploaded nor local photo loads.
const covers: Record<string, { from: string; to: string; Icon: LucideIcon }> = {
  development: { from: 'var(--brand-petrol)', to: 'var(--brand-deep)', Icon: Code2 },
  business: { from: '#0f766e', to: '#0e9f6e', Icon: Briefcase },
  design: { from: 'var(--brand-ink)', to: 'var(--brand-petrol)', Icon: Palette },
  'it-software': { from: '#2563eb', to: '#0891b2', Icon: Server },
  'health-safety': { from: '#ea580c', to: '#dc2626', Icon: ShieldCheck },
  'care-compliance': { from: '#0891b2', to: '#2563eb', Icon: HeartPulse },
  marketing: { from: '#f59e0b', to: '#ea580c', Icon: Megaphone },
}
const fallback = { from: 'var(--brand-petrol)', to: 'var(--brand-deep)', Icon: Sparkles }

const coursePhotos: Record<string, string> = {
  development: 'development',
  business: 'business',
  design: 'design',
  'it-software': 'it-software',
  'health-safety': 'health-safety',
  'care-compliance': 'care-compliance',
  marketing: 'marketing',
}

function coursePhoto(title: string, category?: string | null) {
  let photo = coursePhotos[slugOf(category)] ?? 'business'
  if (/\b(python|django|react|git|github|programming|web development|rest api)\b/i.test(title)) photo = 'programming'
  if (/\b(data|excel|sql|analytics)\b/i.test(title)) photo = 'data-analysis-v2'
  if (/\b(design|figma|branding)\b/i.test(title)) photo = 'design'
  if (/\b(cloud|network|server)\b/i.test(title)) photo = 'it-software'
  if (/\b(security|cybersecurity|gdpr|privacy)\b/i.test(title)) photo = 'security'
  if (/\b(safety|fire|manual handling)\b/i.test(title)) photo = 'health-safety'
  if (/\b(care|safeguarding|infection|first aid)\b/i.test(title)) photo = 'care-compliance'
  if (/\b(cybersecurity|cyber security)\b/i.test(title)) photo = 'cybersecurity'
  if (/\b(manual handling)\b/i.test(title)) photo = 'manual-handling'
  if (/\b(infection|first aid)\b/i.test(title)) photo = 'patient-care'
  if (/\b(safeguarding)\b/i.test(title)) photo = 'safeguarding'
  return `/images/courses/${photo}.webp`
}

/** The gradient a category uses (course covers, and the course page artwork). */
// eslint-disable-next-line react/only-export-components
export function coverColors(category?: string | null) {
  const { from, to } = covers[slugOf(category)] ?? fallback
  return { from, to }
}

function slugOf(category?: string | null) {
  return (category ?? '').toLowerCase().replace(/&/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export function CourseThumb({ src, title, category, className }: { src?: string | null; title: string; category?: string | null; className?: string }) {
  const pid = useId()
  const [failedSources, setFailedSources] = useState<string[]>([])
  const localPhoto = coursePhoto(title, category)
  const imageSrc = [src, localPhoto].find((url): url is string => !!url && !failedSources.includes(url))
  if (imageSrc) {
    return <img key={imageSrc} src={imageSrc} alt="" loading="lazy" decoding="async" onError={() => setFailedSources((failed) => [...failed, imageSrc])} className={cn('aspect-video w-full rounded-md object-cover', className)} />
  }
  const { from, to, Icon } = covers[slugOf(category)] ?? fallback
  return (
    <div
      role="img"
      aria-label={title}
      className={cn('relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-md', className)}
      style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }}
    >
      <svg className="absolute inset-0 size-full opacity-[0.14]" aria-hidden>
        <defs>
          <pattern id={pid} width="16" height="16" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.4" fill="#fff" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${pid})`} />
      </svg>
      <span className="absolute -right-6 -bottom-8 size-28 rounded-full bg-white/10" aria-hidden />
      <span className="relative flex size-12 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-sm">
        <Icon className="size-6" strokeWidth={1.75} />
      </span>
    </div>
  )
}
