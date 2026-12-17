import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

type AlertVariant = "info" | "success" | "warning" | "danger";

const styles: Record<AlertVariant, { wrap: string; icon: ReactNode }> = {
  info: { wrap: "border-info/25 bg-info-soft text-info", icon: <Info className="size-4" aria-hidden="true" /> },
  success: { wrap: "border-success/25 bg-success-soft text-success", icon: <CircleCheck className="size-4" aria-hidden="true" /> },
  warning: { wrap: "border-warning/25 bg-warning-soft text-warning", icon: <TriangleAlert className="size-4" aria-hidden="true" /> },
  danger: { wrap: "border-danger/25 bg-danger-soft text-danger", icon: <CircleAlert className="size-4" aria-hidden="true" /> },
};

export function Alert({
  variant = "info",
  title,
  children,
  className,
  action,
}: {
  variant?: AlertVariant;
  title?: string;
  children?: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  const style = styles[variant];
  return (
    <div
      role={variant === "danger" || variant === "warning" ? "alert" : "status"}
      className={cn("flex items-start gap-3 rounded-field border px-4 py-3 text-sm leading-relaxed", style.wrap, className)}
    >
      <span className="mt-0.5 shrink-0">{style.icon}</span>
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn(title && "mt-0.5", "opacity-95")}>{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
