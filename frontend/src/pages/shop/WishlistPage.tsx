import { Heart, ShoppingCart } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { CourseRow } from '@/features/catalog/CourseRow'
import { useAddToCart, useToggleWishlist, useWishlist } from '@/features/commerce/api'
import { Link } from '@/lib/router'

export function WishlistPage() {
  const { data, isLoading, error, refetch } = useWishlist()
  const add = useAddToCart()
  const toggle = useToggleWishlist()
  const fail = (e: unknown) => toast.error((e as Error).message)
  return (
    <>
      <PageHeader title="Wishlist" description={data?.items.length ? `${data.items.length} ${data.items.length === 1 ? 'course' : 'courses'} saved for later.` : 'Courses you saved for later.'} />
      {error ? (
        <ErrorState message={(error as Error).message} onRetry={() => void refetch()} />
      ) : isLoading || !data ? (
        <div className="grid gap-3">
          <Skeleton className="h-36 rounded-lg" />
          <Skeleton className="h-36 rounded-lg" />
        </div>
      ) : !data.items.length ? (
        <Card className="animate-reveal">
          <EmptyState icon={<Heart />} title="Nothing saved yet" body="Tap the heart on a course to save it here for later." action={<Button asChild><Link to="/courses">Browse courses</Link></Button>} />
        </Card>
      ) : (
        <ul className="stagger grid gap-3">
          {data.items.map((c) => (
            <li key={c.id}>
              <CourseRow
                course={c}
                actions={
                  <>
                    <Button size="sm" loading={add.isPending && add.variables === c.id} onClick={() => add.mutate(c.id, { onSuccess: () => toast.success('Moved to your cart'), onError: fail })}>
                      <ShoppingCart /> Add to cart
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => toggle.mutate(c.id, { onSuccess: () => toast.success('Removed from your wishlist'), onError: fail })}>
                      <Heart className="fill-danger text-danger" /> Remove
                    </Button>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
