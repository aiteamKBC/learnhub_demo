import { useLayoutEffect, useRef, useState } from 'react'

/** Cut the foreground out of the artwork, leaving decoration only in empty space. */
export function useBackdropClearance(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [mask, setMask] = useState('linear-gradient(transparent, transparent)')

  useLayoutEffect(() => {
    const backdrop = ref.current
    const container = backdrop?.parentElement
    if (!enabled || !backdrop || !container) return

    let frame = 0
    let disposed = false
    const update = () => {
      frame = 0
      const bounds = backdrop.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return

      const holes: string[] = []
      const clear = (rect: DOMRect) => {
        const gap = 32
        if (!rect.width || !rect.height || rect.right + gap < bounds.left || rect.left - gap > bounds.right || rect.bottom + gap < bounds.top || rect.top - gap > bounds.bottom) return
        const x = Math.max(0, rect.left - bounds.left - gap)
        const y = Math.max(0, rect.top - bounds.top - gap)
        const right = Math.min(bounds.width, rect.right - bounds.left + gap)
        const bottom = Math.min(bounds.height, rect.bottom - bounds.top + gap)
        holes.push(`<rect x="${x}" y="${y}" width="${right - x}" height="${bottom - y}" rx="12" fill="black"/>`)
      }

      // Text ranges follow wrapped lines instead of hiding entire full-width blocks.
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          return node.textContent?.trim() && !backdrop.contains(node) && !node.parentElement?.closest('[aria-hidden="true"], script, style')
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_REJECT
        },
      })
      const range = document.createRange()
      while (walker.nextNode()) {
        range.selectNodeContents(walker.currentNode)
        for (const rect of range.getClientRects()) clear(rect)
      }
      // Keep the complete icon/control clear, including its padding and focus ring.
      for (const element of container.querySelectorAll('nav, button, a, input, textarea, select, svg, img, video, [data-backdrop-clear]')) {
        if (!backdrop.contains(element)) clear(element.getBoundingClientRect())
      }

      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${bounds.width}" height="${bounds.height}" viewBox="0 0 ${bounds.width} ${bounds.height}"><defs><filter id="soft" filterUnits="userSpaceOnUse" x="-64" y="-64" width="${bounds.width + 128}" height="${bounds.height + 128}"><feGaussianBlur stdDeviation="8"/></filter><mask id="clear" maskUnits="userSpaceOnUse"><rect width="100%" height="100%" fill="white"/><g filter="url(#soft)">${holes.join('')}</g></mask></defs><rect width="100%" height="100%" fill="white" mask="url(#clear)"/></svg>`
      setMask(`url("data:image/svg+xml,${encodeURIComponent(svg)}")`)
    }
    const schedule = () => {
      if (!disposed && !frame) frame = requestAnimationFrame(update)
    }

    const resize = new ResizeObserver(schedule)
    resize.observe(container)
    for (const child of container.children) {
      if (child !== backdrop) resize.observe(child)
    }
    const mutations = new MutationObserver((records) => {
      if (records.some((record) => !backdrop.contains(record.target))) schedule()
    })
    mutations.observe(container, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] })
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, true)
    container.addEventListener('animationend', schedule, true)
    container.addEventListener('transitionend', schedule, true)
    void document.fonts.ready.then(schedule)
    update()

    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      resize.disconnect()
      mutations.disconnect()
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule, true)
      container.removeEventListener('animationend', schedule, true)
      container.removeEventListener('transitionend', schedule, true)
    }
  }, [enabled])

  return { ref, mask: enabled ? mask : undefined }
}
