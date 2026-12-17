"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

function pad(value: number) {
  return String(value).padStart(2, "0");
}
function isoFromParts(year: number, month: number, day: number) {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}
function parseISO(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(date.getTime())) return null;
  return { year: y, month: m - 1, day: d };
}
function monthLabel(year: number, month: number) {
  return new Date(Date.UTC(year, month, 1)).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}
function formatDisplay(value?: string) {
  const parts = parseISO(value);
  if (!parts) return "";
  return new Date(Date.UTC(parts.year, parts.month, parts.day)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
function buildCells(year: number, month: number) {
  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: Array<{ iso: string; day: number } | null> = Array.from({ length: firstWeekday }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push({ iso: isoFromParts(year, month, day), day });
  return cells;
}

export function DatePicker({
  name,
  id,
  value,
  defaultValue,
  onChange,
  placeholder = "Select date",
  min,
  max,
  required,
  invalid,
  form,
  className,
  buttonClassName,
  menuClassName,
  disabled,
  placement = "bottom",
}: {
  name?: string;
  id?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  min?: string;
  max?: string;
  required?: boolean;
  invalid?: boolean;
  form?: string;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  disabled?: boolean;
  placement?: "top" | "bottom";
}) {
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue ?? "");
  const current = isControlled ? value : internal;
  const parsed = parseISO(current);
  const today = new Date();
  const initial = parsed ?? { year: today.getFullYear(), month: today.getMonth(), day: today.getDate() };
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: 0, shiftY: 0 });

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

  const cells = useMemo(() => buildCells(viewYear, viewMonth), [viewYear, viewMonth]);

  function setValue(next: string) {
    if (!isControlled) setInternal(next);
    onChange?.(next);
  }

  function moveMonth(delta: number) {
    const date = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(date.getUTCFullYear());
    setViewMonth(date.getUTCMonth());
  }

  function selectDate(iso: string) {
    if (min && iso < min) return;
    if (max && iso > max) return;
    setValue(iso);
    setOpen(false);
  }

  const display = formatDisplay(current);

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      {name ? <input type="hidden" name={name} value={current} form={form} /> : null}
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-required={required || undefined}
        data-invalid={invalid || undefined}
        onClick={() => {
          if (open) {
            setOpen(false);
            return;
          }
          const base = parseISO(current) ?? { year: today.getFullYear(), month: today.getMonth(), day: today.getDate() };
          setViewYear(base.year);
          setViewMonth(base.month);
          setOpen(true);
        }}
        className={cn(
          "flex h-12 w-full items-center gap-3 rounded-field border border-border bg-surface px-3.5 text-left text-sm text-foreground shadow-xs outline-none transition-[border-color,box-shadow] hover:border-border-strong focus-visible:border-border-strong focus-visible:ring-2 focus-visible:ring-ring/35 disabled:cursor-not-allowed disabled:opacity-55",
          !display && "text-foreground-subtle",
          invalid && "border-danger",
          buttonClassName,
        )}
      >
        <CalendarDays className="size-4 shrink-0 opacity-70" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{display || placeholder}</span>
      </button>

      {open ? (
        <div
          ref={menuRef}
          style={{ left: pos.left, transform: pos.shiftY ? `translateY(${pos.shiftY}px)` : undefined }}
          className={cn(
            "absolute left-0 z-50 w-[min(20rem,calc(100vw-1rem))] rounded-card border border-border bg-surface p-3 shadow-dropdown",
            placement === "top" ? "bottom-[calc(100%+0.5rem)]" : "top-[calc(100%+0.5rem)]",
            menuClassName,
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => moveMonth(-1)}
              className="inline-flex size-9 items-center justify-center rounded-pill border border-border bg-surface text-foreground-muted hover:bg-surface-muted hover:text-foreground"
              aria-label="Previous month"
            >
              <ChevronLeft className="size-4" />
            </button>
            <p className="text-sm font-semibold text-foreground">{monthLabel(viewYear, viewMonth)}</p>
            <button
              type="button"
              onClick={() => moveMonth(1)}
              className="inline-flex size-9 items-center justify-center rounded-pill border border-border bg-surface text-foreground-muted hover:bg-surface-muted hover:text-foreground"
              aria-label="Next month"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1 text-[11px] font-semibold text-foreground-subtle">
                {day}
              </div>
            ))}
            {cells.map((cell, index) => {
              if (!cell) return <div key={`blank-${index}`} className="h-9" />;
              const isSelected = cell.iso === current;
              const isDisabled = Boolean((min && cell.iso < min) || (max && cell.iso > max));
              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => selectDate(cell.iso)}
                  className={cn(
                    "inline-flex h-9 items-center justify-center rounded-field text-sm transition-colors",
                    isSelected
                      ? "bg-primary text-primary-foreground"
                      : "text-foreground hover:bg-surface-muted",
                    isDisabled && "cursor-not-allowed opacity-35 hover:bg-transparent",
                  )}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
            <button
              type="button"
              onClick={() => {
                setValue("");
                setOpen(false);
              }}
              className="text-xs font-medium text-foreground-muted hover:text-foreground"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                const iso = isoFromParts(now.getFullYear(), now.getMonth(), now.getDate());
                setViewYear(now.getFullYear());
                setViewMonth(now.getMonth());
                if ((!min || iso >= min) && (!max || iso <= max)) setValue(iso);
              }}
              className="text-xs font-medium text-primary hover:underline"
            >
              Today
            </button>
          </div>
        </div>
      ) : null}
      {required ? <span className="sr-only">Required</span> : null}
    </div>
  );
}
