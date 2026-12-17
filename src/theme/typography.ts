/** Poppins-only typography scale. Loaded with next/font in the root layout. */
export const typography = {
  fontFamily: {
    sans: 'var(--font-poppins), "Poppins", ui-sans-serif, system-ui, sans-serif',
  },
  weights: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
    extrabold: 800,
  },
  sizes: {
    xs: { fontSize: "0.75rem", lineHeight: "1.1rem" },
    sm: { fontSize: "0.875rem", lineHeight: "1.4rem" },
    base: { fontSize: "1rem", lineHeight: "1.65rem" },
    lg: { fontSize: "1.125rem", lineHeight: "1.75rem" },
    xl: { fontSize: "1.25rem", lineHeight: "1.8rem" },
    "2xl": { fontSize: "1.5rem", lineHeight: "1.95rem" },
    "3xl": { fontSize: "1.875rem", lineHeight: "2.35rem" },
    "4xl": { fontSize: "2.25rem", lineHeight: "2.65rem" },
    "5xl": { fontSize: "3rem", lineHeight: "3.25rem" },
    "6xl": { fontSize: "3.75rem", lineHeight: "4rem" },
    "7xl": { fontSize: "4.5rem", lineHeight: "4.7rem" },
  },
  tracking: {
    tight: "-0.025em",
    snug: "-0.015em",
    normal: "0",
    wide: "0.04em",
  },
} as const;

export type Typography = typeof typography;
