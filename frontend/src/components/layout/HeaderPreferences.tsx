import { Coins, Moon, Settings2, Sun } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Menu, MenuContent, MenuSub, MenuSubContent, MenuSubTrigger, MenuTrigger } from '@/components/ui/menu'
import { ThemeMenuItems } from '@/components/ui/theme-toggle'
import { useCurrencies } from '@/features/commerce/api'
import { useVisibility } from '@/features/identity/visibility'
import { useCurrency } from '@/lib/currency'
import { useTheme } from '@/lib/theme'

import { CurrencyMenuItems } from './CurrencyMenu'

/** Less frequent header actions, also shared by the signed-in account menu. */
export function HeaderPreferenceItems() {
  const { shop } = useVisibility()
  const { data: currencies } = useCurrencies()
  const { code } = useCurrency()
  const { dark } = useTheme()
  return (
    <>
      {shop && currencies && currencies.length > 1 ? (
        <MenuSub>
          <MenuSubTrigger><Coins /> Currency <span className="ml-auto text-xs text-muted">{code ?? 'GBP'}</span></MenuSubTrigger>
          <MenuSubContent className="currency-menu w-60"><CurrencyMenuItems /></MenuSubContent>
        </MenuSub>
      ) : null}
      <MenuSub>
        <MenuSubTrigger>{dark ? <Moon /> : <Sun />} Appearance</MenuSubTrigger>
        <MenuSubContent><ThemeMenuItems /></MenuSubContent>
      </MenuSub>
    </>
  )
}

export function HeaderPreferences() {
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Display preferences"><Settings2 /></Button>
      </MenuTrigger>
      <MenuContent><HeaderPreferenceItems /></MenuContent>
    </Menu>
  )
}
