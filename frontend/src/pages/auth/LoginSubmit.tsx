import { ArrowRight, Check } from 'lucide-react'
import { type PointerEvent, useState } from 'react'

import { Button } from '@/components/ui/button'

/** A small pointer-only nod to the reference. Native form submission always works. */
export function LoginSubmit({ ready, loading }: { ready: boolean; loading: boolean }) {
  const [offset, setOffset] = useState(0)
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const button = event.currentTarget.querySelector('button')
    if (ready || loading || event.pointerType !== 'mouse' || document.activeElement === button ||
      !window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return
    const rail = event.currentTarget.getBoundingClientRect()
    const target = button?.getBoundingClientRect()
    if (!target || Math.abs(event.clientX - (target.left + target.width / 2)) > target.width / 2 + 24) return
    const travel = Math.max(0, (rail.width - target.width) / 2 - 12)
    setOffset(event.clientX < rail.left + rail.width / 2 ? travel : -travel)
  }
  return (
    <div className="login-action">
      <div className="login-button-track" data-ready={ready || undefined} onPointerMove={move} onPointerLeave={() => setOffset(0)}>
        <span className="login-button-slot" aria-hidden />
        <Button type="submit" size="lg" loading={loading} className="login-submit"
          style={{ transform: `translateX(${ready || loading ? 0 : offset}px) rotate(${ready || loading ? 0 : offset === 0 ? 0 : offset > 0 ? 3 : -3}deg)` }}
          onFocus={() => setOffset(0)}>
          Log in <ArrowRight aria-hidden />
        </Button>
      </div>
      <p className="login-action-hint">
        {ready ? <><Check aria-hidden /> Ready when you are.</> : <><span className="login-pointer-hint">Fill in both fields to bring the button home.</span><span className="login-touch-hint">Enter your details to continue.</span></>}
      </p>
    </div>
  )
}
