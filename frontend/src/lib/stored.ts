import { useCallback, useState } from 'react'

/** A small per-browser preference (a folded menu group, the icon-only sidebar). Storage can
 * be missing or blocked (private windows, previews): then it simply isn't remembered. */
export function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function writeStored(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* not remembered: fine */
  }
}

export function useStored<T>(key: string, fallback: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => readStored(key, fallback))
  const update = useCallback(
    (v: T) => {
      setValue(v)
      writeStored(key, v)
    },
    [key],
  )
  return [value, update]
}
