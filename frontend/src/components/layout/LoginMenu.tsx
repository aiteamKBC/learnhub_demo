import { Building2, ChevronDown, GraduationCap } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from '@/components/ui/menu'
import { Link } from '@/lib/router'

export function LoginMenu({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="secondary" size="sm" className={className}>
          Log in <ChevronDown aria-hidden />
        </Button>
      </MenuTrigger>
      <MenuContent aria-label="Log in as">
        <MenuLabel>Log in as</MenuLabel>
        <MenuItem asChild>
          <Link to="/login" onClick={onNavigate}>
            <GraduationCap aria-hidden /> Learner
          </Link>
        </MenuItem>
        <MenuItem asChild>
          <Link to="/login?as=org" onClick={onNavigate}>
            <Building2 aria-hidden /> Organisation
          </Link>
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}
