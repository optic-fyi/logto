import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

/**
 * optic.fyi button recipe: a 1px-bordered pill that confirms presses with a subtle scale.
 * `default` is the solid ink (cream in dark) call to action; tone variants are soft tints with
 * their readable ink; `outline` is a hairline pill whose border takes the text colour on hover.
 */
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-1.5 border text-sm font-semibold tracking-[-0.01em] whitespace-nowrap transition-[transform,background-color,border-color,box-shadow,color] duration-150 ease-[cubic-bezier(.23,1,.32,1)] outline-none select-none focus-visible:ring-4 focus-visible:ring-ring/40 active:scale-[.97] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none aria-invalid:border-destructive-deep aria-invalid:ring-4 aria-invalid:ring-destructive-deep/25 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "border-primary bg-primary text-primary-foreground",
        secondary:
          "border-line bg-secondary text-secondary-foreground hover:border-line-2 hover:bg-accent",
        sky: "border-transparent bg-sky text-sky-foreground hover:bg-sky-deep/25",
        mint: "border-transparent bg-mint text-mint-foreground hover:bg-mint-deep/25",
        coral: "border-transparent bg-coral text-coral-foreground hover:bg-coral-deep/25",
        lavender:
          "border-transparent bg-lavender text-lavender-foreground hover:bg-lavender-deep/25",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive-deep/25",
        outline:
          "border-line bg-transparent text-foreground hover:border-current",
        ghost:
          "border-line bg-transparent text-muted-foreground hover:bg-card hover:text-foreground",
        link: "border-transparent bg-transparent text-foreground underline-offset-4 hover:translate-y-0 hover:underline",
      },
      size: {
        default: "h-10 px-4.5",
        xs: "h-7 gap-1 px-2.5 text-xs has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8.5 gap-1 px-3.5 text-[0.8rem] has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-12 gap-2 px-6 text-[0.95rem]",
        icon: "size-10",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8.5",
        "icon-lg": "size-12",
      },
      shape: {
        pill: "rounded-full",
        rounded: "rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
      shape: "pill",
    },
  }
)

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }

/**
 * Renders a hairline pill button; pass `asChild` to style a custom element (e.g. a link) instead.
 * Variant, size and shape are mirrored onto `data-*` attributes for group styling.
 */
function Button({
  className,
  variant = "default",
  size = "default",
  shape = "pill",
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button"
  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      data-shape={shape}
      className={cn(buttonVariants({ variant, size, shape, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
