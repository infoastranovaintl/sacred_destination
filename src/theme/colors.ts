/**
 * Sacred Destination color system.
 *
 * Brand palette taken from the Sacred Destination badge logo:
 * sun orange #F38B1C, deep brown #634C32, cream #E7BE8A, navy #1E2538.
 *
 * Brand change procedure: edit the values below and run `npm run theme:build`.
 * The generator rewrites src/app/theme.generated.css, which powers every
 * Tailwind color utility and CSS variable in the application.
 */

export const brandColors = {
  sun: "#B4530A",
  sunHover: "#96440A",
  sunBright: "#F3A04C",
  brown: "#634C32",
  brownDeep: "#4E3B26",
  cream: "#E7BE8A",
  creamSoft: "#FCEEDD",
  navy: "#1E2538",
  white: "#FFFFFF",
} as const;

export const lightColors = {
  background: "#FFFFFF",
  surface: "#FFFFFF",
  surfaceRaised: "#FFFFFF",
  surfaceMuted: "#FFFFFF",
  surfaceInverse: "#1E2538",
  foreground: "#1E2538",
  foregroundMuted: "#5C6470",
  foregroundSubtle: "#6E7580",
  foregroundInverse: "#FBF4E8",
  onImage: "#FFFFFF",
  onImageMuted: "#F3E7D6",
  primary: "#B4530A",
  primaryHover: "#96440A",
  primaryForeground: "#FFF8EB",
  primarySoft: "#FCEEDD",
  accent: "#634C32",
  accentHover: "#4E3B26",
  accentForeground: "#FFF8EB",
  accentSoft: "#EFE6DA",
  border: "#E6DACB",
  borderStrong: "#C9B79F",
  ring: "#B4530A",
  success: "#1C7C54",
  successSoft: "#E4F3EB",
  warning: "#955A10",
  warningSoft: "#FCEFDC",
  danger: "#B93A40",
  dangerSoft: "#FBE8E9",
  info: "#256D92",
  infoSoft: "#E5F1F7",
  overlay: "rgba(24, 17, 10, 0.56)",
  overlaySoft: "rgba(24, 17, 10, 0.28)",
  scrim: "rgba(20, 14, 8, 0.48)",
  scrimStrong: "rgba(20, 14, 8, 0.7)",
  skeleton: "#EDE4D8",
  focus: "#B4530A",
} as const;

export type ColorToken = keyof typeof lightColors;

export const darkColors: Record<ColorToken, string> = {
  background: "#0F1420",
  surface: "#171F2E",
  surfaceRaised: "#1E2839",
  surfaceMuted: "#222D40",
  surfaceInverse: "#F8F1E6",
  foreground: "#F6F0E6",
  foregroundMuted: "#BEB6A8",
  foregroundSubtle: "#A49C8E",
  foregroundInverse: "#1E2538",
  onImage: "#FFFFFF",
  onImageMuted: "#F3E7D6",
  primary: "#F3A04C",
  primaryHover: "#F8B46C",
  primaryForeground: "#2B1704",
  primarySoft: "#3A2614",
  accent: "#D3B48C",
  accentHover: "#E2C7A4",
  accentForeground: "#2A1D0E",
  accentSoft: "#33261A",
  border: "#33405A",
  borderStrong: "#4A5A78",
  ring: "#F3A04C",
  success: "#6DD3A3",
  successSoft: "#15372A",
  warning: "#F0B45F",
  warningSoft: "#3A2B16",
  danger: "#F28C90",
  dangerSoft: "#3A1C20",
  info: "#83C5E6",
  infoSoft: "#163241",
  overlay: "rgba(5, 8, 14, 0.76)",
  overlaySoft: "rgba(5, 8, 14, 0.46)",
  scrim: "rgba(8, 11, 18, 0.58)",
  scrimStrong: "rgba(8, 11, 18, 0.78)",
  skeleton: "#26324A",
  focus: "#F3A04C",
};

export const colors = {
  brand: brandColors,
  light: lightColors,
  dark: darkColors,
} as const;
