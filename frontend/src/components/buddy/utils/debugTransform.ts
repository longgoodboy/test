import { Vector3, type Object3D } from "three";
import type { BuddyModelRenderConfig } from "../types/buddyTypes";

declare global {
  interface Window {
    __BUDDY_HAND_PROP_DEBUG__?: Record<
      string,
      {
        object: Object3D;
        print: () => void;
        setPosition: (x: number, y: number, z: number) => void;
        setRotation: (x: number, y: number, z: number) => void;
        setScale: (x: number, y: number, z?: number) => void;
      }
    >;
  }
}

const ENABLE_BUDDY_DEBUG = false;

function debugBuddy(...args: unknown[]) {
  if (ENABLE_BUDDY_DEBUG) {
    console.debug(...args);
  }
}

export function logModelFit(fit: { height: number; minY: number }, modelConfig?: BuddyModelRenderConfig) {
  debugBuddy("[BuddyVRM] model fit", {
    height: Number(fit.height.toFixed(4)),
    minY: Number(fit.minY.toFixed(4)),
    scaleMultiplier: modelConfig?.scaleMultiplier ?? 1,
  });
}

export function logActionWorldScale(vrm: { scene: Object3D }, action: string) {
  const worldScale = new Vector3();
  vrm.scene.getWorldScale(worldScale);
  debugBuddy("[BuddyVRM] action change", {
    action,
    worldScale: [Number(worldScale.x.toFixed(4)), Number(worldScale.y.toFixed(4)), Number(worldScale.z.toFixed(4))],
  });
}

export function warnMissingHumanoidBone(boneName: string, context = "BuddyVRM") {
  console.warn(`[${context}] Missing humanoid bone: ${boneName}`);
}

export function logHandPropTransform(label: string, object?: Object3D | null) {
  if (!object) return;

  debugBuddy("[BuddyVRM] hand prop transform", {
    label,
    position: [Number(object.position.x.toFixed(4)), Number(object.position.y.toFixed(4)), Number(object.position.z.toFixed(4))],
    rotation: [Number(object.rotation.x.toFixed(4)), Number(object.rotation.y.toFixed(4)), Number(object.rotation.z.toFixed(4))],
    scale: [Number(object.scale.x.toFixed(4)), Number(object.scale.y.toFixed(4)), Number(object.scale.z.toFixed(4))],
  });
}

export function installHandPropDebug(label?: string, object?: Object3D | null) {
  if (typeof window === "undefined" || !object || !label) {
    return () => {};
  }

  const registry = (window.__BUDDY_HAND_PROP_DEBUG__ ??= {});
  registry[label] = {
    object,
    print() {
      logHandPropTransform(label, object);
    },
    setPosition(x, y, z) {
      object.position.set(x, y, z);
      logHandPropTransform(label, object);
    },
    setRotation(x, y, z) {
      object.rotation.set(x, y, z);
      logHandPropTransform(label, object);
    },
    setScale(x, y, z = x) {
      object.scale.set(x, y, z);
      logHandPropTransform(label, object);
    },
  };

  debugBuddy(`[BuddyVRM] hand prop debug ready: window.__BUDDY_HAND_PROP_DEBUG__.${label}`);

  return () => {
    if (window.__BUDDY_HAND_PROP_DEBUG__?.[label]) {
      delete window.__BUDDY_HAND_PROP_DEBUG__[label];
    }
  };
}
