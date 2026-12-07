import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const badgeVariants = cva(
  "group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-[4px] border border-[var(--ag-border-subtle)] bg-[var(--ag-bg-code)] px-2 py-0.5 font-mono text-[12px] font-normal tracking-[-0.1px] text-[var(--ag-text-code)] whitespace-nowrap transition-all focus-visible:border-[var(--ag-border-focus)] focus-visible:ring-2 focus-visible:ring-[var(--ag-border-focus)] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-[var(--ag-bg-code)] text-[var(--ag-text-code)]",
        secondary:
          "border-[var(--ag-border-default)] bg-[var(--ag-bg-control)] font-sans text-[var(--ag-text-secondary)]",
        destructive:
          "border-transparent bg-[var(--ag-status-error-bg)] font-sans text-[var(--ag-status-error-fg)]",
        outline:
          "border-[var(--ag-border-default)] bg-transparent font-sans text-[var(--ag-text-primary)]",
        ghost:
          "border-transparent bg-transparent font-sans hover:bg-[var(--ag-bg-control-subtle)] hover:text-[var(--ag-text-muted)]",
        link: "border-transparent bg-transparent font-sans text-[var(--ag-accent-primary)] underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
