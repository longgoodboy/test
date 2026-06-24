import { VRMLoaderPlugin } from "@pixiv/three-vrm";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DEFAULT_VRM_URL, MODEL_CONFIGS, resolveCanonicalVRMUrl } from "../config/buddyModels";

export type VrmLike = {
  expressionManager?: {
    setValue: (name: string, value: number) => void;
    update?: () => void;
  };
  humanoid?: {
    getNormalizedBoneNode: (boneName: string) => import("three").Object3D | null;
  };
  scene: import("three").Object3D & {
    rotation: {
      y: number;
    };
    userData: Record<string, unknown>;
  };
  springBoneManager?: {
    reset?: () => void;
    update?: (delta: number) => void;
  };
  update: (delta: number) => void;
};

type VrmCacheEntry = {
  error: Error | null;
  promise: Promise<VrmLike> | null;
  status: "pending" | "resolved" | "rejected";
  vrm: VrmLike | null;
};

const VRM_MODEL_CACHE = new Map<string, VrmCacheEntry>();
const VRM_LOADER = new GLTFLoader();

VRM_LOADER.register((parser) => new VRMLoaderPlugin(parser));

function createPendingEntry(): VrmCacheEntry {
  return {
    error: null,
    promise: null,
    status: "pending",
    vrm: null,
  };
}

export function getCachedVRMModelState(vrmUrl?: string) {
  const canonicalVrmUrl = resolveCanonicalVRMUrl(vrmUrl);
  const entry = VRM_MODEL_CACHE.get(canonicalVrmUrl);

  if (!entry) {
    return {
      error: null,
      loading: true,
      vrm: null,
    };
  }

  return {
    error: entry.error,
    loading: entry.status === "pending",
    vrm: entry.vrm,
  };
}

export function loadVRMModel(vrmUrl?: string): Promise<VrmLike> {
  const canonicalVrmUrl = resolveCanonicalVRMUrl(vrmUrl);
  let entry = VRM_MODEL_CACHE.get(canonicalVrmUrl);

  if (entry?.status === "resolved" && entry.vrm) {
    return Promise.resolve(entry.vrm);
  }

  if (entry?.promise) {
    return entry.promise;
  }

  entry = createPendingEntry();
  VRM_MODEL_CACHE.set(canonicalVrmUrl, entry);

  entry.promise = new Promise<VrmLike>((resolve, reject) => {
    VRM_LOADER.load(
      canonicalVrmUrl,
      (gltf) => {
        const vrm = (gltf.userData as { vrm?: VrmLike }).vrm;

        if (!vrm) {
          const error = new Error(`VRM not found in ${canonicalVrmUrl}`);
          entry.status = "rejected";
          entry.error = error;
          reject(error);
          return;
        }

        const modelConfig = MODEL_CONFIGS[canonicalVrmUrl] ?? MODEL_CONFIGS[DEFAULT_VRM_URL];
        vrm.scene.rotation.y = modelConfig?.rotationY ?? 0;
        entry.status = "resolved";
        entry.vrm = vrm;
        resolve(vrm);
      },
      undefined,
      (error) => {
        entry!.status = "rejected";
        entry!.error = error instanceof Error ? error : new Error(String(error));
        entry!.promise = null;
        reject(entry!.error);
      },
    );
  });

  return entry.promise;
}

export function preloadVRMModel(vrmUrl?: string) {
  return loadVRMModel(vrmUrl).catch((error: unknown) => {
    console.warn("Failed to preload VRM model", { error, vrmUrl });
    return null;
  });
}
