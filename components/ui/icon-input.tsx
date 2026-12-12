import * as React from "react"
import { cn } from "@/lib/utils"

export interface IconInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  prefixIcon?: React.ReactNode
  suffixIcon?: React.ReactNode
}

const IconInput = React.forwardRef<HTMLInputElement, IconInputProps>(
  ({ className, type, prefixIcon, suffixIcon, dir, ...props }, ref) => {
    return (
      <div className="relative w-full">
        <input
          type={type}
          dir={dir}
          data-slot="input"
          className={cn(
            "h-7 w-full min-w-0 rounded-md border border-input bg-input/20 px-2 py-0.5 text-sm transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-xs/relaxed file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 md:text-xs/relaxed dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",

            // الحفاظ على تطابق الحشوة مع موضع الأيقونة حتى لو كان dir="ltr" داخل واجهة RTL
            dir === "ltr"
              ? cn(
                  prefixIcon ? "rtl:pe-9 ltr:ps-9" : "rtl:pe-3 ltr:ps-3",
                  suffixIcon ? "rtl:ps-9 ltr:pe-9" : "rtl:ps-3 ltr:pe-3",
                  "rtl:text-right"
                )
              : cn(
                  prefixIcon ? "ps-9" : "ps-3",
                  suffixIcon ? "pe-9" : "pe-3"
                ),

            className
          )}
          ref={ref}
          {...props}
        />

        {prefixIcon && (
          <div className="pointer-events-none absolute inset-y-0 inset-s-0 flex items-center justify-center ps-3 text-muted-foreground">
            {prefixIcon}
          </div>
        )}

        {suffixIcon && (
          <div className="absolute inset-y-0 inset-e-0 flex items-center justify-center pe-3 text-muted-foreground">
            {suffixIcon}
          </div>
        )}
      </div>
    )
  }
)

IconInput.displayName = "IconInput"

export { IconInput }