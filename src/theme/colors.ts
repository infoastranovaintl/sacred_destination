/**
 * Sacred Destination color system.
 *
 * Brand change procedure: edit the values below and run `npm run theme:build`.
 * The generator rewrites src/app/theme.generated.css, which powers every
 * Tailwind color utility and CSS variable in the application.
 */

export const brandColors = {
  coral: "#C94352",
  coralHover: "#B03645",
  coralBright: "#F08A95",
  deepInk: "#102A35",
  teal: "#2C6E77",
  mist: "#F1F5F7",
  white: "#FFFFFF",
} as const;

export const lightColors = {
  background: "#FFFFFF",
  surface: "#FFFFFF",
  surfaceRaised: "#FFFFFF",
  surfaceMuted: "#FFFFFF",
  surfaceInverse: "#102A35",
  foreground: "#102A35",
  foregroundMuted: "#556973",
  foregroundSubtle: "#687C86",
  foregroundInverse: "#F5F9FA",
  onImage: "#FFFFFF",
  onImageMuted: "#E6EEF1",
  primary: "#C94352",
  primaryHover: "#B03645",
  primaryForeground: "#FFFFFF",
  primarySoft: "#FBE9EB",
  accent: "#2C6E77",
  accentHover: "#235A62",
  accentForeground: "#FFFFFF",
  accentSoft: "#E3F0F1",
  border: "#D9E3E8",
  borderStrong: "#B7C8D0",
  ring: "#C94352",
  success: "#1C7C54",
  successSoft: "#E4F3EB",
  warning: "#955A10",
  warningSoft: "#FCEFDC",
  danger: "#B93A40",
  dangerSoft: "#FBE8E9",
  info: "#256D92",
  infoSoft: "#E5F1F7",
  overlay: "rgba(8, 22, 29, 0.56)",
  overlaySoft: "rgba(8, 22, 29, 0.28)",
  scrim: "rgba(8, 22, 29, 0.46)",
  scrimStrong: "rgba(8, 22, 29, 0.68)",
  skeleton: "#DEE7EC",
  focus: "#C94352",
} as const;

export type ColorToken = keyof typeof lightColors;

export const darkColors: Record<ColorToken, string> = {
  background: "#0A171E",
  surface: "#10232C",
  surfaceRaised: "#162D38",
  surfaceMuted: "#17303B",
  surfaceInverse: "#F1F5F7",
  foreground: "#EDF4F6",
  foregroundMuted: "#A7BCC4",
  foregroundSubtle: "#8CA4AE",
  foregroundInverse: "#102A35",
  onImage: "#FFFFFF",
  onImageMuted: "#E6EEF1",
  primary: "#F08A95",
  primaryHover: "#F6A4AD",
  primaryForeground: "#2B0C11",
  primarySoft: "#3A1D24",
  accent: "#7AC4C9",
  accentHover: "#95D4D8",
  accentForeground: "#082629",
  accentSoft: "#15343A",
  border: "#23404C",
  borderStrong: "#365563",
  ring: "#F08A95",
  success: "#6DD3A3",
  successSoft: "#15372A",
  warning: "#F0B45F",
  warningSoft: "#3A2B16",
  danger: "#F28C90",
  dangerSoft: "#3A1C20",
  info: "#83C5E6",
  infoSoft: "#163241",
  overlay: "rgba(2, 8, 12, 0.76)",
  overlaySoft: "rgba(2, 8, 12, 0.46)",
  scrim: "rgba(3, 10, 14, 0.58)",
  scrimStrong: "rgba(3, 10, 14, 0.78)",
  skeleton: "#1C3540",
  focus: "#F08A95",
};

export const colors = {
  brand: brandColors,
  light: lightColors,
  dark: darkColors,
} as const;
