import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap select-none",
    "font-medium tracking-tight",
    "border-2 border-foreground",
    "transition-[transform,box-shadow,background-color,color] duration-150 ease-out",
    "shadow-[0_4px_0_0_var(--color-foreground)]",
    "hover:translate-y-[2px] hover:shadow-[0_2px_0_0_var(--color-foreground)]",
    "active:translate-y-[4px] active:shadow-[0_0_0_0_var(--color-foreground)]",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50 disabled:translate-y-0 disabled:shadow-[0_4px_0_0_var(--color-foreground)]",
  ].join(" "),
  {
    variants: {
      variant: {
        primary: "bg-foreground text-background hover:bg-foreground/95",
        accent: "bg-accent text-accent-foreground hover:bg-accent/90",
        secondary: "bg-card text-foreground hover:bg-muted",
        outline: "bg-transparent text-foreground hover:bg-muted",
        ghost:
          "border-transparent shadow-none hover:bg-muted hover:translate-y-0 hover:shadow-none active:translate-y-0 active:shadow-none",
        destructive:
          "bg-destructive text-destructive-foreground border-destructive shadow-[0_4px_0_0_var(--color-foreground)] hover:bg-destructive/90",
        gold: "bg-accent text-accent-foreground hover:bg-accent/90",
        link:
          "border-transparent shadow-none text-foreground underline-offset-4 hover:underline hover:translate-y-0 hover:shadow-none active:translate-y-0 active:shadow-none",
      },
      size: {
        sm: "h-9 px-4 text-xs rounded-xl",
        md: "h-11 px-5 text-sm rounded-2xl",
        lg: "h-14 px-7 text-base rounded-[1.25rem]",
        icon: "h-11 w-11 rounded-2xl",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
