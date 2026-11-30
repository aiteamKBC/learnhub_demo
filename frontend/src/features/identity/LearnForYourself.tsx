/** "Also learn for yourself" (M25, V6): a company account turns on personal learning and the shop.
 * Asked once, because it can't be undone from here. */
import { Building2, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog'

import { Link } from '@/lib/router'

import { useLearnForYourself, useVisibility } from './visibility'

/** In place of buy, wishlist and unlock buttons for a company account (course and programme
 * pages, plans on the home page): buy seats for the team, or turn on learning for yourself. */
export function CompanyShopNotice({ what = 'this course' }: { what?: string }) {
  const { manages } = useVisibility()
  const [ask, setAsk] = useState(false)
  return (
    <div className="grid gap-3 text-sm">
      <p className="text-muted">Your account is set up for running your company, so you can't buy {what} for yourself.</p>
      {manages.length ? (
        <Button size="lg" className="w-full" asChild>
          <Link to="/business/marketplace">
            <Building2 /> Buy seats for your team
          </Link>
        </Button>
      ) : null}
      <Button size="lg" variant={manages.length ? 'secondary' : 'primary'} className="w-full" onClick={() => setAsk(true)}>
        <Sparkles /> Also learn for yourself
      </Button>
      {ask ? <LearnForYourselfDialog onClose={() => setAsk(false)} /> : null}
    </div>
  )
}

export function LearnForYourselfDialog({ onClose }: { onClose: () => void }) {
  const turnOn = useLearnForYourself()
  const confirm = () =>
    turnOn.mutate(undefined, {
      onSuccess: () => {
        toast.success('You can now browse and buy courses for yourself')
        onClose()
      },
      onError: (e) => toast.error((e as Error).message),
    })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Also learn for yourself?" description="Your account was set up for running your company.">
        <div className="grid gap-4 text-sm">
          <p>
            Turn this on to browse the course library and buy courses, plans and packages for yourself, with your own wallet and receipts. Your company workspace stays
            the same.
          </p>
          <p className="text-muted">You can't turn it off again from here.</p>
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="secondary">Not now</Button>
            </DialogClose>
            <Button onClick={confirm} loading={turnOn.isPending}>
              <Sparkles /> Turn it on
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
