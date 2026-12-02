'use client';

import gsap from 'gsap';

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export interface StaggerRevealOptions {
  y?: number;
  duration?: number;
  stagger?: number;
  delay?: number;
}

/**
 * Animates matching elements inside a scope container using gsap.context().
 * Always clears transform/opacity so elements can never get stuck hidden.
 */
export function runStaggerReveal(
  scope: HTMLElement | null,
  selector: string,
  options: StaggerRevealOptions = {}
): () => void {
  if (!scope || prefersReducedMotion()) return () => {};

  const { y = 16, duration = 0.52, stagger = 0.06, delay = 0 } = options;

  const ctx = gsap.context(() => {
    const targets = scope.querySelectorAll(selector);
    if (!targets.length) return;
    gsap.fromTo(
      targets,
      { opacity: 0, y },
      {
        opacity: 1,
        y: 0,
        duration,
        stagger,
        delay,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      }
    );
  }, scope);

  return () => ctx.revert();
}

/**
 * Smoothly rolls up a numeric KPI display from 0 -> targetValue using GSAP.
 */
export function runNumericCounter(
  el: HTMLElement | null,
  targetValue: number,
  formatter: (val: number) => string,
  duration = 0.85
): () => void {
  if (!el) return () => {};
  if (prefersReducedMotion()) {
    el.textContent = formatter(targetValue);
    return () => {};
  }

  const proxy = { value: 0 };
  const ctx = gsap.context(() => {
    gsap.to(proxy, {
      value: targetValue,
      duration,
      ease: 'power2.out',
      onUpdate: () => {
        el.textContent = formatter(proxy.value);
      },
      onComplete: () => {
        el.textContent = formatter(targetValue);
      },
    });
  });

  return () => ctx.revert();
}

/**
 * Animates SVG bars growing vertically (scaleY: 0 -> 1) and SVG line paths via stroke-dashoffset.
 */
export function runChartEntrance(scope: HTMLElement | null): () => void {
  if (!scope || prefersReducedMotion()) return () => {};

  const ctx = gsap.context(() => {
    const bars = scope.querySelectorAll('[data-gsap-bar]');
    if (bars.length) {
      gsap.fromTo(
        bars,
        { scaleY: 0, transformOrigin: '50% 100%' },
        {
          scaleY: 1,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform',
        }
      );
    }

    const strokePaths = scope.querySelectorAll<SVGGeometryElement>('[data-gsap-stroke]');
    strokePaths.forEach((pathEl) => {
      try {
        const length = pathEl.getTotalLength();
        if (length > 0) {
          gsap.fromTo(
            pathEl,
            { strokeDasharray: length, strokeDashoffset: length },
            {
              strokeDashoffset: 0,
              duration: 0.9,
              ease: 'power2.out',
              clearProps: 'strokeDasharray,strokeDashoffset',
            }
          );
        }
      } catch {
        // Ignore non-rendered SVG elements
      }
    });

    const donutArcs = scope.querySelectorAll<SVGCircleElement>('[data-gsap-donut]');
    donutArcs.forEach((arc) => {
      const targetOffset = Number(arc.dataset.targetOffset ?? '0');
      const circumference = Number(arc.dataset.circumference ?? '220');
      gsap.fromTo(
        arc,
        { strokeDashoffset: circumference },
        {
          strokeDashoffset: targetOffset,
          duration: 0.95,
          ease: 'power3.out',
        }
      );
    });

    const bubbles = scope.querySelectorAll('[data-gsap-bubble]');
    if (bubbles.length) {
      gsap.fromTo(
        bubbles,
        { scale: 0.4, opacity: 0, transformOrigin: '50% 50%' },
        {
          scale: 1,
          opacity: 1,
          duration: 0.55,
          stagger: 0.1,
          ease: 'back.out(1.6)',
          clearProps: 'transform,opacity',
        }
      );
    }
  }, scope);

  return () => ctx.revert();
}
