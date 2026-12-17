/** Central spacing scale. Tailwind's spacing unit is 0.25rem. */
export const spacing = {
  unit: "0.25rem",
  scale: {
    0: "0",
    1: "0.25rem",
    2: "0.5rem",
    3: "0.75rem",
    4: "1rem",
    5: "1.25rem",
    6: "1.5rem",
    8: "2rem",
    10: "2.5rem",
    12: "3rem",
    16: "4rem",
    20: "5rem",
    24: "6rem",
    32: "8rem",
  },
  component: {
    xs: "0.5rem",
    sm: "0.75rem",
    md: "1rem",
    lg: "1.5rem",
    xl: "2rem",
  },
  section: {
    mobile: "3.5rem",
    tablet: "5rem",
    desktop: "6.5rem",
  },
  container: {
    page: "80rem",
    wide: "90rem",
    narrow: "48rem",
    gutter: "1.25rem",
  },
} as const;
