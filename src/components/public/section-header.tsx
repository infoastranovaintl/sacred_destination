import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function SectionHeader({
  eyebrow: _eyebrow,
  title,
  description,
  action,
  align = "left",
  className,
}: {
  eyebrow?: string | null;
  title: string;
  description?: string | null;
  action?: ReactNode;
  align?: "left" | "center";
  className?: string;
}) {
  void _eyebrow;
  return (
    <div
      className={cn(
        "flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between",
        align === "center" && "sm:flex-col sm:items-center sm:text-center",
        className,
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{title}</h2>
        {description ? <p className="mt-3 text-base leading-relaxed text-foreground-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
