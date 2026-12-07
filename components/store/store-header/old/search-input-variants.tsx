import { cva } from "class-variance-authority"

// text-base على الجوال: أي خط أصغر من 16px يجعل iOS يكبّر الصفحة عند التركيز
export const searchInputVariants = cva(
  "w-full appearance-none rounded-xl border border-border/80 text-base font-normal transition-all outline-none placeholder:text-muted-foreground focus:border-primary/50 focus:bg-background focus:ring-2 focus:ring-primary/15 md:text-[13px] [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden",
  {
    variants: {
      variant: {
        default: "h-11 bg-muted/40 ps-4 pe-18",
        compact: "h-10 bg-muted/40 ps-3.5 pe-18",
        sticky: "h-10 bg-background ps-3.5 pe-18",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)
