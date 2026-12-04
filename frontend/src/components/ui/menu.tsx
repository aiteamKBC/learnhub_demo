import * as M from '@radix-ui/react-dropdown-menu'
import { ChevronRight } from 'lucide-react'
import { type ComponentProps, useCallback, useState } from 'react'

import { cn } from '@/lib/cn'

export const Menu = M.Root
export const MenuTrigger = M.Trigger
export const MenuSub = M.Sub

export function MenuSubTrigger({ className, children, ...props }: ComponentProps<typeof M.SubTrigger>) {
  return (
    <M.SubTrigger className={cn('flex cursor-default items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-text outline-none select-none data-[highlighted]:bg-surface-2 data-[state=open]:bg-surface-2 [&_svg]:size-4 [&_svg]:text-muted', className)} {...props}>
      {children}
      <ChevronRight className="ml-auto" aria-hidden />
    </M.SubTrigger>
  )
}

export function MenuSubContent({ className, ...props }: ComponentProps<typeof M.SubContent>) {
  return (
    <M.Portal>
      <M.SubContent sideOffset={6} collisionPadding={12} className={cn('menu-surface z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-52 max-w-[calc(100vw-24px)] overflow-y-auto rounded-lg border border-border p-1 shadow-lg', className)} {...props} />
    </M.Portal>
  )
}

export function MenuContent({ className, align = 'end', sideOffset = 8, ...props }: ComponentProps<typeof M.Content>) {
  const [headerOffset, setHeaderOffset] = useState(0)
  const measureHeader = useCallback((content: HTMLDivElement | null) => {
    if (!content) return
    const trigger = document.getElementById(content.getAttribute('aria-labelledby') ?? '')
    const header = trigger?.closest('.public-header')
    if (!trigger || !header) {
      setHeaderOffset(0)
      return
    }
    // Header buttons have different heights; anchor every menu below its bottom edge.
    const update = () => setHeaderOffset(Math.max(0, header.getBoundingClientRect().bottom - trigger.getBoundingClientRect().bottom))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(header)
    observer.observe(trigger)
    return () => observer.disconnect()
  }, [])

  return (
    <M.Portal>
      <M.Content
        ref={measureHeader}
        align={align}
        sideOffset={sideOffset + headerOffset}
        className={cn('menu-surface z-50 min-w-52 origin-[var(--radix-dropdown-menu-content-transform-origin)] rounded-lg border border-border p-1 shadow-lg data-[state=closed]:animate-menu-out data-[state=open]:animate-menu-in', className)}
        {...props}
      />
    </M.Portal>
  )
}

export function MenuItem({ className, ...props }: ComponentProps<typeof M.Item>) {
  return (
    <M.Item
      className={cn(
        'flex cursor-default items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-text outline-none select-none data-[disabled]:opacity-50 data-[highlighted]:bg-surface-2 [&_svg]:size-4 [&_svg]:text-muted',
        className,
      )}
      {...props}
    />
  )
}

export function MenuLabel({ className, ...props }: ComponentProps<typeof M.Label>) {
  return <M.Label className={cn('px-2.5 py-1.5 text-xs font-medium text-subtle', className)} {...props} />
}

export function MenuSeparator() {
  return <M.Separator className="my-1 h-px bg-border" />
}

export const MenuRadioGroup = M.RadioGroup
export function MenuRadioItem({ className, children, ...props }: ComponentProps<typeof M.RadioItem>) {
  return (
    <M.RadioItem
      className={cn('flex cursor-default items-center gap-2.5 rounded-md px-2.5 py-2 text-sm outline-none select-none data-[highlighted]:bg-surface-2 data-[state=checked]:font-medium data-[state=checked]:text-primary [&_svg]:size-4', className)}
      {...props}
    >
      {children}
    </M.RadioItem>
  )
}
