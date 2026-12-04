import { BackLink } from '@/components/layout/BackLink'
import { PageHeader } from '@/components/ui/misc'
import { useStaffPerm } from '@/features/identity/auth'
import { ProviderClosures } from '@/pages/console/programs/programme-parts'

/** /curriculum/delivery/closures (M31): days the provider doesn't teach, for every cohort, and the
 * GOV.UK bank holiday refresh (moved here from Curriculum Home). Cohort managers change them. */
export function ClosuresPage() {
  const canManage = useStaffPerm('cohorts.manage')
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Closures and holidays"
        description="Days nobody is taught. Cohort dates and sessions skip them. To close for one cohort only, set it on that cohort’s page."
        back={<BackLink fallback={{ to: '/curriculum/delivery', label: 'Delivery' }} />}
      />
      <div className="animate-reveal">
        <ProviderClosures canManage={canManage} />
      </div>
    </div>
  )
}
