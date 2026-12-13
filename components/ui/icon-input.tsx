import * as React from "react"
import { cn } from "@/lib/utils"

export interface IconInputProps extends React.ComponentProps<"input"> {
  prefixIcon?: React.ReactNode
  suffixIcon?: React.ReactNode
}

function IconInput({
  className,
  type,
  prefixIcon,
  suffixIcon,
  dir,
  ref,
  ...props
}: IconInputProps) {
  return (
    <div className="relative w-full">
      <input
        ref={ref}
        type={type}
        dir={dir}
        data-slot="input"
        className={cn(
          "h-9 w-full min-w-0 rounded-3xl border border-transparent bg-input/50 px-3 py-1 text-base transition-[color,box-shadow,background-color] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",

          // الحفاظ على تطابق الحشوة مع موضع الأيقونة حتى لو كان dir="ltr" داخل واجهة RTL
          dir === "ltr"
            ? cn(
                prefixIcon ? "rtl:pe-10 ltr:ps-10" : "rtl:pe-3.5 ltr:ps-3.5",
                suffixIcon ? "rtl:ps-10 ltr:pe-10" : "rtl:ps-3.5 ltr:pe-3.5",
                "rtl:text-right"
              )
            : cn(
                prefixIcon ? "ps-10" : "ps-3.5",
                suffixIcon ? "pe-10" : "pe-3.5"
              ),

          className
        )}
        {...props}
      />

      {prefixIcon && (
        <div className="pointer-events-none absolute inset-y-0 inset-s-0 flex items-center justify-center ps-3.5 text-muted-foreground">
          {prefixIcon}
        </div>
      )}

      {suffixIcon && (
        <div className="absolute inset-y-0 inset-e-0 flex items-center justify-center pe-3.5 text-muted-foreground">
          {suffixIcon}
        </div>
      )}
    </div>
  )
}

export { IconInput }