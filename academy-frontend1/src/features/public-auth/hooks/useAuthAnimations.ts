import type { RefObject } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

type Scope = RefObject<HTMLElement | null>;

/** Runs `build` only for people who have not asked for reduced motion. */
function useMotion(scope: Scope, build: () => void, dependencies: unknown[] = []) {
  useGSAP(() => {
    if (!window.matchMedia) return;
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", build);
  }, { scope, dependencies, revertOnUpdate: true });
}

/** Staggered entrance of a form; it replays for each step, which makes the page transition. */
export const useFormEntrance = (scope: Scope) =>
  useMotion(scope, () => {
    gsap.from("[data-enter]", { x: 24, opacity: 0, duration: 0.45, stagger: 0.06, ease: "power3.out", clearProps: "all" });
  });

export const useBrandEntrance = (scope: Scope, courseCount: number) => {
  useMotion(scope, () => {
    gsap.from("[data-mark]", { scale: 0.4, rotate: -20, opacity: 0, duration: 0.7, ease: "back.out(1.8)" });
    gsap.from("[data-word]", { yPercent: 110, duration: 0.7, stagger: 0.09, delay: 0.1, ease: "power4.out" });
  });
  useMotion(scope, () => {
    if (!courseCount) return;
    gsap.from("[data-rule]", { scaleX: 0, transformOrigin: "left", duration: 0.6, stagger: 0.1, ease: "power2.inOut" });
    gsap.from("[data-course]", { opacity: 0, y: 8, duration: 0.4, stagger: 0.1, delay: 0.2 });
  }, [courseCount]);
};

export const useSuccessEntrance = (scope: Scope) =>
  useMotion(scope, () => {
    gsap.timeline()
      .from("[data-badge]", { scale: 0, duration: 0.45, ease: "back.out(2)" })
      .from("[data-message]", { opacity: 0, y: 10, duration: 0.3 }, "-=0.1");
  });
