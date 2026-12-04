import { ArrowLeft, Heart, Lock, ShoppingCart, Tag, Trash2, X } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { Backdrop } from '@/components/art/backdrops'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Input, NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useCourses } from '@/features/catalog/api'
import { CourseGrid } from '@/features/catalog/CourseCard'
import { CourseRow } from '@/features/catalog/CourseRow'
import { useCart, useCheckout, useCurrencies, useRemoveFromCart, useToggleWishlist } from '@/features/commerce/api'
import { usePublicSettings } from '@/features/platform/api'
import { cn } from '@/lib/cn'
import { useCurrency } from '@/lib/currency'
import { money } from '@/lib/format'
import { Link, useNavigate } from '@/lib/router'
import { leavePage } from '@/lib/unsaved'

export function CartPage() {
  const refundDays = usePublicSettings().settings['payments.refund_window_days']
  const [coupon, setCoupon] = useState<string | undefined>()
  const [code, setCode] = useState('')
  const { data: cart, isLoading, error, refetch, isFetching } = useCart(coupon)
  const remove = useRemoveFromCart()
  const wish = useToggleWishlist()
  const checkout = useCheckout()
  const { data: currencies } = useCurrencies()
  const { setCurrency } = useCurrency()
  const navigate = useNavigate()
  const popular = useCourses({ sort: 'popular', limit: 4 })

  const apply = (e: FormEvent) => {
    e.preventDefault()
    setCoupon(code.trim() || undefined)
  }
  const pay = () => {
    if (!cart) return
    checkout.mutate(
      { courseIds: cart.lines.map((l) => l.course.id), currency: cart.currency, coupon: cart.coupon ?? undefined },
      {
        // Stripe hosts the card form: the card never touches LearnHub
        onSuccess: (r) => (r.checkout_url ? leavePage(r.checkout_url) : navigate(`/checkout/success?order=${r.order_id}`)),
        onError: (e) => toast.error((e as Error).message),
      },
    )
  }
  const fmt = (n: number) => (cart ? money(n, cart.currency, cart.exponent) : '')

  return (
    <div className="relative isolate">
      <Backdrop variant="mosaic" seed={44} height={340} />
      <div className="relative page-width px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Your cart</h1>
          {cart?.lines.length ? (
            <Badge tone="primary">
              {cart.lines.length} {cart.lines.length === 1 ? 'course' : 'courses'}
            </Badge>
          ) : null}
        </div>
        {error ? (
          <ErrorState message={(error as Error).message} onRetry={() => void refetch()} />
        ) : isLoading || !cart ? (
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
            <div className="grid gap-3">
              <Skeleton className="h-36 rounded-lg" />
              <Skeleton className="h-36 rounded-lg" />
            </div>
            <Skeleton className="h-72 rounded-lg" />
          </div>
        ) : !cart.lines.length ? (
          <>
            <Card className="mt-6 animate-reveal">
              <EmptyState icon={<ShoppingCart />} title="Your cart is empty" body="Add a course from the catalogue and it will wait for you here." action={<Button onClick={() => navigate('/courses')}>Browse courses</Button>} />
            </Card>
            <h2 className="mt-10 mb-4 text-lg font-semibold">Popular with learners</h2>
            <CourseGrid courses={popular.data?.items} loading={popular.isLoading} count={4} />
          </>
        ) : (
          <div className={cn('mt-6 grid animate-reveal items-start gap-6 transition-opacity duration-200 lg:grid-cols-[1fr_360px]', isFetching && 'opacity-70')}>
            <section aria-label="Courses in your cart" className="min-w-0">
              <ul className="stagger grid gap-3">
                {cart.lines.map((l) => (
                  <li key={l.course.id}>
                    <CourseRow
                      course={l.course}
                      aside={
                        <div className="sm:text-right">
                          <p className="text-lg font-semibold tabular">{fmt(l.price_minor)}</p>
                          {l.price_minor < l.list_minor ? <p className="text-[13px] text-subtle line-through tabular">{fmt(l.list_minor)}</p> : null}
                        </div>
                      }
                      actions={
                        <>
                          <Button variant="link" size="sm" className="text-danger" onClick={() => remove.mutate(l.course.id, { onSuccess: () => toast.success(`Removed “${l.course.title}”`) })}>
                            <Trash2 /> Remove
                          </Button>
                          <Button
                            variant="link"
                            size="sm"
                            onClick={() =>
                              remove.mutate(l.course.id, {
                                onSuccess: () => wish.mutate(l.course.id, { onSuccess: () => toast.success('Moved to your wishlist') }),
                              })
                            }
                          >
                            <Heart /> Move to wishlist
                          </Button>
                        </>
                      }
                    />
                  </li>
                ))}
              </ul>
              <Button variant="link" className="mt-4" asChild>
                <Link to="/courses">
                  <ArrowLeft /> Continue shopping
                </Link>
              </Button>
            </section>

            <aside className="lg:sticky lg:top-24">
              <Card>
                <CardHeader title="Order summary" level={2} />
                <CardBody className="grid gap-5">
                  {/* the code first, so its effect shows in the totals right below it */}
                  <div>
                  {cart.coupon ? (
                    <div className="flex items-center justify-between gap-2 rounded-md bg-success-soft px-3 py-2 text-sm text-success">
                      <span className="inline-flex min-w-0 items-center gap-2 font-medium break-all">
                        <Tag className="size-4 shrink-0" /> {cart.coupon} applied
                      </span>
                      <Button variant="ghost" size="icon-sm" aria-label="Remove coupon" onClick={() => (setCoupon(undefined), setCode(''))}>
                        <X />
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={apply} className="flex gap-2">
                      <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Coupon code" aria-label="Coupon code" maxLength={40} aria-invalid={cart.coupon_error ? true : undefined} />
                      <Button type="submit" variant="secondary" disabled={!code.trim()}>
                        Apply
                      </Button>
                    </form>
                  )}
                  {cart.coupon_error ? (
                    <p role="alert" className="mt-2 text-[13px] text-danger">
                      {cart.coupon_error}
                    </p>
                  ) : null}
                  {cart.promotion ? (
                    <p className="mt-2 flex items-start gap-1.5 text-[13px] text-success">
                      <Tag className="mt-0.5 size-3.5 shrink-0" aria-hidden /> <span className="min-w-0">Offer applied: {cart.promotion}</span>
                    </p>
                  ) : null}
                  </div>

                  <dl className="grid gap-2 border-t border-border pt-5 text-sm">
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">Subtotal</dt>
                      <dd className="tabular">{fmt(cart.subtotal_minor)}</dd>
                    </div>
                    {cart.discount_minor ? (
                      <div className="flex justify-between gap-3 text-success">
                        <dt>Discount</dt>
                        <dd className="tabular">−{fmt(cart.discount_minor)}</dd>
                      </div>
                    ) : null}
                    <div className="mt-1 flex items-baseline justify-between gap-3">
                      <dt className="font-semibold">Total</dt>
                      <dd className="text-2xl font-bold tracking-tight tabular">{fmt(cart.total_minor)}</dd>
                    </div>
                  </dl>

                  {currencies && currencies.length > 1 ? (
                    <label className="flex items-center justify-between gap-3 text-sm text-muted">
                      Pay in
                      <NativeSelect value={cart.currency} onChange={(e) => void setCurrency(e.target.value)} className="h-9 w-32">
                        {currencies.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code}
                          </option>
                        ))}
                      </NativeSelect>
                    </label>
                  ) : null}

                  <div>
                    <Button size="lg" className="w-full" loading={checkout.isPending} disabled={isFetching} onClick={pay}>
                      <Lock /> {cart.total_minor ? `Pay ${fmt(cart.total_minor)}` : 'Enrol now'}
                    </Button>
                    <p className="mt-2 text-center text-xs text-muted">{cart.total_minor ? `Secure payment by Stripe. ${refundDays}-day refunds.` : 'These courses are free. No payment needed.'}</p>
                  </div>
                </CardBody>
              </Card>
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}
