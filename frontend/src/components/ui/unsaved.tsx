import { useEffect, useSyncExternalStore } from 'react'
import { useBlocker, useLocation } from 'react-router-dom'

import { shouldAsk, subscribeUnsaved, unsavedMessage, unsavedVersion } from '@/lib/unsaved'

import { Button } from './button'
import { Dialog, DialogContent } from './dialog'

/** The one "Leave without saving?" question for the whole app (mounted once, in SiteRoot).
 * Forms report their edits with `useUnsavedChanges` (lib/unsaved.ts). */
export function UnsavedChangesPrompt() {
  const location = useLocation()
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    // a list filter writing itself into the address (lib/url-state) never leaves anything
    if ((nextLocation.state as { urlState?: boolean } | null)?.urlState) return false
    return shouldAsk(currentLocation.pathname === nextLocation.pathname)
  })
  // re-render when edits are saved or undone, so the question goes away by itself
  useSyncExternalStore(subscribeUnsaved, unsavedVersion, () => 0)

  const asks = blocker.state === 'blocked' && shouldAsk(location.pathname === blocker.location.pathname)
  useEffect(() => {
    if (blocker.state === 'blocked' && !asks) blocker.proceed()
  }, [blocker, asks])

  return (
    <Dialog open={asks} onOpenChange={(next) => !next && asks && blocker.reset?.()}>
      <DialogContent title="Leave without saving?" description={unsavedMessage() ?? "Your changes haven't been saved yet. If you leave now, they'll be lost."}>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" autoFocus onClick={() => blocker.reset?.()}>
            Stay here
          </Button>
          <Button variant="danger" onClick={() => blocker.proceed?.()}>
            Leave without saving
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
