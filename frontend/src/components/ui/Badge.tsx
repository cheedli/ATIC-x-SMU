import { cva, type VariantProps } from "class-variance-authority";
import { type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border-2 border-foreground px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] leading-none",
  {
    variants: {
      variant: {
        default: "bg-card text-foreground",
        accent: "bg-accent text-accent-foreground",
        dark: "bg-foreground text-background",
        success: "bg-accent text-accent-foreground",
        warning: "bg-card text-foreground",
        destructive:
          "bg-destructive text-destructive-foreground border-destructive",
        info: "bg-card text-foreground",
        gold: "bg-accent text-accent-foreground",
        outline: "bg-transparent text-foreground",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
