import { Plus } from 'lucide-react'
import { useMemo } from 'react'

import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { useStudioNavCounts } from '@/features/studio/api'
import { studioCountLabels, studioNav } from '@/features/studio/nav'
import { StudioSearch } from '@/features/studio/StudioSearch'
import { Link } from '@/lib/router'

import { WorkspaceLayout } from './WorkspaceLayout'

/** "Create course" above the studio menu (mockups 10 and 15): opens the quick-start dialog. */
function createCourse(rail: boolean) {
  const link = (
    <Link to="/studio/courses?new=1" aria-label={rail ? 'Create course' : undefined}>
      <Plus /> {rail ? null : 'Create course'}
    </Link>
  )
  return rail ? (
    <Tooltip content="Create course" side="right">
      <Button asChild size="icon">
        {link}
      </Button>
    </Tooltip>
  ) : (
    <Button asChild size="sm" className="w-full">
      {link}
    </Button>
  )
}

/** The instructor studio (staff come here too, for platform courses made in the console). */
export function StudioLayout() {
  const { data } = useStudioNavCounts()
  // one badge on "Q&A and reviews": questions with no answer plus written reviews with no reply
  const counts = useMemo(() => ({ values: { to_mark: data?.to_mark, replies: data ? data.unanswered + data.unreplied_reviews : undefined }, labels: studioCountLabels }), [data])
  return <WorkspaceLayout area="Instructor" home="/studio" groups={studioNav} counts={counts} search={(p) => <StudioSearch {...p} />} switcher={{ label: 'Instructor studio', detail: 'Your courses and earnings' }} action={createCourse} art="blueprint" />
}
