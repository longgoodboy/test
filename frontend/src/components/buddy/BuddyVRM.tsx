import React from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimationAction, AnimationClip, AnimationMixer, FrontSide, Group, LoopOnce, LoopRepeat, Mesh, Object3D, type Material, type Quaternion, type Euler, type Vector3 } from "three";
import { NarutoVRM } from "./NarutoVRM";
import { ACTION_LIBRARY, DEFAULT_ACTION } from "./config/buddyActions";
import { DEFAULT_VRM_URL, MODEL_CONFIGS, NARUTO_VRM_URL, resolveCanonicalVRMUrl } from "./config/buddyModels";
import type { BuddyInteractionZone } from "./actions/buddyActionResolver";
import type { BuddyModelRenderConfig } from "./types/buddyTypes";
import { logActionWorldScale } from "./utils/debugTransform";
import { getStableModelFit, type StableModelFit } from "./utils/fitVRMModel";
import { loadMixamoAnimationClip } from "./utils/loadMixamoAnimation";
import { getCachedVRMModelState, loadVRMModel, type VrmLike } from "./utils/loadVRMModel";
import { loadVRMAClip } from "./utils/loadVRMAClip";
import { sanitizeVRMClip } from "./utils/sanitizeAnimationClip";

type LoadedActionMap = Record<string, AnimationClip>;
type LoadingActionMap = Record<string, boolean>;
type ResolvedActionMap = Record<string, boolean>;
type CleanupFn = () => void;
type PointerGesture = { dragging: boolean; pointerId: number | null; startX: number; startY: number };
type AnchorSnapshot<TNode extends Object3D> = {
  node: TNode;
  position: Vector3;
  rotation?: Euler;
  quaternion?: Quaternion;
  scale: Vector3;
};
type AnchorState = {
  group: AnchorSnapshot<Group> | null;
  scene: AnchorSnapshot<Object3D> | null;
};
type RuntimeMaterial = Material & {
  alphaToCoverage?: boolean;
  emissiveIntensity?: number;
  envMapIntensity?: number;
  isOutline?: boolean;
  matcapFactor?: number | { multiplyScalar: (value: number) => void };
  metalness?: number;
  name?: string;
  needsUpdate: boolean;
  outlineLightingMixFactor?: number;
  outlineWidthFactor?: number;
  outlineWidthMode?: string;
  parametricRimFresnelPowerFactor?: number;
  parametricRimLiftFactor?: number;
  rimLightingMixFactor?: number;
  roughness?: number;
  shadeColorFactor?: { multiplyScalar: (value: number) => void };
  shadingShiftFactor?: number;
  shadingToonyFactor?: number;
  specularIntensity?: number;
  transparent?: boolean;
};
type RuntimeMesh = Mesh & { material: Material | Material[] | null; userData: Record<string, unknown> };
type MaterialTuningContext = {
  meshName?: string;
  modelId?: string;
  vrmUrl?: string;
};
type BuddyMotionClipRequest = {
  actionName: string;
  format: "mixamo-fbx" | "vrma";
  url: string;
  vrm: VrmLike;
  vrmUrl: string;
};
type VRMModelState = {
  error: Error | null;
  loading: boolean;
  vrm: VrmLike | null;
};
type VRMAvatarProps = {
  actionNonce: number;
  autoEnterOnMount?: boolean;
  currentAction: string;
  currentExpression: string;
  entranceSequenceId?: number;
  loadedActions: LoadedActionMap;
  modelId?: string;
  modelConfig: BuddyModelRenderConfig;
  onActionFinished?: ((actionName: string) => void) | null;
  onBuddyInteraction?: ((zone: BuddyInteractionZone) => void) | null;
  onReady?: (() => void) | null;
  proceduralEnabled?: boolean;
  resolvedActions: ResolvedActionMap;
  vrm: VrmLike;
  vrmUrl: string;
};
type BuddyVRMProps = {
  actionNonce?: number;
  autoEnterOnMount?: boolean;
  currentAction?: string;
  currentExpression?: string;
  entranceSequenceId?: number;
  modelId?: string;
  onActionFinished?: ((actionName: string) => void) | null;
  onBuddyInteraction?: ((zone: BuddyInteractionZone) => void) | null;
  onReady?: (() => void) | null;
  onStateChange?: ((state: {
    error: Error | null;
    loading: boolean;
    loadingActions: LoadingActionMap;
    progress: number;
    requiresContinuousRender: boolean;
    visibleReady: boolean;
    warmingUp: boolean;
  }) => void) | null;
  proceduralFallback?: boolean;
  vrmUrl?: string;
};

const MOTION_CLIP_CACHE = new Map<string, Promise<AnimationClip | null>>();
const IMMEDIATE_ACTIONS = [DEFAULT_ACTION, "catwalk"];
const DEFERRED_CORE_ACTIONS = ["talking"];
const COMMON_ACTIONS = ["pose", "relax", "thinking", "lookAround", "greeting", "clapping", "goodbye"];
const RARE_ACTIONS = new Set(["rasengan", "spin", "shoot", "squat", "jump", "angry", "surprised"]);
const ACTION_CROSSFADE_SECONDS = 0.32;
const ACTION_STOP_DELAY_MS = 420;
const ENABLE_BUDDY_DEBUG = false;
const ENTRANCE_START_X = -4.2;
const ENTRANCE_START_ROTATION_Y = 0.26;

function debugBuddy(...args: unknown[]) {
  if (ENABLE_BUDDY_DEBUG) {
    console.debug(...args);
  }
}

function scheduleBackgroundTask(task: () => Promise<void> | void, delay = 0): CleanupFn {
  const timeoutId = window.setTimeout(() => {
    void task();
  }, delay);

  return () => window.clearTimeout(timeoutId);
}

function getMotionClipCacheKey(vrmUrl: string, url: string, format: "mixamo-fbx" | "vrma") {
  return `${format}::${vrmUrl}::${url}`;
}

async function loadCachedMotionClip({ actionName, format, url, vrm, vrmUrl }: BuddyMotionClipRequest) {
  const cacheKey = getMotionClipCacheKey(vrmUrl, url, format);

  if (!MOTION_CLIP_CACHE.has(cacheKey)) {
    MOTION_CLIP_CACHE.set(
      cacheKey,
      (async () => {
        try {
          const clip = format === "mixamo-fbx" ? await loadMixamoAnimationClip(url, vrm) : await loadVRMAClip(url, vrm);
          return sanitizeVRMClip(clip);
        } catch (error) {
          console.warn(`Failed to load motion clip for ${actionName}`, error);
          return null;
        }
      })(),
    );
  }

  return MOTION_CLIP_CACHE.get(cacheKey)!;
}

function useVRMModel(vrmUrl: string, modelId?: string): VRMModelState & { vrmUrl: string } {
  const canonicalVrmUrl = useMemo(() => resolveCanonicalVRMUrl(vrmUrl, modelId), [modelId, vrmUrl]);
  const [state, setState] = useState<VRMModelState>(() => getCachedVRMModelState(canonicalVrmUrl));
  const requestIdRef = useRef(0);
  const previousVrmUrlRef = useRef(canonicalVrmUrl);

  useEffect(() => {
    if (previousVrmUrlRef.current === canonicalVrmUrl && state.vrm) {
      return undefined;
    }

    let cancelled = false;
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    previousVrmUrlRef.current = canonicalVrmUrl;

    const cachedState = getCachedVRMModelState(canonicalVrmUrl);
    setState(cachedState);

    (async () => {
      try {
        const vrm = await loadVRMModel(canonicalVrmUrl);

        if (cancelled || requestIdRef.current !== requestId) return;

        setState({ error: null, loading: false, vrm });
      } catch (error) {
        if (cancelled || requestIdRef.current !== requestId) return;

        console.error("Failed to load VRM model", { error, vrmUrl: canonicalVrmUrl });
        setState({ error: error instanceof Error ? error : new Error(String(error)), loading: false, vrm: null });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [canonicalVrmUrl, state.vrm]);

  return {
    ...state,
    vrmUrl: canonicalVrmUrl,
  };
}

function stripVRMOutlineMaterial(material: Material | Material[] | null | undefined) {
  if (!material) {
    return material;
  }

  const applyBaseTweaks = (candidate: Material | null | undefined) => {
    if (!candidate) {
      return candidate;
    }

    const runtimeMaterial = candidate as RuntimeMaterial;

    if ("outlineWidthFactor" in runtimeMaterial) {
      runtimeMaterial.outlineWidthFactor = 0;
    }

    if ("outlineWidthMode" in runtimeMaterial) {
      runtimeMaterial.outlineWidthMode = "none";
    }

    if ("outlineLightingMixFactor" in runtimeMaterial) {
      runtimeMaterial.outlineLightingMixFactor = 0;
    }

    if ("shadingToonyFactor" in runtimeMaterial) {
      runtimeMaterial.shadingToonyFactor = Math.min(runtimeMaterial.shadingToonyFactor ?? 1, 0.42);
    }

    if ("shadingShiftFactor" in runtimeMaterial) {
      runtimeMaterial.shadingShiftFactor = Math.max(runtimeMaterial.shadingShiftFactor ?? 0, -0.02);
    }

    runtimeMaterial.side = FrontSide;

    if ("alphaToCoverage" in runtimeMaterial && runtimeMaterial.transparent) {
      runtimeMaterial.alphaToCoverage = true;
    }

    runtimeMaterial.needsUpdate = true;
    return runtimeMaterial;
  };

  if (Array.isArray(material)) {
    const baseMaterials = material.filter((candidate) => !(candidate as RuntimeMaterial | undefined)?.isOutline).map(applyBaseTweaks);
    return baseMaterials.length > 0 ? baseMaterials : material.map(applyBaseTweaks);
  }

  if ((material as RuntimeMaterial).isOutline) {
    return null;
  }

  return applyBaseTweaks(material);
}

function softenGlobalVRMMaterial(material: Material | Material[] | null | undefined, context: MaterialTuningContext = {}) {
  if (!material) {
    return;
  }

  const materials = Array.isArray(material) ? material : [material];

  let changedCount = 0;

  materials.forEach((candidate) => {
    if (!candidate) {
      return;
    }

    const runtimeMaterial = candidate as RuntimeMaterial;

    let changed = false;

    if ("rimLightingMixFactor" in runtimeMaterial && typeof runtimeMaterial.rimLightingMixFactor === "number") {
      runtimeMaterial.rimLightingMixFactor *= 0.5;
      changed = true;
    }

    if ("parametricRimFresnelPowerFactor" in runtimeMaterial && typeof runtimeMaterial.parametricRimFresnelPowerFactor === "number") {
      runtimeMaterial.parametricRimFresnelPowerFactor *= 0.6;
      changed = true;
    }

    if ("parametricRimLiftFactor" in runtimeMaterial && typeof runtimeMaterial.parametricRimLiftFactor === "number") {
      runtimeMaterial.parametricRimLiftFactor *= 0.55;
      changed = true;
    }

    if ("outlineLightingMixFactor" in runtimeMaterial && typeof runtimeMaterial.outlineLightingMixFactor === "number") {
      runtimeMaterial.outlineLightingMixFactor *= 0.6;
      changed = true;
    }

    if ("matcapFactor" in runtimeMaterial) {
      if (runtimeMaterial.matcapFactor && typeof runtimeMaterial.matcapFactor !== "number" && "multiplyScalar" in runtimeMaterial.matcapFactor) {
        runtimeMaterial.matcapFactor.multiplyScalar(0.5);
        changed = true;
      } else if (typeof runtimeMaterial.matcapFactor === "number") {
        runtimeMaterial.matcapFactor *= 0.5;
        changed = true;
      }
    }

    if ("envMapIntensity" in runtimeMaterial && typeof runtimeMaterial.envMapIntensity === "number") {
      runtimeMaterial.envMapIntensity *= 0.5;
      changed = true;
    }

    if ("specularIntensity" in runtimeMaterial && typeof runtimeMaterial.specularIntensity === "number") {
      runtimeMaterial.specularIntensity *= 0.45;
      changed = true;
    }

    if ("emissiveIntensity" in runtimeMaterial && typeof runtimeMaterial.emissiveIntensity === "number") {
      runtimeMaterial.emissiveIntensity *= 0.55;
      changed = true;
    }

    if ("roughness" in runtimeMaterial && typeof runtimeMaterial.roughness === "number") {
      runtimeMaterial.roughness = Math.min(1, runtimeMaterial.roughness + 0.18);
      changed = true;
    }

    if ("metalness" in runtimeMaterial && typeof runtimeMaterial.metalness === "number") {
      runtimeMaterial.metalness *= 0.65;
      changed = true;
    }

    if (changed) {
      changedCount += 1;
      runtimeMaterial.needsUpdate = true;
    }
  });

  return changedCount;
}

function isHairLikeName(value: unknown) {
  if (typeof value !== "string") {
    return false;
  }

  return /(hair|bang|fringe|fronthair|backhair|sidehair|ahoge|tail|twintail)/i.test(value);
}

function softenHairMaterial(material: Material | Material[] | null | undefined, context: MaterialTuningContext = {}) {
  if (!material) {
    return;
  }

  const materials = Array.isArray(material) ? material : [material];

  let changedCount = 0;

  materials.forEach((candidate) => {
    if (!candidate) {
      return;
    }

    const runtimeMaterial = candidate as RuntimeMaterial;

    const looksLikeHair = isHairLikeName(runtimeMaterial.name) || isHairLikeName(context.meshName);
    if (!looksLikeHair) {
      return;
    }

    if ("rimLightingMixFactor" in runtimeMaterial && typeof runtimeMaterial.rimLightingMixFactor === "number") {
      runtimeMaterial.rimLightingMixFactor *= 0.35;
    }

    if ("parametricRimFresnelPowerFactor" in runtimeMaterial && typeof runtimeMaterial.parametricRimFresnelPowerFactor === "number") {
      runtimeMaterial.parametricRimFresnelPowerFactor *= 0.45;
    }

    if ("parametricRimLiftFactor" in runtimeMaterial && typeof runtimeMaterial.parametricRimLiftFactor === "number") {
      runtimeMaterial.parametricRimLiftFactor *= 0.45;
    }

    if ("matcapFactor" in runtimeMaterial) {
      if (runtimeMaterial.matcapFactor && typeof runtimeMaterial.matcapFactor !== "number" && "multiplyScalar" in runtimeMaterial.matcapFactor) {
        runtimeMaterial.matcapFactor.multiplyScalar(0.35);
      } else if (typeof runtimeMaterial.matcapFactor === "number") {
        runtimeMaterial.matcapFactor *= 0.35;
      }
    }

    if ("shadeColorFactor" in runtimeMaterial && runtimeMaterial.shadeColorFactor?.multiplyScalar) {
      runtimeMaterial.shadeColorFactor.multiplyScalar(0.94);
    }

    if ("envMapIntensity" in runtimeMaterial && typeof runtimeMaterial.envMapIntensity === "number") {
      runtimeMaterial.envMapIntensity *= 0.35;
    }

    if ("specularIntensity" in runtimeMaterial && typeof runtimeMaterial.specularIntensity === "number") {
      runtimeMaterial.specularIntensity *= 0.25;
    }

    if ("emissiveIntensity" in runtimeMaterial && typeof runtimeMaterial.emissiveIntensity === "number") {
      runtimeMaterial.emissiveIntensity *= 0.3;
    }

    if ("metalness" in runtimeMaterial && typeof runtimeMaterial.metalness === "number") {
      runtimeMaterial.metalness *= 0.4;
    }

    if ("roughness" in runtimeMaterial && typeof runtimeMaterial.roughness === "number") {
      runtimeMaterial.roughness = Math.min(1, runtimeMaterial.roughness + 0.24);
    }

    runtimeMaterial.needsUpdate = true;
    changedCount += 1;
  });

  if (changedCount > 0) {
    debugBuddy("[BuddyVRM] softened hair materials", {
      materialCount: changedCount,
      meshName: context.meshName,
      modelId: context.modelId,
      vrmUrl: context.vrmUrl,
    });
  }

  return changedCount;
}

function tuneVRMModelMaterials(vrm: VrmLike, context: MaterialTuningContext = {}) {
  let meshCount = 0;
  let materialCount = 0;
  let hairMaterialCount = 0;
  let outlineMaterialCount = 0;

  vrm.scene.traverse((node) => {
    const meshNode = node as RuntimeMesh;
    if (!meshNode.isMesh) {
      return;
    }

    meshCount += 1;
    const materialBefore = Array.isArray(meshNode.material) ? meshNode.material.length : meshNode.material ? 1 : 0;
    const sanitizedMaterial = stripVRMOutlineMaterial(meshNode.material);
    if (sanitizedMaterial) {
      meshNode.material = Array.isArray(sanitizedMaterial)
        ? sanitizedMaterial.filter((material): material is Material => Boolean(material))
        : sanitizedMaterial;
    }

    const materialAfter = Array.isArray(meshNode.material) ? meshNode.material.length : meshNode.material ? 1 : 0;
    outlineMaterialCount += Math.max(0, materialBefore - materialAfter);
    materialCount += softenGlobalVRMMaterial(meshNode.material, {
      meshName: meshNode.name,
      modelId: context.modelId,
      vrmUrl: context.vrmUrl,
    }) ?? 0;
    hairMaterialCount += softenHairMaterial(meshNode.material, {
      meshName: meshNode.name,
      modelId: context.modelId,
      vrmUrl: context.vrmUrl,
    }) ?? 0;

    meshNode.castShadow = true;
    meshNode.receiveShadow = true;
  });

  debugBuddy("[BuddyVRM] material tuning summary", {
    hairMaterialCount,
    materialCount,
    meshCount,
    modelId: context.modelId,
    outlineMaterialCount,
    vrmUrl: context.vrmUrl,
  });
}

function VRMAvatar({
  actionNonce,
  autoEnterOnMount = false,
  currentAction,
  currentExpression,
  entranceSequenceId = 0,
  loadedActions,
  modelId,
  modelConfig,
  onActionFinished,
  onBuddyInteraction,
  onReady,
  proceduralEnabled,
  resolvedActions,
  vrm,
  vrmUrl,
}: VRMAvatarProps) {
  const entranceGroupRef = useRef<Group | null>(null);
  const groupRef = useRef<Group | null>(null);
  const mixerRef = useRef<AnimationMixer | null>(null);
  const activeActionRef = useRef<AnimationAction | null>(null);
  const createdActionsRef = useRef<Map<string, AnimationAction>>(new Map());
  const springBoneRestoreRef = useRef<CleanupFn | null>(null);
  const springBoneResumeTimeoutRef = useRef(0);
  const onActionFinishedRef = useRef<((actionName: string) => void) | null | undefined>(onActionFinished);
  const currentActionRef = useRef(DEFAULT_ACTION);
  const currentSourceRef = useRef("clip");
  const proceduralRef = useRef({ action: DEFAULT_ACTION, elapsed: 0 });
  const anchorRef = useRef<AnchorState>({
    group: null,
    scene: null,
  });
  const entranceMotionRef = useRef({
    active: false,
    elapsed: 0,
    fromRotationY: ENTRANCE_START_ROTATION_Y,
    fromX: ENTRANCE_START_X,
    targetRotationY: 0,
    targetX: 0,
  });
  const lastEntranceSequenceIdRef = useRef(0);
  const hasNotifiedReadyRef = useRef(false);
  const [isScenePrimed, setIsScenePrimed] = useState(false);
  const [fit, setFit] = useState<StableModelFit | null>(null);
  const pointerGestureRef = useRef<PointerGesture>({ dragging: false, pointerId: null, startX: 0, startY: 0 });
  const proceduralBones = useMemo(() => {
    const humanoid = vrm?.humanoid;

    if (!humanoid) {
      return {};
    }

    return {
      chest: humanoid.getNormalizedBoneNode("chest"),
      head: humanoid.getNormalizedBoneNode("head"),
      leftLowerArm: humanoid.getNormalizedBoneNode("leftLowerArm"),
      leftUpperArm: humanoid.getNormalizedBoneNode("leftUpperArm"),
      leftUpperLeg: humanoid.getNormalizedBoneNode("leftUpperLeg"),
      neck: humanoid.getNormalizedBoneNode("neck"),
      rightLowerArm: humanoid.getNormalizedBoneNode("rightLowerArm"),
      rightUpperArm: humanoid.getNormalizedBoneNode("rightUpperArm"),
      rightUpperLeg: humanoid.getNormalizedBoneNode("rightUpperLeg"),
      spine: humanoid.getNormalizedBoneNode("spine"),
    };
  }, [vrm]);

  const DRAG_THRESHOLD_PX = 10;

  const handlePointerDown = (event: ThreeEvent<PointerEvent>) => {
    pointerGestureRef.current = { dragging: false, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY };
  };

  const handlePointerMove = (event: ThreeEvent<PointerEvent>) => {
    const gesture = pointerGestureRef.current;
    if (gesture.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) > DRAG_THRESHOLD_PX) gesture.dragging = true;
  };

  const handlePointerUp = (event: ThreeEvent<PointerEvent>) => {
    const gesture = pointerGestureRef.current;
    pointerGestureRef.current = { dragging: false, pointerId: null, startX: 0, startY: 0 };
    if (gesture.pointerId !== event.pointerId || gesture.dragging) return;
    const zone = (event.object.userData?.buddyInteractionZone ?? "body") as BuddyInteractionZone;
    event.stopPropagation();
    onBuddyInteraction?.(zone);
  };

  const renderInteractionHitboxes = () => {
    const height = modelConfig?.targetHeight ?? 2.1;
    const zones = [
      { id: "head", position: [0, height * 0.92, 0] as [number, number, number], size: [height * 0.28, height * 0.16, height * 0.28] as [number, number, number] },
      { id: "face", position: [0, height * 0.79, height * 0.08] as [number, number, number], size: [height * 0.25, height * 0.13, height * 0.22] as [number, number, number] },
      { id: "left_hand", position: [-height * 0.27, height * 0.56, 0] as [number, number, number], size: [height * 0.16, height * 0.28, height * 0.2] as [number, number, number] },
      { id: "right_hand", position: [height * 0.27, height * 0.56, 0] as [number, number, number], size: [height * 0.16, height * 0.28, height * 0.2] as [number, number, number] },
      { id: "body", position: [0, height * 0.47, 0] as [number, number, number], size: [height * 0.38, height * 0.5, height * 0.24] as [number, number, number] },
      { id: "private", position: [0, height * 0.26, height * 0.06] as [number, number, number], size: [height * 0.18, height * 0.16, height * 0.16] as [number, number, number] },
      { id: "feet", position: [0, height * 0.1, 0] as [number, number, number], size: [height * 0.34, height * 0.2, height * 0.24] as [number, number, number] },
    ];

    return zones.map((zone) => (
      <mesh
        key={zone.id}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        position={zone.position}
        userData={{ buddyInteractionZone: zone.id }}
      >
        <boxGeometry args={zone.size} />
        <meshBasicMaterial color="#ffffff" depthWrite={false} opacity={0} transparent />
      </mesh>
    ));
  };

  useEffect(() => {
    onActionFinishedRef.current = onActionFinished;
  }, [onActionFinished]);

  useEffect(() => {
    if (!fit || hasNotifiedReadyRef.current) {
      return;
    }

    hasNotifiedReadyRef.current = true;
    onReady?.();
  }, [fit, onReady]);

  const resetNodeTransform = (node: Object3D | null | undefined) => {
    if (!node) return;
    node.position.set(0, 0, 0);
    node.rotation.set(0, 0, 0);
    node.scale.set(1, 1, 1);
  };

  const resetRuntimeState = (sceneToRemove?: Object3D | null) => {
    const mixer = mixerRef.current;

    if (springBoneResumeTimeoutRef.current) {
      window.clearTimeout(springBoneResumeTimeoutRef.current);
      springBoneResumeTimeoutRef.current = 0;
    }

    if (springBoneRestoreRef.current) {
      springBoneRestoreRef.current();
      springBoneRestoreRef.current = null;
    }

    activeActionRef.current?.stop();
    mixer?.stopAllAction();
    createdActionsRef.current.forEach((action) => {
      action.stop();
      action.enabled = false;
    });
    createdActionsRef.current.clear();
    if (mixer && sceneToRemove) {
      mixer.uncacheRoot(sceneToRemove);
    }

    activeActionRef.current = null;
    currentActionRef.current = DEFAULT_ACTION;
    currentSourceRef.current = "clip";
    proceduralRef.current = { action: DEFAULT_ACTION, elapsed: 0 };
    entranceMotionRef.current.active = false;
    entranceMotionRef.current.elapsed = 0;
    hasNotifiedReadyRef.current = false;
    mixerRef.current = null;

    resetNodeTransform(entranceGroupRef.current);
    resetNodeTransform(groupRef.current);

    if (sceneToRemove?.parent) {
      sceneToRemove.parent.remove(sceneToRemove);
    }

    debugBuddy("[BuddyVRM] cleared previous model runtime", {
      clearedModelId: modelId ?? vrmUrl,
      hadMixer: Boolean(mixer),
      sceneDetached: Boolean(sceneToRemove),
    });
  };

  useEffect(() => {
    if (!vrm) return undefined;

    resetRuntimeState();
    setIsScenePrimed(false);
    setFit(null);

    const springBoneManager = vrm.springBoneManager;
    const suspendSpringBonesOnLoadMs = modelConfig?.suspendSpringBonesOnLoadMs ?? 0;
    if (suspendSpringBonesOnLoadMs > 0 && springBoneManager && typeof springBoneManager.update === "function") {
      const originalUpdate = springBoneManager.update.bind(springBoneManager);

      springBoneManager.reset?.();
      springBoneManager.update = () => {};

      springBoneRestoreRef.current = () => {
        springBoneManager.update = originalUpdate;
        springBoneManager.reset?.();
      };

      springBoneResumeTimeoutRef.current = window.setTimeout(() => {
        springBoneRestoreRef.current?.();
        springBoneRestoreRef.current = null;
        springBoneResumeTimeoutRef.current = 0;
      }, suspendSpringBonesOnLoadMs);
    }

    tuneVRMModelMaterials(vrm, {
      modelId: modelId ?? vrmUrl,
      vrmUrl,
    });

    let idleCallbackId = 0;
    let timeoutId = 0;

    const runInitialFit = () => {
      vrm.update(0);
      vrm.springBoneManager?.reset?.();
      setFit(getStableModelFit(vrm, modelConfig));
    };

    if (typeof window.requestIdleCallback === "function") {
      idleCallbackId = window.requestIdleCallback(runInitialFit, { timeout: 120 });
    } else {
      timeoutId = window.setTimeout(runInitialFit, 0);
    }

    vrm.scene.userData.isBuddyModelRoot = true;
    vrm.scene.userData.renderedModelId = modelId ?? vrmUrl;

    anchorRef.current = {
      group: groupRef.current
        ? {
            node: groupRef.current,
            position: groupRef.current.position.clone(),
            rotation: groupRef.current.rotation.clone(),
            scale: groupRef.current.scale.clone(),
          }
        : null,
      scene: {
        node: vrm.scene,
        position: vrm.scene.position.clone(),
        quaternion: vrm.scene.quaternion.clone(),
        scale: vrm.scene.scale.clone(),
      },
    };

    const mixer = new AnimationMixer(vrm.scene);
    mixerRef.current = mixer;

    debugBuddy("[BuddyVRM] mounted model", {
      renderedModelId: modelId ?? vrmUrl,
      sceneName: vrm.scene.name || "unnamed-scene",
      vrmUrl,
    });

    const handleFinished = () => {
      const actionName = currentActionRef.current;
      const actionConfig = ACTION_LIBRARY[actionName] ?? ACTION_LIBRARY[DEFAULT_ACTION];

      if (!actionConfig.loop) {
        onActionFinishedRef.current?.(actionName);
      }
    };

    mixer.addEventListener("finished", handleFinished);

    return () => {
      if (idleCallbackId) {
        window.cancelIdleCallback?.(idleCallbackId);
      }
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
      mixer.removeEventListener("finished", handleFinished);
      resetRuntimeState(vrm.scene);
    };
  }, [modelConfig, modelId, vrm, vrmUrl]);

  useEffect(() => {
    if (!vrm || !mixerRef.current) return;

    const nextAction = ACTION_LIBRARY[currentAction] ? currentAction : DEFAULT_ACTION;
    const proceduralOnly = modelConfig?.preferProceduralOnly ?? false;
    const nextClip = loadedActions[nextAction] ?? null;
    const idleClip = loadedActions[DEFAULT_ACTION] ?? null;
    const actionConfig = ACTION_LIBRARY[nextAction] ?? ACTION_LIBRARY[DEFAULT_ACTION];
    const mixer = mixerRef.current;
    const isClipPending = actionConfig.useClip && !nextClip && !resolvedActions[nextAction];
    currentActionRef.current = nextAction;

    logActionWorldScale(vrm, nextAction);

    const stopNonActiveActions = (activeAction: AnimationAction | null = null) => {
      createdActionsRef.current.forEach((candidateAction) => {
        if (!candidateAction || candidateAction === activeAction) {
          return;
        }

        candidateAction.fadeOut(ACTION_CROSSFADE_SECONDS);
        window.setTimeout(() => {
          if (activeActionRef.current === candidateAction) {
            return;
          }

          candidateAction.stop();
          candidateAction.enabled = false;
        }, ACTION_STOP_DELAY_MS);
      });
    };

    const getOrCreateAction = (actionName: string, clip: AnimationClip) => {
      const cachedAction = createdActionsRef.current.get(actionName);
      if (cachedAction) {
        return cachedAction;
      }

      const createdAction = mixer.clipAction(clip);
      createdActionsRef.current.set(actionName, createdAction);
      return createdAction;
    };

    if (proceduralOnly) {
      activeActionRef.current?.fadeOut(ACTION_CROSSFADE_SECONDS);
      stopNonActiveActions();
      activeActionRef.current = null;
      currentSourceRef.current = proceduralEnabled ? "procedural" : "idle";
      proceduralRef.current = { action: nextAction, elapsed: 0 };
      return;
    }

    if (isClipPending) {
      return;
    }

    if (actionConfig.useClip && nextClip) {
      const action = getOrCreateAction(nextAction, nextClip);
      const previousAction = activeActionRef.current;
      action.reset();
      action.enabled = true;
      action.clampWhenFinished = !actionConfig.loop;
      action.setLoop(actionConfig.loop ? LoopRepeat : LoopOnce, actionConfig.loop ? Infinity : 1);
      action.fadeIn(ACTION_CROSSFADE_SECONDS);
      action.play();

      if (previousAction && previousAction !== action) {
        previousAction.fadeOut(ACTION_CROSSFADE_SECONDS);
      }

      stopNonActiveActions(action);
      activeActionRef.current = action;
      currentSourceRef.current = "clip";
      proceduralRef.current = { action: nextAction, elapsed: 0 };
      debugBuddy("[BuddyVRM] action switched", {
        activeActionCount: Array.from(createdActionsRef.current.values()).filter((candidate) => candidate?.enabled && candidate.weight > 0).length,
        action: nextAction,
        modelId,
        source: "clip",
        vrmUrl,
      });
      return;
    }

    if (!actionConfig.loop && ACTION_LIBRARY[DEFAULT_ACTION].useClip && idleClip) {
      const idleAction = getOrCreateAction(DEFAULT_ACTION, idleClip);
      const previousAction = activeActionRef.current;
      idleAction.reset();
      idleAction.enabled = true;
      idleAction.clampWhenFinished = false;
      idleAction.setLoop(LoopRepeat, Infinity);
      idleAction.fadeIn(ACTION_CROSSFADE_SECONDS);
      idleAction.play();

      if (previousAction && previousAction !== idleAction) {
        previousAction.fadeOut(ACTION_CROSSFADE_SECONDS);
      }

      stopNonActiveActions(idleAction);
      activeActionRef.current = idleAction;
      currentSourceRef.current = "clip";
      proceduralRef.current = { action: DEFAULT_ACTION, elapsed: 0 };
      debugBuddy("[BuddyVRM] action switched", {
        activeActionCount: Array.from(createdActionsRef.current.values()).filter((candidate) => candidate?.enabled && candidate.weight > 0).length,
        action: DEFAULT_ACTION,
        modelId,
        source: "idle-fallback",
        vrmUrl,
      });
      onActionFinishedRef.current?.(nextAction);
      return;
    }

    activeActionRef.current?.fadeOut(ACTION_CROSSFADE_SECONDS);
    stopNonActiveActions();
    activeActionRef.current = null;
    currentSourceRef.current = proceduralEnabled ? "procedural" : "idle";
    proceduralRef.current = { action: nextAction, elapsed: 0 };
    debugBuddy("[BuddyVRM] action switched", {
      activeActionCount: 0,
      action: nextAction,
      modelId,
      source: currentSourceRef.current,
      vrmUrl,
    });
  }, [
    actionNonce,
    currentAction,
    loadedActions[DEFAULT_ACTION],
    loadedActions[currentAction],
    modelId,
    modelConfig?.preferProceduralOnly,
    proceduralEnabled,
    resolvedActions[currentAction],
    vrm,
  ]);

  const scale = fit ? (modelConfig?.targetHeight ?? 2.1) / fit.height : 1;

  useEffect(() => {
    if (!groupRef.current) return;

    anchorRef.current.group = {
      node: groupRef.current,
      position: groupRef.current.position.clone(),
      rotation: groupRef.current.rotation.clone(),
      scale: groupRef.current.scale.clone(),
    };
  }, [scale]);

  useLayoutEffect(() => {
    if (!fit || !entranceGroupRef.current || !groupRef.current) {
      return;
    }

    if (autoEnterOnMount && entranceSequenceId === 0 && lastEntranceSequenceIdRef.current === 0) {
      entranceGroupRef.current.position.set(ENTRANCE_START_X, 0, 0);
      entranceGroupRef.current.rotation.set(0, ENTRANCE_START_ROTATION_Y, 0);
      setIsScenePrimed(false);
    } else {
      entranceGroupRef.current.position.set(0, 0, 0);
      entranceGroupRef.current.rotation.set(0, 0, 0);
      setIsScenePrimed(true);
    }
  }, [autoEnterOnMount, entranceSequenceId, fit, vrm]);

  useEffect(() => {
    if (!entranceGroupRef.current) {
      return;
    }

    if (!entranceSequenceId || entranceSequenceId === lastEntranceSequenceIdRef.current) {
      return;
    }

    lastEntranceSequenceIdRef.current = entranceSequenceId;
    entranceMotionRef.current = {
      active: true,
      elapsed: 0,
      fromRotationY: ENTRANCE_START_ROTATION_Y,
      fromX: ENTRANCE_START_X,
      targetRotationY: 0,
      targetX: 0,
    };

    entranceGroupRef.current.position.set(ENTRANCE_START_X, 0, 0);
    entranceGroupRef.current.rotation.set(0, ENTRANCE_START_ROTATION_Y, 0);
    setIsScenePrimed(true);
  }, [entranceSequenceId]);

  const lockAnchorTransform = () => {
    const { group, scene } = anchorRef.current;

    if (group?.node) {
      group.node.position.copy(group.position);
      if (group.rotation) {
        group.node.rotation.copy(group.rotation);
      }
      group.node.scale.copy(group.scale);
    }

    if (scene?.node) {
      scene.node.position.copy(scene.position);
      if (scene.quaternion) {
        scene.node.quaternion.copy(scene.quaternion);
      }
      scene.node.scale.copy(scene.scale);
    }
  };

  useFrame((_, delta) => {
    if (!vrm) return;
    const safeDelta = Math.min(delta, 1 / 30);

    const mixer = mixerRef.current;
    const {
      chest,
      head,
      leftLowerArm,
      leftUpperArm,
      leftUpperLeg,
      neck,
      rightLowerArm,
      rightUpperArm,
      rightUpperLeg,
      spine,
    } = proceduralBones;

    mixer?.update(safeDelta);
    lockAnchorTransform();

    const updateEntranceMotion = () => {
      const entranceMotion = entranceMotionRef.current;
      const entranceGroup = entranceGroupRef.current;

      if (!entranceGroup) {
        return;
      }

      if (entranceMotion.active) {
        entranceMotion.elapsed += safeDelta;
        const duration = ACTION_LIBRARY.catwalk.oneShotDuration;
        const t = Math.min(entranceMotion.elapsed / duration, 1);
        const eased = 1 - (1 - t) * (1 - t);

        entranceGroup.position.x = entranceMotion.fromX + (entranceMotion.targetX - entranceMotion.fromX) * eased;
        entranceGroup.rotation.y = entranceMotion.fromRotationY + (entranceMotion.targetRotationY - entranceMotion.fromRotationY) * eased;

        if (t >= 1) {
          entranceMotion.active = false;
          entranceGroup.position.x = 0;
          entranceGroup.rotation.y = 0;
        }
      } else {
        entranceGroup.position.x = 0;
        entranceGroup.rotation.y = 0;
      }
    };

    if (currentSourceRef.current !== "procedural") {
      updateEntranceMotion();
      vrm.update(safeDelta);
      lockAnchorTransform();
      return;
    }

    const time = performance.now() / 1000;
    const procedural = proceduralRef.current;
    procedural.elapsed += safeDelta;

    if (rightUpperArm) rightUpperArm.rotation.set(0, 0, 0);
    if (rightLowerArm) rightLowerArm.rotation.set(0, 0, 0);
    if (leftUpperArm) leftUpperArm.rotation.set(0, 0, 0);
    if (leftLowerArm) leftLowerArm.rotation.set(0, 0, 0);
    if (spine) spine.rotation.set(0, 0, 0);
    if (chest) chest.rotation.set(0, 0, 0);
    if (neck) neck.rotation.set(0, 0, 0);
    if (head) head.rotation.set(0, 0, 0);
    if (leftUpperLeg) leftUpperLeg.rotation.set(0, 0, 0);
    if (rightUpperLeg) rightUpperLeg.rotation.set(0, 0, 0);
    switch (procedural.action) {
      case "thinking":
        if (head) head.rotation.y = Math.sin(time * 0.8) * 0.02;
        if (neck) neck.rotation.z = -0.02;
        if (rightUpperArm) rightUpperArm.rotation.z = -0.22;
        break;
      case "lookAround":
        if (head) head.rotation.y = Math.sin(time * 1.4) * 0.18;
        if (chest) chest.rotation.y = Math.sin(time * 1.4) * 0.06;
        break;
      case "clapping":
        if (rightUpperArm) rightUpperArm.rotation.z = -0.55;
        if (leftUpperArm) leftUpperArm.rotation.z = 0.55;
        if (rightLowerArm) rightLowerArm.rotation.z = -0.12 + Math.sin(time * 5) * 0.14;
        if (leftLowerArm) leftLowerArm.rotation.z = 0.12 - Math.sin(time * 5) * 0.14;
        break;
      case "goodbye":
        if (rightUpperArm) rightUpperArm.rotation.z = -0.6;
        if (rightLowerArm) rightLowerArm.rotation.z = -0.12 + Math.sin(time * 3.2) * 0.08;
        break;
      case "jump":
        if (spine) spine.rotation.x = 0.04;
        if (leftUpperLeg) leftUpperLeg.rotation.x = -0.2;
        if (rightUpperLeg) rightUpperLeg.rotation.x = -0.2;
        break;
      case "angry":
        if (head) head.rotation.x = -0.03;
        if (chest) chest.rotation.x = 0.03;
        if (rightUpperArm) rightUpperArm.rotation.z = -0.18;
        if (leftUpperArm) leftUpperArm.rotation.z = 0.18;
        break;
      case "blush":
        if (head) {
          head.rotation.z = 0.03;
          head.rotation.y = Math.sin(time * 0.8) * 0.012;
        }
        if (neck) neck.rotation.z = 0.02;
        break;
      case "sad":
        if (head) head.rotation.x = 0.08;
        if (neck) neck.rotation.x = 0.03;
        if (chest) chest.rotation.x = -0.02;
        break;
      case "sleepy":
        if (head) {
          head.rotation.x = 0.06;
          head.rotation.z = Math.sin(time * 0.5) * 0.02;
        }
        if (spine) spine.rotation.x = 0.03;
        break;
      case "surprised":
        if (head) head.rotation.x = -0.04;
        if (rightUpperArm) rightUpperArm.rotation.z = -0.26;
        if (leftUpperArm) leftUpperArm.rotation.z = 0.26;
        break;
      case "pose":
        if (head) {
          head.rotation.z = -0.03 + Math.sin(time * 1.1) * 0.008;
          head.rotation.y = Math.sin(time * 0.75) * 0.016;
        }
        if (neck) neck.rotation.z = -0.015;
        if (chest) chest.rotation.y = Math.sin(time * 0.75) * 0.01;
        if (spine) spine.rotation.x = 0.01;
        break;
      case "greeting":
        if (rightUpperArm) rightUpperArm.rotation.z = -0.58;
        if (rightLowerArm) rightLowerArm.rotation.z = -0.12 + Math.sin(time * 3.2) * 0.08;
        if (head) head.rotation.y = Math.sin(time * 1.3) * 0.025;
        break;
      case "peace":
        if (head) {
          head.rotation.y = Math.sin(time * 0.9) * 0.018;
          head.rotation.z = 0.025;
        }
        if (rightUpperArm) rightUpperArm.rotation.z = -0.4;
        if (rightLowerArm) rightLowerArm.rotation.z = -0.26;
        break;
      case "shoot":
        if (rightUpperArm) rightUpperArm.rotation.z = -0.34;
        if (leftUpperArm) leftUpperArm.rotation.z = 0.24;
        if (chest) chest.rotation.y = -0.08;
        if (head) head.rotation.y = -0.05;
        break;
      case "spin":
        if (chest) chest.rotation.y = Math.sin(time * 1.8) * 0.18;
        if (spine) spine.rotation.y = Math.sin(time * 1.8) * 0.12;
        if (head) head.rotation.y = Math.sin(time * 1.8) * 0.012;
        break;
      case "squat":
        if (spine) spine.rotation.x = 0.05;
        if (leftUpperLeg) leftUpperLeg.rotation.x = -0.26;
        if (rightUpperLeg) rightUpperLeg.rotation.x = -0.26;
        if (head) head.rotation.x = 0.03;
        break;
      case "idle":
      case "relax":
      default:
        if (spine) spine.rotation.x = Math.sin(time * 1.2) * 0.008;
        if (chest) chest.rotation.x = Math.sin(time * 1.2) * 0.012;
        if (head) {
          head.rotation.x = Math.sin(time * 0.9) * 0.01;
          head.rotation.y = Math.sin(time * 0.7) * 0.022;
        }
        break;
    }

    if (!ACTION_LIBRARY[procedural.action]?.loop && procedural.elapsed >= ACTION_LIBRARY[procedural.action].oneShotDuration) {
      onActionFinishedRef.current?.(procedural.action);
      procedural.elapsed = 0;
    }

    updateEntranceMotion();

    vrm.update(safeDelta);
    lockAnchorTransform();
  });

  useEffect(() => {
    if (!vrm?.scene) {
      return;
    }

    let sceneRoot = vrm.scene;
    while (sceneRoot.parent) {
      sceneRoot = sceneRoot.parent;
    }

    const activeScenes: string[] = [];

    sceneRoot.traverse?.((node: Object3D) => {
      if (node.userData?.isBuddyModelRoot) {
        activeScenes.push(node.userData.renderedModelId ?? node.name ?? node.uuid);
      }
    });

    debugBuddy("[BuddyVRM] active model check", {
      activeModelCount: activeScenes.length,
      activeModelIds: activeScenes,
      renderedModelId: modelId ?? vrmUrl,
      selectedModelId: modelId ?? vrmUrl,
      vrmUrl,
    });
  }, [modelId, vrm, vrmUrl]);

  if (!vrm || !fit) return null;

  if (vrmUrl === NARUTO_VRM_URL) {
    return (
      <NarutoVRM
        currentAction={currentAction}
        entranceGroupRef={entranceGroupRef}
        fit={fit}
        groupRef={groupRef}
        modelConfig={modelConfig}
        interactionHitboxes={renderInteractionHitboxes()}
        scale={scale}
        vrm={vrm}
      />
    );
  }

  return (
    <group ref={entranceGroupRef} visible={isScenePrimed}>
      <group ref={groupRef} scale={scale}>
        <primitive
          object={vrm.scene}
          position={[-fit.center.x, -fit.minY + (modelConfig?.yOffset ?? 0), -fit.center.z]}
        />
      </group>
      {renderInteractionHitboxes()}
    </group>
  );
}

export function BuddyVRM({
  actionNonce = 0,
  autoEnterOnMount = false,
  currentAction = DEFAULT_ACTION,
  currentExpression = "neutral",
  entranceSequenceId = 0,
  modelId,
  onActionFinished,
  onBuddyInteraction,
  onReady,
  onStateChange,
  proceduralFallback = true,
  vrmUrl = DEFAULT_VRM_URL,
}: BuddyVRMProps) {
  const { error, loading, vrm, vrmUrl: canonicalVrmUrl } = useVRMModel(vrmUrl, modelId);
  const [loadedActions, setLoadedActions] = useState<LoadedActionMap>({});
  const [loadingActions, setLoadingActions] = useState<LoadingActionMap>({});
  const [resolvedActions, setResolvedActions] = useState<ResolvedActionMap>({});
  const [warmupState, setWarmupState] = useState({ completed: 0, total: IMMEDIATE_ACTIONS.length, visibleReady: false });
  const loadedActionNamesRef = useRef<Set<string>>(new Set());
  const loadingActionNamesRef = useRef<Set<string>>(new Set());
  const modelSessionRef = useRef(0);
  const modelConfig = MODEL_CONFIGS[canonicalVrmUrl] ?? MODEL_CONFIGS[DEFAULT_VRM_URL];
  const sharedActionAliases = useMemo(() => {
    const aliasMap = new Map<string, string[]>();

    Object.entries(ACTION_LIBRARY).forEach(([name, config]) => {
      const key = `${config.format}::${config.url}`;
      const aliases = aliasMap.get(key) ?? [];
      aliases.push(name);
      aliasMap.set(key, aliases);
    });

    return aliasMap;
  }, []);

  useEffect(() => {
    const manager = vrm?.expressionManager;
    if (!manager) return;
    const supported = ["happy", "sad", "surprised", "angry", "relaxed"];
    supported.forEach((name) => {
      try { manager.setValue(name, 0); } catch { /* Unsupported expressions are optional. */ }
    });
    const expressionMap: Record<string, string> = {
      angry: "angry",
      annoyed: "angry",
      calm: "relaxed",
      embarrassed: "surprised",
      happy: "happy",
      relaxed: "relaxed",
      sad: "sad",
      shy: "happy",
      sleepy: "relaxed",
      surprised: "surprised",
      uncomfortable: "sad",
    };
    const resolved = expressionMap[currentExpression];
    if (resolved) {
      try { manager.setValue(resolved, currentExpression === "shy" ? 0.55 : 1); } catch { /* Keep animation running without expressions. */ }
    }
    manager.update?.();
  }, [currentExpression, vrm]);

  const registerLoadedClip = (actionConfig: typeof ACTION_LIBRARY[string], actionName: string, clip: AnimationClip | null, sessionId: number) => {
    if (sessionId !== modelSessionRef.current) {
      return;
    }

    const aliasKey = `${actionConfig.format}::${actionConfig.url}`;
    const aliases = sharedActionAliases.get(aliasKey) ?? [actionName];

    setLoadingActions((current) => {
      const next = { ...current };
      aliases.forEach((name: string) => {
        delete next[name];
        loadingActionNamesRef.current.delete(name);
      });
      return next;
    });

    if (!clip) {
      setResolvedActions((current) => {
        const next = { ...current };
        aliases.forEach((name: string) => {
          next[name] = true;
        });
        return next;
      });
      return;
    }

    setLoadedActions((current) => {
      const next = { ...current };

      aliases.forEach((candidateName: string) => {
        next[candidateName] = clip;
        loadedActionNamesRef.current.add(candidateName);
      });

      return next;
    });

    setResolvedActions((current) => {
      const next = { ...current };
      aliases.forEach((candidateName: string) => {
        next[candidateName] = true;
      });
      return next;
    });
  };

  const markActionLoading = (actionConfig: typeof ACTION_LIBRARY[string], actionName: string, sessionId: number) => {
    if (sessionId !== modelSessionRef.current) {
      return;
    }

    const aliasKey = `${actionConfig.format}::${actionConfig.url}`;
    const aliases = sharedActionAliases.get(aliasKey) ?? [actionName];

    setLoadingActions((current) => {
      const next = { ...current };
      aliases.forEach((name: string) => {
        next[name] = true;
        loadingActionNamesRef.current.add(name);
      });
      return next;
    });
  };

  const preloadAction = async (actionName: string, sourceVrm = vrm, sessionId = modelSessionRef.current) => {
    const actionConfig = ACTION_LIBRARY[actionName];

    if (!actionConfig || !actionConfig.useClip || loadedActionNamesRef.current.has(actionName) || loadingActionNamesRef.current.has(actionName)) {
      return Boolean(loadedActionNamesRef.current.has(actionName));
    }

    if (sessionId !== modelSessionRef.current) {
      return false;
    }

    if (!sourceVrm || !actionConfig.url) {
      return false;
    }

    markActionLoading(actionConfig, actionName, sessionId);
    const clip = await loadCachedMotionClip({
      actionName,
      format: actionConfig.format,
      url: actionConfig.url,
      vrm: sourceVrm,
      vrmUrl: canonicalVrmUrl,
    });

    if (sessionId !== modelSessionRef.current) {
      return false;
    }

    registerLoadedClip(actionConfig, actionName, clip, sessionId);
    return Boolean(clip);
  };

  useEffect(() => {
    modelSessionRef.current += 1;
  }, [canonicalVrmUrl, modelId]);

  useEffect(() => {
    if (!vrm) {
      setLoadedActions({});
      setLoadingActions({});
      setResolvedActions({});
      setWarmupState({ completed: 0, total: IMMEDIATE_ACTIONS.length, visibleReady: false });
      loadedActionNamesRef.current = new Set();
      loadingActionNamesRef.current = new Set();
      return;
    }

    if (modelConfig.preferProceduralOnly) {
      setLoadedActions({});
      setLoadingActions({});
      setResolvedActions({});
      setWarmupState({ completed: IMMEDIATE_ACTIONS.length, total: IMMEDIATE_ACTIONS.length, visibleReady: true });
      loadedActionNamesRef.current = new Set();
      loadingActionNamesRef.current = new Set();
      return;
    }

    let cancelled = false;
    const cleanupTasks: CleanupFn[] = [];
    const sessionId = modelSessionRef.current;
    setResolvedActions({});
    setLoadingActions({});
    setWarmupState({ completed: 0, total: IMMEDIATE_ACTIONS.length, visibleReady: false });
    loadedActionNamesRef.current = new Set();
    loadingActionNamesRef.current = new Set();

    IMMEDIATE_ACTIONS.forEach((actionName, index) => {
      cleanupTasks.push(
        scheduleBackgroundTask(async () => {
          if (index > 0) {
            await new Promise((resolve) => window.setTimeout(resolve, index * 160));
          }

          await preloadAction(actionName, vrm, sessionId);
          if (cancelled || sessionId !== modelSessionRef.current) return;

          setWarmupState((current) => {
            const completed = Math.min(current.total, current.completed + 1);
            return {
              completed,
              total: current.total,
              visibleReady: completed > 0,
            };
          });
          debugBuddy("[BuddyVRM] core action ready", {
            action: actionName,
            modelId,
            vrmUrl: canonicalVrmUrl,
          });
        }, index * 100),
      );
    });

    return () => {
      cancelled = true;
      cleanupTasks.forEach((cleanup) => cleanup?.());
    };
  }, [canonicalVrmUrl, modelConfig.preferProceduralOnly, modelId, sharedActionAliases, vrm]);

  useEffect(() => {
    if (!vrm || modelConfig.preferProceduralOnly || loading || !warmupState.visibleReady) {
      return undefined;
    }

    let cancelled = false;
    const cleanupTasks: CleanupFn[] = [];
    const sessionId = modelSessionRef.current;

    [...DEFERRED_CORE_ACTIONS, ...COMMON_ACTIONS.filter((actionName) => !IMMEDIATE_ACTIONS.includes(actionName) && !DEFERRED_CORE_ACTIONS.includes(actionName))].forEach((actionName, index) => {
      cleanupTasks.push(
        scheduleBackgroundTask(async () => {
          if (cancelled || sessionId !== modelSessionRef.current) return;
          await preloadAction(actionName, vrm, sessionId);
          if (cancelled || sessionId !== modelSessionRef.current) return;

          debugBuddy("[BuddyVRM] deferred action cached", {
            action: actionName,
            modelId,
            vrmUrl: canonicalVrmUrl,
          });
        }, 900 + index * 180),
      );
    });

    return () => {
      cancelled = true;
      cleanupTasks.forEach((cleanup) => cleanup?.());
    };
  }, [canonicalVrmUrl, loading, modelConfig.preferProceduralOnly, modelId, vrm, warmupState.visibleReady]);

  useEffect(() => {
    if (!vrm || modelConfig.preferProceduralOnly) {
      return;
    }

    const nextAction = ACTION_LIBRARY[currentAction] ? currentAction : DEFAULT_ACTION;
    const actionConfig = ACTION_LIBRARY[nextAction];

    if (!actionConfig?.useClip || loadedActionNamesRef.current.has(nextAction)) {
      return;
    }

    const loadAction = async () => {
      const sessionId = modelSessionRef.current;

      if (!RARE_ACTIONS.has(nextAction) && warmupState.completed < warmupState.total) {
        return;
      }

      await preloadAction(nextAction, vrm, sessionId);
    };

    void loadAction();
  }, [canonicalVrmUrl, currentAction, modelConfig.preferProceduralOnly, vrm, warmupState.completed, warmupState.total]);

  useEffect(() => {
    onStateChange?.({
      error,
      loading,
      loadingActions,
      progress: warmupState.total > 0 ? warmupState.completed / warmupState.total : 1,
      requiresContinuousRender: Boolean(vrm) && !error,
      visibleReady: warmupState.visibleReady || Boolean(modelConfig.preferProceduralOnly),
      warmingUp: !loading && !modelConfig.preferProceduralOnly && warmupState.completed < warmupState.total,
    });
  }, [error, loading, loadingActions, modelConfig.preferProceduralOnly, onStateChange, vrm, warmupState]);

  if (!vrm) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <VRMAvatar
        actionNonce={actionNonce}
        autoEnterOnMount={autoEnterOnMount}
        currentAction={currentAction}
        currentExpression={currentExpression}
        entranceSequenceId={entranceSequenceId}
        loadedActions={loadedActions}
        modelId={modelId}
        modelConfig={modelConfig}
        onActionFinished={onActionFinished}
        onBuddyInteraction={onBuddyInteraction}
        onReady={onReady}
        proceduralEnabled={proceduralFallback}
        resolvedActions={resolvedActions}
        vrm={vrm}
        vrmUrl={canonicalVrmUrl}
      />
    </Suspense>
  );
}

export const buddyVRMActions = Object.keys(ACTION_LIBRARY);
