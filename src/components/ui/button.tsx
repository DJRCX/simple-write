import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] border border-transparent bg-clip-padding text-[13px] font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-[var(--ag-border-focus)] focus-visible:ring-2 focus-visible:ring-[var(--ag-border-focus)] active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--ag-bg-cta-primary)] text-[var(--ag-text-on-cta)] hover:opacity-90",
        outline:
          "border-[var(--ag-border-control)] bg-[var(--ag-bg-control-subtle)] text-[var(--ag-text-primary)] hover:bg-[var(--ag-bg-control)] aria-expanded:bg-[var(--ag-bg-control)]",
        secondary:
          "border-[var(--ag-border-control)] bg-[var(--ag-bg-control)] text-[var(--ag-text-primary)] shadow-[inset_0_1px_0_0_var(--ag-highlight-bevel-top),0_1px_2px_0_rgba(0,0,0,0.08)] hover:brightness-[0.98] dark:hover:brightness-110 aria-expanded:bg-[var(--ag-bg-control)]",
        ghost:
          "text-[var(--ag-text-secondary)] hover:bg-[var(--ag-bg-control-subtle)] hover:text-[var(--ag-text-primary)] aria-expanded:bg-[var(--ag-bg-control-subtle)] aria-expanded:text-[var(--ag-text-primary)]",
        destructive:
          "bg-[var(--ag-status-error-bg)] text-[var(--ag-status-error-fg)] hover:brightness-95 dark:hover:brightness-110 focus-visible:border-[var(--ag-status-error-fg)]/40 focus-visible:ring-[var(--ag-status-error-fg)]/20",
        link: "text-[var(--ag-accent-primary)] underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-[38px] gap-2 px-3.5 has-data-[icon=inline-end]:pr-3.5 has-data-[icon=inline-start]:pl-3.5",
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-[8px] px-2.5 text-[12px] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        icon: "size-[38px]",
        "icon-xs":
          "size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7 rounded-[8px] in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
