import { Toggle as TogglePrimitive } from "@base-ui/react/toggle"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const toggleVariants = cva(
  "group/toggle inline-flex items-center justify-center gap-1 rounded-[8px] text-[12px] font-medium whitespace-nowrap transition-all outline-none hover:text-[var(--ag-text-primary)] focus-visible:border-[var(--ag-border-focus)] focus-visible:ring-2 focus-visible:ring-[var(--ag-border-focus)] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 aria-pressed:bg-[var(--ag-bg-segmented-active)] aria-pressed:text-[var(--ag-text-primary)] aria-pressed:shadow-[inset_0_1px_0_0_var(--ag-highlight-bevel-soft),0_1px_3px_0_rgba(0,0,0,0.05)] aria-pressed:border aria-pressed:border-[var(--ag-border-control)] data-[state=on]:bg-[var(--ag-bg-segmented-active)] data-[state=on]:text-[var(--ag-text-primary)] data-[state=on]:shadow-[inset_0_1px_0_0_var(--ag-highlight-bevel-soft),0_1px_3px_0_rgba(0,0,0,0.05)] data-[state=on]:border data-[state=on]:border-[var(--ag-border-control)] dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-transparent text-[var(--ag-text-secondary)]",
        outline:
          "border border-[var(--ag-border-control)] bg-transparent text-[var(--ag-text-secondary)] hover:bg-[var(--ag-bg-control-subtle)]",
      },
      size: {
        default:
          "h-8 min-w-8 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        sm: "h-[28px] min-w-7 rounded-[8px] px-3 text-[12px] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 min-w-9 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Toggle({
  className,
  variant = "default",
  size = "default",
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Toggle, toggleVariants }
