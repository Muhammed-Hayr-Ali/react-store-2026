"use client"

/**
 * Entry point. Owns the POS state and hands it to the layout that matches the
 * screen width. State stays here, so it survives switching between layouts.
 */
import { DesktopPos } from "./desktop/desktop-pos"
import { MobilePos } from "./mobile/mobile-pos"
import { useIsDesktop } from "./shared/hooks"
import {
  usePosController,
  type POSScreenProps,
} from "./shared/use-pos-controller"

export default function POSScreen(props: POSScreenProps): React.JSX.Element {
  const isDesktop = useIsDesktop()
  const pos = usePosController(props)

  if (isDesktop === null) {
    return <div aria-busy="true" className="h-dvh bg-background" />
  }

  return isDesktop ? <DesktopPos pos={pos} /> : <MobilePos pos={pos} />
}
