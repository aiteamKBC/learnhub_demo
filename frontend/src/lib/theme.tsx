import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react'

import './theme-transition.css'

export type ThemeChoice = 'light' | 'dark' | 'system'

const KEY = 'theme'
const query = '(prefers-color-scheme: dark)'

function read(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

function subscribeSystem(onChange: () => void) {
  const m = window.matchMedia(query)
  m.addEventListener('change', onChange)
  return () => m.removeEventListener('change', onChange)
}
const systemDark = () => window.matchMedia(query).matches

const ThemeContext = createContext<{ choice: ThemeChoice; dark: boolean; setChoice: (c: ThemeChoice) => void }>({
  choice: 'system',
  dark: false,
  setChoice: () => {},
})

/** Light, dark or follow the computer. The choice is a per-browser convenience. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<ThemeChoice>(read)
  const system = useSyncExternalStore(subscribeSystem, systemDark, () => false)
  const dark = choice === 'dark' || (choice === 'system' && system)
  const mounted = useRef(false)
  const origin = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const root = document.documentElement
    let cancelled = false
    const apply = () => {
      if (cancelled) return
      root.classList.toggle('dark', dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--background').trim())
    }
    const firstRender = !mounted.current
    mounted.current = true

    if (firstRender || root.classList.contains('dark') === dark || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      apply()
      return
    }

    if (!document.startViewTransition) {
      root.classList.add('theme-fading')
      apply()
      const timer = window.setTimeout(() => root.classList.remove('theme-fading'), 450)
      return () => {
        window.clearTimeout(timer)
        root.classList.remove('theme-fading')
      }
    }

    const { x, y } = origin.current ?? { x: window.innerWidth / 2, y: 0 }
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
    root.style.setProperty('--theme-reveal-x', `${x}px`)
    root.style.setProperty('--theme-reveal-y', `${y}px`)
    root.style.setProperty('--theme-reveal-radius', `${Math.ceil(radius)}px`)
    // Include the header/sidebar in the same snapshot instead of their route morphs.
    root.classList.add('theme-transition')
    const transition = document.startViewTransition(apply)
    const cleanup = () => {
      root.classList.remove('theme-transition')
      root.style.removeProperty('--theme-reveal-x')
      root.style.removeProperty('--theme-reveal-y')
      root.style.removeProperty('--theme-reveal-radius')
    }
    void transition.finished.catch(() => {}).then(() => {
      if (!cancelled) cleanup()
    })
    return () => {
      cancelled = true
      transition.skipTransition()
      cleanup()
    }
  }, [dark])

  const setChoice = useCallback((c: ThemeChoice) => {
    const active = document.activeElement
    const menu = active?.closest('[role="menu"]')
    const trigger = document.getElementById(menu?.getAttribute('aria-labelledby') ?? '')
    const rect = (trigger ?? (active === document.body ? null : active))?.getBoundingClientRect()
    origin.current = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null
    try {
      localStorage.setItem(KEY, c)
    } catch {
      /* private mode: the choice lasts for this visit only */
    }
    setChoiceState(c)
  }, [])

  return <ThemeContext.Provider value={{ choice, dark, setChoice }}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export const useTheme = () => useContext(ThemeContext)
