"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type SelectOption = { value: string; label: string; disabled?: boolean };

export function SelectField({
  name,
  id,
  value,
  defaultValue,
  onChange,
  options,
  placeholder = "Select an option",
  className,
  buttonClassName,
  menuClassName,
  disabled,
  required,
  invalid,
  form,
  ariaLabel,
  placement = "bottom",
}: {
  name?: string;
  id?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  form?: string;
  ariaLabel?: string;
  placement?: "top" | "bottom";
}) {
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue ?? "");
  const current = isControlled ? (value ?? "") : internal;
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: 0, shiftY: 0 });

  const selected = useMemo(() => options.find((option) => option.value === current) ?? null, [options, current]);

  useLayoutEffect(() => {
    if (!open) return;
    const margin = 8;
    const gap = 8;
    const update = () => {
      const root = rootRef.current;
      const menu = menuRef.current;
      if (!root || !menu) return;
      const rootRect = root.getBoundingClientRect();
      const menuW = menu.offsetWidth;
      const menuH = menu.offsetHeight;
      let left = 0;
      if (rootRect.left + menuW > window.innerWidth - margin) left = window.innerWidth - margin - menuW - rootRect.left;
      if (rootRect.left + left < margin) left = margin - rootRect.left;
      let shiftY = 0;
      if (placement === "top") {
        const menuTop = rootRect.top - gap - menuH;
        if (menuTop < margin) shiftY = margin - menuTop;
      } else {
        const menuBottom = rootRect.bottom + gap + menuH;
        if (menuBottom > window.innerHeight - margin) shiftY = window.innerHeight - margin - menuBottom;
      }
      setPos({ left, shiftY });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, placement]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function setValue(next: string) {
    if (!isControlled) setInternal(next);
    onChange?.(next);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      {name ? <input type="hidden" name={name} value={current} form={form} /> : null}
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        data-required={required || undefined}
        data-invalid={invalid || undefined}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex h-12 w-full items-center gap-3 rounded-field border border-border bg-surface px-3.5 text-left text-sm text-foreground shadow-xs outline-none transition-[border-color,box-shadow] hover:border-border-strong focus-visible:border-border-strong focus-visible:ring-2 focus-visible:ring-ring/35 disabled:cursor-not-allowed disabled:opacity-55",
          !selected && "text-foreground-subtle",
          invalid && "border-danger",
          buttonClassName,
        )}
      >
        <span className="min-w-0 flex-1 truncate">{selected?.label ?? placeholder}</span>
        <ChevronDown className={cn("size-4 shrink-0 opacity-70 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>

      {open ? (
        <div
          ref={menuRef}
          data-lenis-prevent
          onWheel={(e) => e.stopPropagation()}
          style={{ left: pos.left, transform: pos.shiftY ? `translateY(${pos.shiftY}px)` : undefined }}
          className={cn(
            "absolute left-0 z-50 max-h-56 w-full max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-card border border-border bg-surface p-1.5 shadow-dropdown [scrollbar-width:thin]",
            placement === "top" ? "bottom-[calc(100%+0.5rem)]" : "top-[calc(100%+0.5rem)]",
            menuClassName,
          )}
        >
          <ul role="listbox" aria-label={ariaLabel} className="space-y-0.5">
            {options.map((option) => {
              const active = option.value === current;
              return (
                <li key={option.value || "__empty__"}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    disabled={option.disabled}
                    onClick={() => setValue(option.value)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-[calc(var(--sd-radius-field)-4px)] px-3 py-2.5 text-left text-sm transition-colors",
                      active ? "bg-primary-soft/60 text-foreground" : "text-foreground-muted hover:bg-surface-muted hover:text-foreground",
                      option.disabled && "cursor-not-allowed opacity-45",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    {active ? <Check className="size-4 shrink-0 text-primary" aria-hidden="true" /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
