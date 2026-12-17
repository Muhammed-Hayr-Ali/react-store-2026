"use client"

import { useSidebar } from "@/components/ui/sidebar"
import MenuButton from "@/components/shared/menu_button"

export function MobileMenuTrigger() {
  const { openMobile, setOpenMobile } = useSidebar()

  return (
    <MenuButton
      isOpen={openMobile}
      onClick={() => setOpenMobile(!openMobile)}
      className="md:hidden"
    />
  )
}