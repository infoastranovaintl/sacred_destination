import type Lenis from "lenis";

let activeLenis: Lenis | null = null;

/** Registers the active Lenis instance so scroll helpers can control it directly. */
export function registerLenis(instance: Lenis | null) {
  activeLenis = instance;
}

export function getLenis(): Lenis | null {
  return activeLenis;
}

/**
 * Scrolls the page to the very top. When Lenis is driving the scroll position,
 * we must go through it — calling `window.scrollTo({ behavior: "smooth" })`
 * while Lenis is active makes the two animations fight and strands the page a
 * few pixels below the top.
 */
export function scrollToTop(options: { immediate?: boolean } = {}) {
  if (typeof window === "undefined") return;
  const immediate = options.immediate ?? false;
  if (activeLenis) {
    activeLenis.scrollTo(0, { immediate, force: true, lock: false });
    return;
  }
  window.scrollTo({ top: 0, behavior: immediate ? "auto" : "smooth" });
}

/** Scrolls to an element (or selector) with a graceful fallback. */
export function scrollToTarget(target: HTMLElement | string, options: { immediate?: boolean; offset?: number } = {}) {
  if (typeof window === "undefined") return;
  const element = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (!element) return;
  const offset = options.offset ?? 0;
  if (activeLenis) {
    activeLenis.scrollTo(element, { immediate: options.immediate ?? false, force: true, offset });
    return;
  }
  const top = element.getBoundingClientRect().top + window.scrollY + offset;
  window.scrollTo({ top, behavior: options.immediate ? "auto" : "smooth" });
}

export function lockScroll() {
  if (typeof document === "undefined") return;
  activeLenis?.stop();
  document.documentElement.style.overflow = "hidden";
}

export function unlockScroll() {
  if (typeof document === "undefined") return;
  activeLenis?.start();
  document.documentElement.style.overflow = "";
}
