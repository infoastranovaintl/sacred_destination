import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-9", className)} aria-hidden="true">
      <rect width="40" height="40" rx="12" className="fill-surface-inverse" />
      <circle cx="27" cy="12.5" r="4.2" className="fill-primary" />
      <path d="M5 30 15 15l5.5 8 3.8-5L35 30H5Z" className="fill-foreground-inverse" />
    </svg>
  );
}

export function Logo({
  href = "/",
  inverted = false,
  className,
  showTagline = false,
  onClick,
}: {
  href?: string;
  inverted?: boolean;
  className?: string;
  showTagline?: boolean;
  onClick?: () => void;
}) {
  return (
    <Link href={href} onClick={onClick} className={cn("inline-flex items-center gap-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-field", className)}>
      <LogoMark className={cn(inverted && "[&>rect]:fill-on-image [&>path]:fill-surface-inverse")} />
      <span className="flex flex-col leading-none">
        <span className={cn("text-[1.05rem] font-bold tracking-tight", inverted ? "text-on-image" : "text-foreground")}>
          Sacred<span className={cn("font-medium", inverted ? "text-on-image/80" : "text-foreground-muted")}> Destination</span>
        </span>
        {showTagline ? (
          <span className={cn("mt-1 text-[0.62rem] font-medium uppercase tracking-[0.18em]", inverted ? "text-on-image-muted" : "text-foreground-subtle")}>
            Travel atelier
          </span>
        ) : null}
      </span>
    </Link>
  );
}
