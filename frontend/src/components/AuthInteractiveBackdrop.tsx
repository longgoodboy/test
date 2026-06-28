import { useEffect, useMemo, useState } from "react";
import { StarsCanvas } from "./ui/stars-canvas";

type ShootingStar = {
  delay: number;
  duration: number;
  left: number;
  scale: number;
  top: number;
};

function createShootingStars(count: number) {
  return Array.from({ length: count }, (_, index) => {
    const seed = index + 1;
    const ratioX = (((seed * 0.68232780382) % 1) + 1) % 1;
    const ratioY = (((seed * 0.41421356237) % 1) + 1) % 1;

    return {
      delay: 0.8 + index * 2.35,
      duration: 3.4 + (seed % 4) * 0.38 + ratioY * 0.45,
      left: 12 + ratioX * 92,
      scale: 0.72 + (seed % 5) * 0.08,
      top: 3 + ratioY * 62,
    };
  }) satisfies ShootingStar[];
}

function useReducedMotion() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefersReducedMotion(mediaQuery.matches);

    update();
    mediaQuery.addEventListener("change", update);
    return () => mediaQuery.removeEventListener("change", update);
  }, []);

  return prefersReducedMotion;
}

export function AuthInteractiveBackdrop() {
  const reducedMotion = useReducedMotion();
  const shootingStars = useMemo(() => createShootingStars(10), []);

  return (
    <div aria-hidden="true" className={`auth-backdrop ${reducedMotion ? "auth-backdrop--reduced" : ""}`}>
      <div className="auth-backdrop__gradient" />
      <div className="auth-backdrop__nebula auth-backdrop__nebula--one" />
      <div className="auth-backdrop__nebula auth-backdrop__nebula--two" />
      <div className="auth-backdrop__grid" />
      <div className="auth-backdrop__aurora auth-backdrop__aurora--one" />
      <div className="auth-backdrop__aurora auth-backdrop__aurora--two" />
      <StarsCanvas
        brightness={1}
        className="auth-backdrop__particle-canvas"
        hue={217}
        maxStars={760}
        paused={reducedMotion}
        speedMultiplier={1}
        transparent
        twinkleIntensity={1}
      />

      {!reducedMotion ? (
        <div className="auth-backdrop__shooting-stars">
          {shootingStars.map((star, index) => (
            <span
              className="auth-backdrop__shooting-star"
              key={`shooting-star-${index}`}
              style={{
                animationDelay: `${star.delay}s`,
                animationDuration: `${star.duration}s`,
                left: `${star.left}%`,
                top: `${star.top}%`,
                transform: `scale(${star.scale})`,
              }}
            />
          ))}
        </div>
      ) : null}

      <div className="auth-backdrop__cursor-glow" />
      <div className="auth-backdrop__vignette" />
    </div>
  );
}
