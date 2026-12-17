import { colors, lightColors, darkColors, brandColors } from "./colors";
import { typography } from "./typography";
import { spacing } from "./spacing";
import { radius } from "./radius";
import { shadows } from "./shadows";
import { motion } from "./motion";
import { breakpoints } from "./breakpoints";
import { zIndex } from "./z-index";

export type ThemeMode = "light" | "dark";

/** The complete design system. CSS is generated from this object by scripts/build-theme-css.ts. */
export const theme = {
  brand: brandColors,
  colors,
  mode: {
    light: {
      colors: lightColors,
      shadows: shadows.light,
    },
    dark: {
      colors: darkColors,
      shadows: shadows.dark,
    },
  },
  typography,
  spacing,
  radius,
  motion,
  breakpoints,
  zIndex,
} as const;
