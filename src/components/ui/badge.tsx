import type { ComponentProps } from "react";
import type { VariantProps } from "class-variance-authority";
import { badgeVariants } from "@/theme";
import { cn } from "@/lib/utils";

type BadgeProps = ComponentProps<"span"> & VariantProps<typeof badgeVariants>;

export function Badge({ variant, className, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
