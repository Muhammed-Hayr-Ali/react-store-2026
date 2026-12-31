import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react"

const LONG_PRESS_MS = 500
/** حركة أكبر من هذه تعني أن المستخدم يمرر القائمة لا يضغط مطولاً. */
const MOVE_TOLERANCE_PX = 10

export function useLongPress(onLongPress: () => void, onPress: () => void) {
  const timer = useRef<number | undefined>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)

  const cancel = () => {
    window.clearTimeout(timer.current)
    start.current = null
  }

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const fire = () => {
    cancel()
    if (fired.current) return
    fired.current = true
    onLongPress()
  }

  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0) return
      cancel()
      fired.current = false
      start.current = { x: event.clientX, y: event.clientY }
      timer.current = window.setTimeout(fire, LONG_PRESS_MS)
    },
    onPointerMove: (event: PointerEvent) => {
      if (!start.current) return
      const dx = event.clientX - start.current.x
      const dy = event.clientY - start.current.y
      if (Math.hypot(dx, dy) > MOVE_TOLERANCE_PX) cancel()
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onKeyDown: () => {
      fired.current = false
    },
    // أندرويد يطلق هذا الحدث عند الضغط المطول، والحاسوب عند الزر الأيمن
    onContextMenu: (event: MouseEvent) => {
      event.preventDefault()
      fire()
    },
    onClick: () => {
      if (fired.current) {
        fired.current = false
        return
      }
      onPress()
    },
  }
}
