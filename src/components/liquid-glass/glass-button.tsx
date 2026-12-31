import { Button } from '@ui-sdk/react/button'
import { Children, cloneElement, type ComponentProps, type ReactElement, type ReactNode } from 'react'

import type { GlassTempo } from './engine'
import { GlassLayer, GlassSwap, type GlassMaterial } from './glass-layer'

export type GlassButtonSize = 'sm' | 'md' | 'lg' | 'xl'

export type GlassButtonProps = {
  children?: ReactNode
  /** Glass look. Default `clear`. */
  material?: GlassMaterial
  size?: GlassButtonSize
  /** An icon element (e.g. a Hugeicons icon). */
  icon?: ReactNode
  iconPosition?: 'start' | 'end'
  /** Clear glass: how much tint covers the backdrop (0–1). */
  tint?: number
  /** Hold and drag: the button follows the pointer a little way, stretches along the pull and swings back when let go. Default `true`. */
  pull?: boolean
  /** Render the glass on the single child element (e.g. a router `<Link>`) instead of a `<button>`. */
  asChild?: boolean
  /** `quick`: a label or an icon that changes comes in over 250 ms instead of about 400 (Emil Kowalski's timings). Default: the page's tempo (`setGlassTempo`), else `default`. */
  tempo?: GlassTempo
  className?: string
} & Omit<ComponentProps<typeof Button>, 'children' | 'className' | 'render'>

const sizes: Record<GlassButtonSize, string> = {
  sm: 'h-8 text-[13px] [&_svg]:size-3.5',
  md: 'h-10 text-sm [&_svg]:size-4',
  lg: 'h-12 text-[15px] [&_svg]:size-[18px]',
  xl: 'h-16 text-lg [&_svg]:size-5',
}

// Optical spacing for intrinsic-width pills only. The existing text inset R
// covers πR/4 of flat space plus the (1 − π/4)R lost to the cap. On the
// icon edge use R − iconWidth/2 so the icon sits at the cap center.
// Precomputed rem values also work in browsers without CSS math constants.
const spacing = {
  sm: { normal: 'gap-1.5 px-4', start: 'ps-[0.5625rem] pe-4', end: 'ps-4 pe-[0.5625rem]', gap: 'gap-2 supports-[width:1cap]:gap-[max(0.5625rem,calc(0.7854rem_-_(1lh_-_1cap)/2))]' },
  md: { normal: 'gap-2 px-5', start: 'ps-3 pe-5', end: 'ps-5 pe-3', gap: 'gap-2 supports-[width:1cap]:gap-[max(0.75rem,calc(0.98175rem_-_(1lh_-_1cap)/2))]' },
  lg: { normal: 'gap-2 px-6', start: 'ps-[0.9375rem] pe-6', end: 'ps-6 pe-[0.9375rem]', gap: 'gap-2 supports-[width:1cap]:gap-[max(0.9375rem,calc(1.1781rem_-_(1lh_-_1cap)/2))]' },
  xl: { normal: 'gap-2.5 px-8', start: 'ps-[1.375rem] pe-8', end: 'ps-8 pe-[1.375rem]', gap: 'gap-2 supports-[width:1cap]:gap-[max(1.375rem,calc(1.5708rem_-_(1lh_-_1cap)/2))]' },
}

// The look before the glass draws (first paint, and the permanent look without WebGL2).
const fallback: Record<GlassMaterial, string> = {
  // Text follows the glass's own tone once it draws, so it reads on any backdrop.
  clear:
    'border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
  tinted: '',
}

export function GlassButton({
  children,
  material = 'clear',
  size = 'md',
  icon,
  iconPosition = 'end',
  tint,
  pull = true,
  asChild = false,
  tempo,
  className = '',
  type = 'button',
  ...rest
}: GlassButtonProps) {
  // A pill unless you bring your own corners: any `rounded-*` class replaces `rounded-full`
  // (the stylesheet's order, not the class order, would otherwise decide which one wins).
  const own = asChild ? `${(Children.only(children) as ReactElement<{ className?: string }>).props.className ?? ''} ${className}` : className
  const corners = /(^|\s)!?rounded-/.test(own) ? '' : 'rounded-full'
  const autoPill = corners && material === 'tinted' && icon && !asChild && typeof children === 'string'
    && !/(?:^|[\s:])!?(?:p[xyserltb]?|size|w|h|flex|gap|rounded|border|min-w|max-w)-/.test(own)
  const inset = spacing[size]
  const padding = autoPill ? inset[iconPosition] + ' ' + inset.gap : inset.normal
  const classes = `inline-flex shrink-0 cursor-pointer items-center justify-center ${corners} font-semibold whitespace-nowrap select-none outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40 [&_svg]:shrink-0 ${sizes[size]} ${padding} ${fallback[material]}`
  // The glass layer must be the host's first child.
  const content = (label: ReactNode) => (
    <>
      <GlassLayer material={material} tint={tint} pull={pull} />
      {/* A label or an icon that changes comes in out of a blur, as in every glass button (GlassSwap). */}
      {icon && iconPosition === 'start' && <GlassSwap>{icon}</GlassSwap>}
      <GlassSwap>{label}</GlassSwap>
      {icon && iconPosition === 'end' && <GlassSwap>{icon}</GlassSwap>}
    </>
  )
  if (asChild) {
    const child = Children.only(children) as ReactElement<{ className?: string; children?: ReactNode }>
    return cloneElement(
      child,
      { ...rest, 'data-glass-host': '', 'data-glass-tempo': tempo, className: `${classes} ${child.props.className ?? ''} ${className}` } as Record<string, unknown>,
      content(child.props.children),
    )
  }
  return (
    <Button data-glass-host="" data-glass-tempo={tempo} type={type} className={`${classes} ${className}`} {...rest}>
      {content(children)}
    </Button>
  )
}

export default GlassButton
