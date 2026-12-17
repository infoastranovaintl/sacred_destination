import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export function BackLink({
  href,
  label = "Back",
  className,
}: {
  href: string;
  label?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex w-fit items-center gap-2.5 rounded-pill border border-border bg-surface px-3.5 py-2 text-sm font-medium text-foreground-muted shadow-card transition-all duration-200 hover:-translate-x-0.5 hover:border-border-strong hover:bg-surface-muted hover:text-foreground",
        className,
      )}
    >
      <span className="flex size-7 items-center justify-center rounded-pill bg-surface-muted text-foreground transition-colors group-hover:bg-primary-soft group-hover:text-primary">
        <ArrowLeft className="size-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" aria-hidden="true" />
      </span>
      <span>{label}</span>
    </Link>
  );
}
