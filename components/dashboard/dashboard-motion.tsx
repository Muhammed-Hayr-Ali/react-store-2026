"use client"

/**
 * @file components/dashboard/dashboard-motion.tsx
 * @role Reusable Motion (motion.dev) animation primitives for dashboard KPI cards, staggered lists, and animated numeric counters.
 */

import * as React from "react"
import {
  motion,
  useMotionValue,
  useTransform,
  animate,
  type Variants,
} from "motion/react"

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
}

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.35,
      ease: [0.22, 1, 0.36, 1],
    },
  },
}

export function MotionStaggerGroup({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function MotionCard({
  children,
  className,
  interactive = false,
}: {
  children: React.ReactNode
  className?: string
  interactive?: boolean
}) {
  return (
    <motion.div
      variants={itemVariants}
      whileHover={
        interactive
          ? { y: -2, transition: { duration: 0.18, ease: "easeOut" } }
          : undefined
      }
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function AnimatedNumber({
  value,
  locale = "ar",
}: {
  value: number
  locale?: string
}) {
  const count = useMotionValue(0)
  const rounded = useTransform(count, (latest) =>
    Math.round(latest).toLocaleString(locale === "ar" ? "ar-SY" : "en-US")
  )

  React.useEffect(() => {
    const controls = animate(count, value, {
      duration: 0.75,
      ease: [0.22, 1, 0.36, 1],
    })
    return () => controls.stop()
  }, [count, value])

  return <motion.span>{rounded}</motion.span>
}