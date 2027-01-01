"use client"

import { MobilePos } from "./mobile/mobile-pos"
import { useIsDesktop } from "./shared/hooks"
import {
  usePosController,
  type POSScreenProps,
} from "./shared/use-pos-controller"
import type { PosDailySummaryPayload } from "@/lib/actions/pos/ledger-types"
import type { PosShiftCloseRecord } from "@/lib/actions/pos/shift-types"

export interface POSScreenWithShiftProps extends POSScreenProps {
  initialShiftSummary?: PosDailySummaryPayload | null
  initialShiftHistory?: PosShiftCloseRecord[]
}

export default function POSScreen({
  initialShiftSummary = null,
  initialShiftHistory = [],
  ...props
}: POSScreenWithShiftProps): React.JSX.Element {
  const isDesktop = useIsDesktop()
  const pos = usePosController(props)

  if (isDesktop === null) {
    return <div aria-busy="true" className="h-dvh bg-background" />
  }

  return isDesktop ? (
    <div>POS</div>
  ) : (
    <MobilePos
      pos={pos}
      initialShiftSummary={initialShiftSummary}
      initialShiftHistory={initialShiftHistory}
    />
  )
}
