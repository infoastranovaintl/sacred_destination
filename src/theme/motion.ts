/** Motion conventions. Keep animation answering an action, not looping for decoration. */
export const motion = {
  duration: {
    fast: 150,
    base: 220,
    slow: 360,
    reveal: 560,
  },
  easing: {
    standard: "cubic-bezier(0.2, 0, 0, 1)",
    enter: "cubic-bezier(0.16, 1, 0.3, 1)",
    exit: "cubic-bezier(0.4, 0, 1, 1)",
    spring: { type: "spring" as const, stiffness: 260, damping: 28, mass: 0.8 },
  },
  press: { scale: 0.98 },
  hoverLift: -3,
  transitions: {
    hover: "color 150ms cubic-bezier(0.2, 0, 0, 1), background-color 150ms cubic-bezier(0.2, 0, 0, 1), border-color 150ms cubic-bezier(0.2, 0, 0, 1), box-shadow 150ms cubic-bezier(0.2, 0, 0, 1), transform 150ms cubic-bezier(0.2, 0, 0, 1)",
    page: "opacity 220ms cubic-bezier(0.2, 0, 0, 1)",
  },
} as const;
