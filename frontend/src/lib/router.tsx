/**
 * Link, NavLink and useNavigate with page transitions switched on everywhere.
 * React Router wraps each navigation in document.startViewTransition(), so the browser
 * cross-fades / morphs between the two pages (see the "Motion" section of index.css).
 * Browsers without View Transitions simply switch pages instantly.
 *
 * Links also load the page they point to early: after a short pause on hover (so sweeping
 * across a menu loads nothing), at once on keyboard focus, and on a touch that stays put
 * (a finger scrolling past cards loads nothing). See lib/preload.ts.
 */
import { type FocusEvent, forwardRef, type MouseEvent, type TouchEvent, useCallback, useEffect, useRef } from 'react'
import {
  Link as RRLink,
  type LinkProps,
  NavLink as RRNavLink,
  type NavigateOptions,
  type NavLinkProps,
  type To,
  useNavigate as useRRNavigate,
  useResolvedPath,
} from 'react-router-dom'

import { preloadPath } from './preload'

type Intent = Pick<LinkProps, 'onMouseEnter' | 'onMouseLeave' | 'onFocus' | 'onTouchStart' | 'onTouchMove'>

function usePreloadIntent(to: To, props: Intent & { target?: string; reloadDocument?: boolean }): Intent {
  const { pathname } = useResolvedPath(to)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // a new tab or a full reload starts from scratch: nothing to warm here
  const skip = !!props.reloadDocument || (!!props.target && props.target !== '_self')
  const now = () => {
    if (!skip) preloadPath(pathname)
  }
  const soon = () => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(now, 80)
  }
  const cancel = () => window.clearTimeout(timer.current)
  return {
    onMouseEnter: (e: MouseEvent<HTMLAnchorElement>) => {
      props.onMouseEnter?.(e)
      soon()
    },
    onMouseLeave: (e: MouseEvent<HTMLAnchorElement>) => {
      props.onMouseLeave?.(e)
      cancel()
    },
    onFocus: (e: FocusEvent<HTMLAnchorElement>) => {
      props.onFocus?.(e)
      now()
    },
    onTouchStart: (e: TouchEvent<HTMLAnchorElement>) => {
      props.onTouchStart?.(e)
      soon()
    },
    onTouchMove: (e: TouchEvent<HTMLAnchorElement>) => {
      props.onTouchMove?.(e)
      cancel()
    },
  }
}

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(props, ref) {
  const intent = usePreloadIntent(props.to, props)
  return <RRLink ref={ref} viewTransition {...props} {...intent} />
})

export const NavLink = forwardRef<HTMLAnchorElement, NavLinkProps>(function NavLink(props, ref) {
  const intent = usePreloadIntent(props.to, props)
  return <RRNavLink ref={ref} viewTransition {...props} {...intent} />
})

// eslint-disable-next-line react/only-export-components
export function useNavigate() {
  const navigate = useRRNavigate()
  return useCallback(
    (to: To | number, options?: NavigateOptions) => (typeof to === 'number' ? navigate(to) : navigate(to, { viewTransition: true, ...options })),
    [navigate],
  )
}
