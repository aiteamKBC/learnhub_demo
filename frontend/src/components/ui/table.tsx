import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

/** Plain, fast tables. Wide tables scroll inside their card, never the page. */
export function Table({ className, ...props }: HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="ui-table-scroll relative w-full overflow-x-auto">
      <table className={cn('ui-table w-full border-collapse text-sm', className)} {...props} />
    </div>
  )
}

/** `numeric`: right-aligned with tabular figures (money, counts), on the header and its cells alike. */
export function Th({ className, numeric, ...props }: ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return <th className={cn('h-10 border-b border-border px-4 text-left text-xs font-medium whitespace-nowrap text-muted first:pl-5 last:pr-5', numeric && 'text-right', className)} {...props} />
}

export function Td({ className, numeric, ...props }: TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return <td className={cn('h-14 border-b border-border px-4 align-middle first:pl-5 last:pr-5', numeric && 'text-right tabular', className)} {...props} />
}

export function Tr({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn('transition-colors hover:bg-surface-2/60 [&:last-child>td]:border-b-0', className)} {...props} />
}
