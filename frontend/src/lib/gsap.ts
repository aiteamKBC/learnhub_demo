import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useRef } from 'react'

gsap.registerPlugin(useGSAP, ScrollTrigger)

type RevealOptions = {
  ready?: boolean
  immediate?: boolean
  selector?: string
  contentKey?: unknown
}

/** Scoped entrances, reverted on unmount, data changes and motion preference changes. */
export function useReveal<T extends HTMLElement>({ ready = true, immediate = false, selector = ':scope > *', contentKey }: RevealOptions = {}) {
  const ref = useRef<T>(null)

  useGSAP(() => {
    const root = ref.current
    if (!ready || !root) return

    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      // Leave items above a restored scroll position alone.
      const targets = Array.from(root.querySelectorAll<HTMLElement>(selector))
        .filter((target) => target.getBoundingClientRect().bottom > 0)
      const animations = targets.map((target, index) => gsap.fromTo(target,
        { opacity: 0, y: immediate ? 28 : 20 },
        {
          opacity: 1,
          y: 0,
          duration: immediate ? 0.75 : 0.6,
          delay: immediate ? index * 0.09 : (index % 4) * 0.06,
          ease: 'power3.out',
          clearProps: 'opacity,transform',
          ...(immediate ? {} : {
            scrollTrigger: {
              trigger: target,
              start: 'top 94%',
              once: true,
              fastScrollEnd: true,
            },
          }),
        },
      ))

      // Keyboard navigation must never land on a transparent control.
      const finish = () => animations.forEach((animation) => {
        animation.progress(1)
        animation.scrollTrigger?.kill()
      })
      root.addEventListener('focusin', finish)
      return () => root.removeEventListener('focusin', finish)
    }, root)

    return () => media.revert()
  }, { scope: ref, dependencies: [ready, immediate, selector, contentKey], revertOnUpdate: true })

  return ref
}
