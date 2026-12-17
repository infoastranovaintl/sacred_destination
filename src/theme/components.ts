import { cva } from "class-variance-authority";

/** Shared component recipes. Every button, field, card and badge reads from here. */

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-pill font-medium transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover",
        secondary:
          "bg-surface-inverse text-foreground-inverse hover:opacity-90",
        outline:
          "border border-border-strong bg-surface text-foreground hover:border-foreground/40 hover:bg-surface-muted",
        ghost: "text-foreground hover:bg-surface-muted",
        soft: "bg-primary-soft text-primary hover:bg-primary-soft/80",
        accent: "bg-accent text-accent-foreground hover:bg-accent-hover",
        danger: "bg-danger text-white hover:opacity-90",
        "danger-soft": "bg-danger-soft text-danger hover:bg-danger-soft/80",
        link: "h-auto rounded-sm px-0 text-primary underline-offset-4 hover:underline active:scale-100",
      },
      size: {
        sm: "h-9 px-4 text-sm [&_svg]:size-4",
        md: "h-11 px-5 text-sm [&_svg]:size-4",
        lg: "h-12 px-7 text-base [&_svg]:size-5",
        icon: "size-10 p-0 [&_svg]:size-4",
        "icon-sm": "size-9 p-0 [&_svg]:size-4",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export const inputVariants = cva(
  "w-full rounded-field border bg-surface px-3.5 text-sm text-foreground shadow-none outline-none transition-colors placeholder:text-foreground-subtle focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-70 aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/15",
  {
    variants: {
      inputSize: {
        sm: "h-9 text-sm",
        md: "h-11 text-sm",
        lg: "h-12 text-base",
      },
    },
    defaultVariants: { inputSize: "md" },
  },
);

export const cardVariants = cva("bg-surface text-foreground", {
  variants: {
    variant: {
      default: "rounded-card border border-border shadow-card",
      elevated: "rounded-card shadow-floating",
      panel: "rounded-panel border border-border shadow-card",
      flat: "rounded-card border border-border",
      plain: "",
    },
    padding: {
      none: "p-0",
      sm: "p-4",
      md: "p-6",
      lg: "p-8",
    },
  },
  defaultVariants: { variant: "default", padding: "md" },
});

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-xs font-medium leading-none",
  {
    variants: {
      variant: {
        neutral: "bg-surface-muted text-foreground-muted",
        primary: "bg-primary-soft text-primary",
        accent: "bg-accent-soft text-accent",
        success: "bg-success-soft text-success",
        warning: "bg-warning-soft text-warning",
        danger: "bg-danger-soft text-danger",
        info: "bg-info-soft text-info",
        outline: "border border-border-strong text-foreground-muted",
        onImage: "bg-on-image/15 text-on-image backdrop-blur-sm",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

export const sectionHeading = {
  eyebrow:
    "text-xs font-semibold uppercase tracking-[0.18em] text-primary",
  title: "mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl",
  description: "mt-3 max-w-2xl text-base leading-relaxed text-foreground-muted",
} as const;
