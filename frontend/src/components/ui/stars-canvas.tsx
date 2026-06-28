"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme, type ResolvedTheme } from "../../theme/ThemeProvider";

type StarLayer = "far" | "mid" | "near";

type StarParticle = {
  alpha: number;
  driftX: number;
  driftY: number;
  glow: number;
  layer: StarLayer;
  radius: number;
  twinkleAmount: number;
  twinkleOffset: number;
  twinkleSpeed: number;
  wrapOffset: number;
  x: number;
  y: number;
};

type StarsCanvasProps = {
  transparent?: boolean;
  maxStars?: number;
  hue?: number;
  brightness?: number;
  speedMultiplier?: number;
  twinkleIntensity?: number;
  className?: string;
  paused?: boolean;
  theme?: ResolvedTheme;
};

const LAYER_CONFIG: Record<
  StarLayer,
  {
    alpha: [number, number];
    drift: [number, number];
    glow: [number, number];
    parallax: number;
    radius: [number, number];
    twinkleAmount: [number, number];
    twinkle: [number, number];
    weight: number;
  }
> = {
  far: {
    alpha: [0.24, 0.46],
    drift: [4.8, 8.2],
    glow: [0.045, 0.085],
    parallax: 10,
    radius: [0.9, 1.15],
    twinkleAmount: [0.1, 0.18],
    twinkle: [0.32, 0.68],
    weight: 0.56,
  },
  mid: {
    alpha: [0.36, 0.62],
    drift: [8.5, 13],
    glow: [0.065, 0.12],
    parallax: 18,
    radius: [1.05, 1.5],
    twinkleAmount: [0.14, 0.24],
    twinkle: [0.42, 0.86],
    weight: 0.3,
  },
  near: {
    alpha: [0.5, 0.82],
    drift: [12, 18.5],
    glow: [0.09, 0.15],
    parallax: 28,
    radius: [1.3, 2.0],
    twinkleAmount: [0.18, 0.3],
    twinkle: [0.58, 1.02],
    weight: 0.14,
  },
};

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

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function lerp(current: number, target: number, factor: number) {
  return current + (target - current) * factor;
}

function randomBetween([min, max]: [number, number]) {
  return min + Math.random() * (max - min);
}

function pickLayer(): StarLayer {
  const roll = Math.random();
  if (roll < LAYER_CONFIG.far.weight) return "far";
  if (roll < LAYER_CONFIG.far.weight + LAYER_CONFIG.mid.weight) return "mid";
  return "near";
}

function hslToRgb(hue: number, saturation: number, lightness: number) {
  const s = saturation / 100;
  const l = lightness / 100;
  const k = (n: number) => (n + hue / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));

  return [Math.round(255 * f(0)), Math.round(255 * f(8)), Math.round(255 * f(4))];
}

function rgba(color: number[], alpha: number) {
  return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
}

function getPalette(theme: ResolvedTheme, hue: number) {
  if (theme === "light") {
    return {
      background: "rgb(239, 246, 255)",
      core: [25, 37, 64],
      glow: hslToRgb(hue, 18, 42),
    };
  }

  return {
    background: "rgb(8, 15, 31)",
    core: [255, 255, 255],
    glow: hslToRgb(hue, 56, 74),
  };
}

function createStar(width: number, height: number): StarParticle {
  const layer = pickLayer();
  const config = LAYER_CONFIG[layer];
  const angle = Math.random() * Math.PI * 2;
  const speed = randomBetween(config.drift);

  return {
    alpha: randomBetween(config.alpha),
    driftX: Math.cos(angle) * speed,
    driftY: Math.sin(angle) * speed,
    glow: randomBetween(config.glow),
    layer,
    radius: randomBetween(config.radius),
    twinkleAmount: randomBetween(config.twinkleAmount),
    twinkleOffset: Math.random() * Math.PI * 2,
    twinkleSpeed: randomBetween(config.twinkle),
    wrapOffset: 20 + Math.random() * 36,
    x: Math.random() * width,
    y: Math.random() * height,
  };
}

export function StarsCanvas({
  transparent = true,
  maxStars = 760,
  hue = 217,
  brightness = 1,
  speedMultiplier = 1,
  twinkleIntensity = 1,
  className = "",
  paused = false,
  theme,
}: StarsCanvasProps) {
  const { resolvedTheme } = useTheme();
  const activeTheme = theme ?? resolvedTheme;
  const reducedMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const starsRef = useRef<StarParticle[]>([]);
  const frameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const pointerRef = useRef({
    currentX: 0.5,
    currentY: 0.5,
    targetX: 0.5,
    targetY: 0.5,
  });

  const normalizedBrightness = clamp(brightness, 0.25, 1.35);
  const normalizedTwinkle = clamp(twinkleIntensity, 0, 2);
  const normalizedSpeed = clamp(speedMultiplier, 0.65, 1.65);
  const normalizedMaxStars = Math.max(160, Math.round(maxStars));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return undefined;

    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const palette = getPalette(activeTheme, hue);
    const pointer = pointerRef.current;
    const backdrop = canvas.closest(".auth-backdrop") as HTMLElement | null;

    const syncBackdropVariables = (x: number, y: number) => {
      if (!backdrop) return;

      const percentX = `${(x * 100).toFixed(2)}%`;
      const percentY = `${(y * 100).toFixed(2)}%`;
      const parallaxX = `${((x - 0.5) * 34).toFixed(2)}px`;
      const parallaxY = `${((y - 0.5) * 28).toFixed(2)}px`;

      backdrop.style.setProperty("--mouse-x", percentX);
      backdrop.style.setProperty("--mouse-y", percentY);
      backdrop.style.setProperty("--auth-mouse-x", percentX);
      backdrop.style.setProperty("--auth-mouse-y", percentY);
      backdrop.style.setProperty("--auth-parallax-x", parallaxX);
      backdrop.style.setProperty("--auth-parallax-y", parallaxY);
    };

    const getStarCount = (width: number, height: number) => {
      const areaCount = Math.round((width * height) / 1800);
      return Math.min(normalizedMaxStars, Math.max(260, areaCount));
    };

    const resize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      starsRef.current = Array.from({ length: getStarCount(width, height) }, () => createStar(width, height));
      lastTimeRef.current = null;
      syncBackdropVariables(pointer.currentX, pointer.currentY);
    };

    const drawBackground = (width: number, height: number) => {
      context.clearRect(0, 0, width, height);
      if (!transparent) {
        context.fillStyle = palette.background;
        context.fillRect(0, 0, width, height);
      }
    };

    const updateStarPosition = (star: StarParticle, width: number, height: number, dtSeconds: number) => {
      star.x += star.driftX * normalizedSpeed * dtSeconds;
      star.y += star.driftY * normalizedSpeed * dtSeconds;

      const wrapMargin = star.wrapOffset;

      if (star.x < -wrapMargin) {
        star.x = width + wrapMargin;
      } else if (star.x > width + wrapMargin) {
        star.x = -wrapMargin;
      }

      if (star.y < -wrapMargin) {
        star.y = height + wrapMargin;
      } else if (star.y > height + wrapMargin) {
        star.y = -wrapMargin;
      }
    };

    const drawStar = (star: StarParticle, timestamp: number, width: number, height: number, parallaxX: number, parallaxY: number) => {
      const layerConfig = LAYER_CONFIG[star.layer];
      const x = star.x + parallaxX * layerConfig.parallax;
      const y = star.y + parallaxY * layerConfig.parallax;

      if (x < -8 || x > width + 8 || y < -8 || y > height + 8) {
        return;
      }

      const twinkleWave = Math.sin(timestamp * 0.001 * star.twinkleSpeed + star.twinkleOffset);
      const themeAlpha = activeTheme === "light" ? 0.82 : 1.04;
      const alpha = clamp((star.alpha + twinkleWave * star.twinkleAmount * normalizedTwinkle) * normalizedBrightness * themeAlpha, 0.15, 0.94);
      const glowAlpha = clamp(star.glow * normalizedBrightness * (0.88 + twinkleWave * 0.1), 0.025, 0.2);
      const glowRadius = star.radius * (star.layer === "near" ? 2.1 : star.layer === "mid" ? 1.75 : 1.45);

      context.fillStyle = rgba(palette.glow, glowAlpha);
      context.beginPath();
      context.arc(x, y, glowRadius, 0, Math.PI * 2);
      context.fill();

      context.fillStyle = rgba(palette.core, alpha);
      context.beginPath();
      context.arc(x, y, star.radius, 0, Math.PI * 2);
      context.fill();
    };

    const drawFrame = (timestamp: number) => {
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      const previousTime = lastTimeRef.current ?? timestamp;
      const dtSeconds = clamp((timestamp - previousTime) / 1000, 1 / 120, 1 / 24);
      lastTimeRef.current = timestamp;

      pointer.currentX = lerp(pointer.currentX, pointer.targetX, 0.085);
      pointer.currentY = lerp(pointer.currentY, pointer.targetY, 0.085);
      syncBackdropVariables(pointer.currentX, pointer.currentY);

      const parallaxX = pointer.currentX - 0.5;
      const parallaxY = pointer.currentY - 0.5;

      drawBackground(width, height);

      for (const star of starsRef.current) {
        updateStarPosition(star, width, height, dtSeconds);
        drawStar(star, timestamp, width, height, parallaxX, parallaxY);
      }

      frameRef.current = window.requestAnimationFrame(drawFrame);
    };

    const drawStatic = () => {
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      drawBackground(width, height);

      for (const star of starsRef.current) {
        drawStar(star, 0, width, height, 0, 0);
      }

      syncBackdropVariables(0.5, 0.5);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;

      const nextX = clamp(event.clientX / Math.max(window.innerWidth, 1), 0, 1);
      const nextY = clamp(event.clientY / Math.max(window.innerHeight, 1), 0, 1);

      pointer.targetX = lerp(pointer.targetX, nextX, 0.34);
      pointer.targetY = lerp(pointer.targetY, nextY, 0.34);
      syncBackdropVariables(pointer.targetX, pointer.targetY);
    };

    const resetPointer = () => {
      pointer.targetX = 0.5;
      pointer.targetY = 0.5;
    };

    resize();
    window.addEventListener("resize", resize);

    if (paused || reducedMotion) {
      drawStatic();
    } else {
      frameRef.current = window.requestAnimationFrame(drawFrame);
      window.addEventListener("pointermove", handlePointerMove, { passive: true });
      window.addEventListener("pointerleave", resetPointer);
    }

    return () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
      }
      lastTimeRef.current = null;
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", resetPointer);
    };
  }, [activeTheme, hue, normalizedBrightness, normalizedMaxStars, normalizedSpeed, normalizedTwinkle, paused, reducedMotion, transparent]);

  return <canvas aria-hidden="true" className={`fixed inset-0 h-full w-full ${className}`} ref={canvasRef} />;
}
