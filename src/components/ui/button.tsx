import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const styles = cva(
  "btn inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-medium",
  {
    variants: {
      tone: {
        primary: "bg-navy text-white",
        quiet: "border border-line bg-surface text-ink",
        danger: "bg-off-bg text-off-track",
      },
    },
    defaultVariants: { tone: "primary" },
  },
);

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof styles> {
  asChild?: boolean;
}

export function Button({ asChild, tone, className, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(styles({ tone }), className)} {...props} />;
}
