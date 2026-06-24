export type BuddyExpression = "happy" | "sad" | "surprised" | "angry" | "relaxed" | "neutral" | "thinking" | "sleepy" | "focus" | "shy";

export type BuddyActionCategory = "touch" | "manual" | "idle" | "reward" | "voice" | "system" | "social" | "emotion" | "study" | "fun" | "special";

export type BuddyActionConfig = {
  id: string;
  label?: string;
  description?: string;
  clipName?: string;
  animation?: string;
  expression?: BuddyExpression | string;
  category?: BuddyActionCategory | string;
  unlockLevel?: number;
  unlockCondition?: string;
  touchSelectable?: boolean;
  manualSelectable?: boolean;
  ignoreUnlock?: boolean;
  cooldownMs?: number;
};

export type BuddyAnimationConfig = {
  id: string;
  name?: string;
  clipName?: string;
  file?: string;
  url?: string;
  loop?: boolean;
  durationMs?: number;
  fallback?: string;
};

export type RasenganHandPropConfig = {
  debugLabel?: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  forwardOffset?: number;
  launchDelay?: number;
  launchDirection?: [number, number, number];
  launchLifetime?: number;
  launchRise?: number;
  launchSpeed?: number;
  spinSpeed?: number;
  travel?: number;
  travelSpeed?: number;
  url?: string;
  visibleActions?: string[];
};

export type BuddyModelConfig = {
  id: string;
  name: string;
  modelUrl: string;
  previewUrl?: string;
  thumbnailUrl?: string;
  defaultScale?: number;
  defaultPosition?: [number, number, number];
  defaultRotation?: [number, number, number];
  unlockedByDefault?: boolean;
  unlockLevel?: number;
};

export type BuddyModelRenderConfig = {
  ambientIntensity?: number;
  keyLightIntensity?: number;
  preferProceduralOnly?: boolean;
  rimLightIntensity?: number;
  rotationY?: number;
  scaleMultiplier?: number;
  suspendSpringBonesOnLoadMs?: number;
  targetHeight?: number;
  yOffset?: number;
  handProps?: {
    rasengan?: RasenganHandPropConfig;
  };
};

export type BuddyAccent = "cyan" | "violet" | "amber" | "indigo" | "rose" | "emerald" | "yellow" | "stone";
