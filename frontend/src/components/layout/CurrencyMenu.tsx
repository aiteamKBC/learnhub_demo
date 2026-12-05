import { Check, Coins } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Menu, MenuContent, MenuLabel, MenuRadioGroup, MenuRadioItem, MenuTrigger } from '@/components/ui/menu'
import { useCurrencies } from '@/features/commerce/api'
import { useCurrency } from '@/lib/currency'

/** Prices in the shopper's currency (set on the server; never converted in the browser). */
export function CurrencyMenu() {
  const { data } = useCurrencies()
  const { code } = useCurrency()
  const current = code ?? 'GBP'
  if (!data || data.length < 2) return null
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5 px-2 font-semibold text-muted" aria-label={`Currency: ${current}`}>
          <Coins /> <span className="tabular">{current}</span>
        </Button>
      </MenuTrigger>
      <MenuContent className="currency-menu w-60">
        <CurrencyMenuItems />
      </MenuContent>
    </Menu>
  )
}

export function CurrencyMenuItems() {
  const { data } = useCurrencies()
  const { code, setCurrency } = useCurrency()
  return (
    <>
      <MenuLabel>Show prices in</MenuLabel>
      <MenuRadioGroup value={code ?? 'GBP'} onValueChange={(value) => void setCurrency(value)}>
        {data?.map((c) => (
          <MenuRadioItem key={c.code} value={c.code}>
            <span className="w-10 shrink-0 font-semibold tabular">{c.code}</span>
            <span className="truncate text-muted">{c.name}</span>
            {c.code === (code ?? 'GBP') ? <Check className="option-menu__indicator ml-auto shrink-0" aria-hidden /> : null}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </>
  )
}
