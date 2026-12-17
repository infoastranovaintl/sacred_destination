import type { ComponentProps, ReactNode } from "react";
import type { VariantProps } from "class-variance-authority";
import { inputVariants } from "@/theme";
import { cn } from "@/lib/utils";

type InputSize = VariantProps<typeof inputVariants>["inputSize"];

export function Input({
  className,
  inputSize,
  type = "text",
  ...props
}: Omit<ComponentProps<"input">, "size"> & { inputSize?: InputSize }) {
  return <input type={type} className={cn(inputVariants({ inputSize }), className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(inputVariants(), "min-h-28 resize-y py-3 leading-relaxed", className)}
      {...props}
    />
  );
}

export function Label({ className, children, ...props }: ComponentProps<"label">) {
  return (
    <label className={cn("block text-sm font-medium text-foreground", className)} {...props}>
      {children}
    </label>
  );
}

export function FieldHint({ className, children }: { className?: string; children: ReactNode }) {
  return <p className={cn("text-xs leading-relaxed text-foreground-muted", className)}>{children}</p>;
}

export function FieldError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-xs font-medium text-danger">
      {children}
    </p>
  );
}

export function FormRow({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {required ? <span className="ml-0.5 text-primary" aria-hidden="true">*</span> : null}
      </Label>
      {children}
      {hint && !error ? <FieldHint>{hint}</FieldHint> : null}
      {error ? <FieldError>{error}</FieldError> : null}
    </div>
  );
}
