import { Monitor, Moon, Sun } from 'lucide-react'

import { cn } from '@/lib/cn'
import { type ThemeChoice, useTheme } from '@/lib/theme'

import { Button } from './button'
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from './menu'

const options: { value: ThemeChoice; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'Match my computer', Icon: Monitor },
]

export function ThemeToggle({ className, onDark }: { className?: string; onDark?: boolean }) {
  const { dark } = useTheme()
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Theme" className={cn(onDark && 'text-nav-text hover:bg-nav-hover hover:text-white', className)}>
          <span className="theme-toggle__icons" data-dark={dark} aria-hidden="true">
            <Sun className="theme-toggle__sun" />
            <Moon className="theme-toggle__moon" />
          </span>
        </Button>
      </MenuTrigger>
      <MenuContent>
        <ThemeMenuItems />
      </MenuContent>
    </Menu>
  )
}

export function ThemeMenuItems() {
  const { choice, setChoice } = useTheme()
  return (
    <MenuRadioGroup value={choice} onValueChange={(v) => setChoice(v as ThemeChoice)}>
      {options.map(({ value, label, Icon }) => (
        <MenuRadioItem key={value} value={value}>
          <Icon /> {label}
        </MenuRadioItem>
      ))}
    </MenuRadioGroup>
  )
}
