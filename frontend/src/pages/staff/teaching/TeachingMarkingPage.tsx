import { teachingFileUrl, useTeachingGradeEssay, useTeachingGradeSubmission, useTeachingMarking } from '@/features/teaching/api'
import { MarkingQueue } from '@/pages/studio/GradingPage'
import { type MarkingApi, MarkingProvider } from '@/pages/studio/grading/marking'

// Teaching's endpoints take and return the studio's shapes (M32), only scoped to my groups.
const teachingMarking: MarkingApi = { useGradeSubmission: useTeachingGradeSubmission, useGradeEssay: useTeachingGradeEssay, fileUrl: teachingFileUrl }

/** /teaching/marking (M32): hand-ins and essay answers from learners in my groups. */
export function TeachingMarkingPage() {
  const q = useTeachingMarking()
  return (
    <MarkingProvider value={teachingMarking}>
      <MarkingQueue q={q} description="Hand-ins and essay answers from learners in your groups, oldest first. Learners are told as soon as you save a mark." />
    </MarkingProvider>
  )
}
