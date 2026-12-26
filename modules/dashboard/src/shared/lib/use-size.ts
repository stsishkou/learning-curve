import { useEffect, useState, type RefObject } from 'react'

export interface Size {
  width: number
  height: number
}

/** The element's size in px, so a chart is drawn at its real size and its text is never stretched. */
export function useSize(ref: RefObject<HTMLElement | null>): Size {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 })
  useEffect(() => {
    const element = ref.current
    if (!element) return undefined
    const observer = new ResizeObserver((entries) => {
      for (const { contentRect } of entries) {
        const next = { width: Math.round(contentRect.width), height: Math.round(contentRect.height) }
        setSize((was) => (was.width === next.width && was.height === next.height ? was : next))
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return size
}

export const useWidth = (ref: RefObject<HTMLElement | null>): number => useSize(ref).width
