import type { ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function ContentStatusBadge({ status }: { status: string }) {
  const variant = status === "published" ? "success" : status === "archived" ? "neutral" : "warning";
  return <Badge variant={variant}>{status.charAt(0).toUpperCase() + status.slice(1)}</Badge>;
}

export type SearchParamsRecord = Record<string, string | string[] | undefined>;

export function param(searchParams: SearchParamsRecord | undefined, key: string): string | undefined {
  const value = searchParams?.[key];
  return typeof value === "string" && value !== "" ? value : undefined;
}

export function pageNumber(searchParams: SearchParamsRecord | undefined): number {
  const raw = param(searchParams, "page");
  const parsed = raw ? Number.parseInt(raw, 10) : 1;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export function Flash({ searchParams }: { searchParams?: SearchParamsRecord }) {
  const message = param(searchParams, "message");
  const error = param(searchParams, "error");
  if (!message && !error) return null;
  return (
    <div className="mb-6 space-y-3">
      {message ? <Alert variant="success">{message}</Alert> : null}
      {error ? <Alert variant="danger">{error}</Alert> : null}
    </div>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
  className,
  id,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn("min-w-0 rounded-panel border border-border bg-surface shadow-card", className)}>
      {title || actions ? (
        <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            {title ? <h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2> : null}
            {description ? <p className="mt-1 text-sm leading-relaxed text-foreground-muted">{description}</p> : null}
          </div>
          {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "primary" | "accent" | "warning" | "success" | "danger";
}) {
  const tones: Record<string, string> = {
    default: "bg-surface-muted text-foreground-muted",
    primary: "bg-primary-soft text-primary",
    accent: "bg-accent-soft text-accent",
    warning: "bg-warning-soft text-warning",
    success: "bg-success-soft text-success",
    danger: "bg-danger-soft text-danger",
  };
  return (
    <div className="rounded-card border border-border bg-surface p-5 shadow-card">
      <span className={cn("inline-flex rounded-pill px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em]", tones[tone])}>{label}</span>
      <p className="mt-3 text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-[1.7rem]">{value}</p>
      {hint ? <p className="mt-1 text-xs leading-relaxed text-foreground-muted">{hint}</p> : null}
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th scope="col" className={cn("whitespace-nowrap px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-muted", className)}>
      {children}
    </th>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn("px-4 py-3.5 align-middle text-sm text-foreground", className)}>{children}</td>;
}

export function TableWrap({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-full overflow-x-auto rounded-card border border-border bg-surface">
      <table className="w-full min-w-[720px] border-collapse">{children}</table>
    </div>
  );
}
