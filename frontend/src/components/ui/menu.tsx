import * as M from '@radix-ui/react-dropdown-menu'
import { ChevronRight } from 'lucide-react'
import { type ComponentProps, useCallback, useState } from 'react'

import { cn } from '@/lib/cn'

export const Menu = M.Root
export const MenuTrigger = M.Trigger
export const MenuSub = M.Sub

export function MenuSubTrigger({ className, children, ...props }: ComponentProps<typeof M.SubTrigger>) {
  return (
    <M.SubTrigger className={cn('option-menu__item cursor-default select-none', className)} {...props}>
      {children}
      <ChevronRight className="ml-auto" aria-hidden />
    </M.SubTrigger>
  )
}

export function MenuSubContent({ className, ...props }: ComponentProps<typeof M.SubContent>) {
  return (
    <M.Portal>
      <M.SubContent sideOffset={6} collisionPadding={12} className={cn('option-menu z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-52 max-w-[calc(100vw-24px)] overflow-y-auto p-2', className)} {...props} />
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
        className={cn('option-menu z-50 max-h-[min(80dvh,var(--radix-dropdown-menu-content-available-height))] min-w-52 max-w-[calc(100vw-24px)] origin-[var(--radix-dropdown-menu-content-transform-origin)] overflow-y-auto p-2 data-[state=closed]:animate-menu-out data-[state=open]:animate-menu-in', className)}
        {...props}
      />
    </M.Portal>
  )
}

export function MenuItem({ className, ...props }: ComponentProps<typeof M.Item>) {
  return (
    <M.Item
      className={cn(
        'option-menu__item cursor-default select-none',
        className,
      )}
      {...props}
    />
  )
}

export function MenuLabel({ className, ...props }: ComponentProps<typeof M.Label>) {
  return <M.Label className={cn('option-menu__label', className)} {...props} />
}

export function MenuSeparator() {
  return <M.Separator className="option-menu__separator" />
}

export const MenuRadioGroup = M.RadioGroup
export function MenuRadioItem({ className, children, ...props }: ComponentProps<typeof M.RadioItem>) {
  return (
    <M.RadioItem
      className={cn('option-menu__item cursor-default select-none', className)}
      {...props}
    >
      {children}
    </M.RadioItem>
  )
}
