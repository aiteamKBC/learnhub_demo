import { QrCode } from 'lucide-react'

import { cn } from '@/lib/cn'

import type { CertLayout } from './certificates'

export type PreviewData = {
  layout: CertLayout
  signatory_name: string
  signatory_title: string
  signature_preview_url?: string
  show_qr_code: boolean
  platform?: string
}

/**
 * The certificate drawn in the browser from the same layout the PDF renderer reads
 * (style, colours, wording, what is shown), with sample learner details. A4 landscape
 * proportions; it scales with its container so it fits a phone.
 */
export function CertificatePreview({ data, className }: { data: PreviewData; className?: string }) {
  const { layout: l } = data
  const modern = l.style === 'modern'
  const minimal = l.style === 'minimal'
  return (
    <div
      role="img"
      aria-label={`Certificate preview: ${l.heading} for Sara Mahmoud, Advanced React Development`}
      className={cn('@container relative isolate aspect-[297/210] w-full overflow-hidden rounded-[2px] bg-white text-[#111827] shadow-sm ring-1 ring-black/5', className)}
      style={{ ['--p' as string]: l.primary, ['--a' as string]: l.accent }}
    >
      {modern ? (
        <>
          <span aria-hidden className="absolute top-0 left-0 h-[22%] w-[24%] bg-[var(--p)] [clip-path:polygon(0_0,100%_0,0_100%)]" />
          <span aria-hidden className="absolute right-0 bottom-0 h-[22%] w-[24%] bg-[var(--p)] [clip-path:polygon(100%_0,100%_100%,0_100%)]" />
          <span aria-hidden className="absolute inset-[4%] border border-[var(--a)]" />
        </>
      ) : minimal ? (
        <>
          <span aria-hidden className="absolute inset-x-[10%] top-[10%] h-px bg-[var(--p)]" />
          <span aria-hidden className="absolute inset-x-[10%] bottom-[10%] h-px bg-[var(--p)]" />
        </>
      ) : (
        <>
          <span aria-hidden className="absolute inset-[4%] border-[0.6cqw] border-[var(--p)]" />
          <span aria-hidden className="absolute inset-[5.5%] border-[0.2cqw] border-[var(--a)]" />
        </>
      )}
      {l.show_seal ? (
        <span aria-hidden className="absolute top-[11%] right-[9%] flex size-[8cqw] items-center justify-center rounded-full bg-[var(--a)]">
          <span className="flex size-[78%] items-center justify-center rounded-full border-[0.2cqw] border-white">
            <span className="size-[70%] rounded-full bg-[var(--p)]" />
          </span>
        </span>
      ) : null}
      {l.show_platform ? (
        <div className="absolute inset-x-[22%] top-[14%] flex h-[5%] items-center justify-center">
          <p className="line-clamp-2 text-center text-[2.4cqw] leading-tight font-bold tracking-[0.2em] wrap-anywhere text-[var(--p)] uppercase">{data.platform ?? 'Learnova'}</p>
        </div>
      ) : null}
      <div className="absolute inset-x-[11%] top-[24%] grid h-[47%] grid-rows-[repeat(6,auto)] content-between items-center text-center [&>p]:min-w-0 [&>p]:wrap-anywhere">
        <p className={cn(l.heading.length > 42 ? 'text-[3.5cqw]' : 'text-[4.3cqw]', 'line-clamp-2 leading-[1.15] font-bold tracking-tight', modern && 'text-[var(--p)]')}>{l.heading}</p>
        <p className={cn(l.intro.length > 55 ? 'text-[1.85cqw]' : 'text-[2.1cqw]', 'line-clamp-2 leading-tight text-[#6B7280]')}>{l.intro}</p>
        <p className="text-[4.8cqw] leading-tight font-bold tracking-tight">Sara Mahmoud</p>
        <p className={cn(l.completion.length > 55 ? 'text-[1.85cqw]' : 'text-[2.1cqw]', 'line-clamp-2 leading-tight text-[#6B7280]')}>{l.completion}</p>
        <p className="text-[3.2cqw] leading-tight font-semibold">Advanced React Development</p>
        <div className="text-[1.8cqw] leading-[1.5] text-[#6B7280]">
          <p>Issued 31 October 2026{l.show_cpd ? ' · 6 CPD hours' : ''}</p>
          {l.show_instructor ? <p>Instructor: Omar Khaled</p> : null}
        </div>
      </div>
      {data.signatory_name ? (
        <div className="absolute bottom-[12%] left-[13%] w-[30%]">
          {data.signature_preview_url ? (
            <img src={data.signature_preview_url} alt="" className="mb-[0.5cqw] h-[6cqw] w-auto max-w-full object-contain object-left" />
          ) : (
            <p className="mb-[0.5cqw] truncate font-serif text-[3cqw] text-[var(--p)] italic">{data.signatory_name}</p>
          )}
          <span className="block h-[0.2cqw] bg-[#6B7280]" />
          <p className="mt-[0.8cqw] truncate text-[1.8cqw] font-bold">{data.signatory_name}</p>
          <p className="truncate text-[1.6cqw] text-[#6B7280]">{data.signatory_title}</p>
        </div>
      ) : null}
      {data.show_qr_code ? <QrCode aria-hidden className="absolute right-[9%] bottom-[11%] size-[9cqw] text-[#111827]" strokeWidth={1.25} /> : null}
    </div>
  )
}
