import { motion, useMotionValue, useSpring } from 'framer-motion'
import type { MouseEvent, PropsWithChildren, ReactNode } from 'react'

type MagneticButtonProps = PropsWithChildren<{
  href?: string
  icon?: ReactNode
  className?: string
  variant?: 'light' | 'ghost'
  onClick?: () => void
}>

export function MagneticButton({
  href,
  icon,
  className = '',
  variant = 'light',
  onClick,
  children,
}: MagneticButtonProps) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const springX = useSpring(x, { stiffness: 180, damping: 12 })
  const springY = useSpring(y, { stiffness: 180, damping: 12 })

  const handleMouseMove = (event: MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const offsetX = event.clientX - rect.left - rect.width / 2
    const offsetY = event.clientY - rect.top - rect.height / 2

    x.set(offsetX * 0.18)
    y.set(offsetY * 0.18)
  }

  const handleMouseLeave = () => {
    x.set(0)
    y.set(0)
  }

  const variantClassName =
    variant === 'ghost'
      ? 'border-white/18 bg-transparent text-white hover:bg-white hover:text-black'
      : 'border-white/15 bg-white text-black hover:bg-white/90'

  const sharedProps = {
    className: `inline-flex items-center gap-3 rounded-full border px-5 py-3 text-sm font-medium tracking-[0.2em] uppercase transition-colors duration-300 ${variantClassName} ${className}`,
    onMouseMove: handleMouseMove,
    onMouseLeave: handleMouseLeave,
    onClick,
    style: { x: springX, y: springY },
  }

  if (href) {
    return (
      <motion.a href={href} {...sharedProps}>
        <span className={variant === 'ghost' ? 'text-inherit' : 'text-black'}>{children}</span>
        {icon}
      </motion.a>
    )
  }

  return (
    <motion.button type="button" {...sharedProps}>
      <span className={variant === 'ghost' ? 'text-inherit' : 'text-black'}>{children}</span>
      {icon}
    </motion.button>
  )
}
