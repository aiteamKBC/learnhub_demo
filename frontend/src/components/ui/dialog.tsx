import * as D from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'

import { cn } from '@/lib/cn'

export const Dialog = D.Root
export const DialogTrigger = D.Trigger
export const DialogClose = D.Close

/** Widths (2026-12-02: no side panels, every form and detail opens as a centred modal). */
const SIZES = {
  sm: 'sm:max-w-[440px]',
  md: 'sm:max-w-[640px]',
  lg: 'sm:max-w-[800px]',
  xl: 'sm:max-w-[1000px]',
} as const
export type DialogSize = keyof typeof SIZES

/**
 * A centred modal: the title bar stays put and the body scrolls inside, so long forms keep
 * their heading and close button in view. On a phone it fills the width less a 12 px margin.
 * `bodyClassName` replaces the body's padding when a dialog lays out its own (a list with a
 * footer, a full-bleed table).
 */
export function DialogContent({ title, description, children, className, bodyClassName, size = 'md' }: { title: string; description?: string; children: ReactNode; className?: string; bodyClassName?: string; size?: DialogSize }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
      <D.Content
        className={cn(
          'menu-surface fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-lg focus:outline-none sm:max-h-[calc(100dvh-48px)] sm:w-[calc(100vw-48px)]',
          'animate-pop-in data-[state=closed]:animate-pop-out',
          SIZES[size],
          className,
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <D.Title className="text-base font-semibold text-balance">{title}</D.Title>
            {description ? <D.Description className="mt-1 text-sm text-muted">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
          </div>
          <D.Close className="-m-1 flex size-10 shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-150 hover:bg-surface-2 hover:text-text focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none" aria-label="Close">
            <X className="size-5" />
          </D.Close>
        </div>
        <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain', bodyClassName ?? 'px-5 py-5 sm:px-6')}>{children}</div>
      </D.Content>
    </D.Portal>
  )
}

/**
 * The phone menu (2026-12-02: replaces the slide-in drawer): a pop-up card under the menu
 * button at the top left, growing from that corner, with the page dimmed lightly behind it.
 * It traps focus and closes on Escape or a click outside, like any dialog.
 */
export function MenuPanel({ title, children, className, style }: { title: string; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/25 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
      <D.Content
        style={style}
        className={cn(
          'fixed top-[68px] left-3 z-50 flex max-h-[calc(100dvh-80px)] w-[min(340px,calc(100vw-24px))] origin-top-left flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-lg focus:outline-none',
          'data-[state=closed]:animate-menu-out data-[state=open]:animate-menu-in',
          className,
        )}
      >
        <D.Title className="sr-only">{title}</D.Title>
        <D.Description className="sr-only">{title}</D.Description>
        {children}
      </D.Content>
    </D.Portal>
  )
}
