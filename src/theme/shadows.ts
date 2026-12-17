/** Subtle elevation only. No glows or decorative gradient effects. */
export const shadows = {
  light: {
    card: "0 14px 34px -24px rgba(16, 42, 53, 0.28), 0 1px 2px rgba(16, 42, 53, 0.06)",
    floating:
      "0 26px 60px -26px rgba(16, 42, 53, 0.38), 0 2px 6px rgba(16, 42, 53, 0.06)",
    dropdown:
      "0 18px 44px -20px rgba(16, 42, 53, 0.30), 0 1px 3px rgba(16, 42, 53, 0.08)",
    modal: "0 32px 80px -24px rgba(8, 22, 29, 0.45)",
    focus: "0 0 0 4px rgba(201, 67, 82, 0.18)",
  },
  dark: {
    card: "0 16px 38px -26px rgba(0, 0, 0, 0.80), 0 1px 2px rgba(0, 0, 0, 0.30)",
    floating: "0 28px 64px -28px rgba(0, 0, 0, 0.85), 0 2px 8px rgba(0, 0, 0, 0.35)",
    dropdown: "0 20px 48px -24px rgba(0, 0, 0, 0.85), 0 1px 3px rgba(0, 0, 0, 0.35)",
    modal: "0 34px 90px -24px rgba(0, 0, 0, 0.85)",
    focus: "0 0 0 4px rgba(240, 138, 149, 0.24)",
  },
} as const;

export type ShadowTokens = keyof typeof shadows.light;
