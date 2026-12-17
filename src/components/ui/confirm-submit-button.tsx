"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, type ButtonProps } from "./button";

/**
 * Submit button with an accessible confirmation dialog.
 * Must be rendered inside the <form> it submits (or use formId).
 */
export function ConfirmSubmitButton({
  children,
  title,
  description,
  confirmLabel = "Confirm",
  confirmVariant = "danger",
  ...buttonProps
}: Omit<ButtonProps, "onClick" | "type"> & {
  title: string;
  description: string;
  confirmLabel?: string;
  confirmVariant?: "danger" | "primary";
}) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)} {...buttonProps}>
        {children}
      </Button>
      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        aria-labelledby="confirm-dialog-title"
        className="m-auto w-[min(92vw,26rem)] rounded-panel border border-border bg-surface p-0 text-foreground shadow-modal backdrop:bg-overlay"
      >
        <div className="p-6">
          <h2 id="confirm-dialog-title" className="text-lg font-semibold text-foreground">
            {title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-foreground-muted">{description}</p>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant={confirmVariant} size="sm" onClick={() => setOpen(false)}>
              {confirmLabel}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}

export function ConfirmActionButton({
  action,
  hiddenFields,
  children,
  title,
  description,
  confirmLabel = "Confirm",
  confirmVariant = "danger",
  buttonVariant = "outline",
  buttonSize = "sm",
  icon,
}: {
  action: (formData: FormData) => void | Promise<void>;
  hiddenFields: Record<string, string>;
  children: ReactNode;
  title: string;
  description: string;
  confirmLabel?: string;
  confirmVariant?: "danger" | "primary";
  buttonVariant?: ButtonProps["variant"];
  buttonSize?: ButtonProps["size"];
  icon?: ReactNode;
}) {
  return (
    <form action={action} className="inline-flex">
      {Object.entries(hiddenFields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <ConfirmSubmitButton
        variant={buttonVariant}
        size={buttonSize}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        confirmVariant={confirmVariant}
      >
        {icon}
        {children}
      </ConfirmSubmitButton>
    </form>
  );
}
