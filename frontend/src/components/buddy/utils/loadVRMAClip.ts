import { VRMAnimationLoaderPlugin, VRMLookAtQuaternionProxy, createVRMAnimationClip } from "@pixiv/three-vrm-animation";
import type { AnimationClip, Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

type VrmAnimationLike = unknown;
type VrmLike = {
  lookAt?: unknown;
  scene: Object3D & { children: Object3D[]; add: (child: Object3D) => void };
};

const VRMA_LOADER = new GLTFLoader();

VRMA_LOADER.register((parser) => new VRMAnimationLoaderPlugin(parser));

export function loadVRMAClip(url: string, vrm: VrmLike): Promise<AnimationClip> {
  return new Promise((resolve, reject) => {
    const originalWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      const [firstArg = ""] = args;
      const message = typeof firstArg === "string" ? firstArg : "";
      if (message.includes("specVersion of the VRMA is not defined")) {
        return;
      }
      originalWarn(...args);
    };

    VRMA_LOADER.load(
      url,
      (gltf) => {
        try {
          const vrmAnimation = ((gltf.userData as { vrmAnimations?: VrmAnimationLike[] }).vrmAnimations ?? [])[0];

          if (!vrmAnimation) {
            reject(new Error(`VRM animation not found in ${url}`));
            return;
          }

          if (vrm.lookAt && !vrm.scene.children.some((child) => child instanceof VRMLookAtQuaternionProxy)) {
            const proxy = new VRMLookAtQuaternionProxy(vrm.lookAt as ConstructorParameters<typeof VRMLookAtQuaternionProxy>[0]);
            proxy.name = "VRMLookAtQuaternionProxy";
            vrm.scene.add(proxy);
          }

          resolve(createVRMAnimationClip(vrmAnimation as Parameters<typeof createVRMAnimationClip>[0], vrm as Parameters<typeof createVRMAnimationClip>[1]) as AnimationClip);
        } finally {
          console.warn = originalWarn;
        }
      },
      undefined,
      (error) => {
        console.warn = originalWarn;
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}
