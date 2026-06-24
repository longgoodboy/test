import { Box3, Vector3, type Object3D } from "three";
import type { BuddyModelRenderConfig } from "../types/buddyTypes";
import { logModelFit } from "./debugTransform";

type VrmLike = {
  scene: Object3D;
};

export type StableModelFit = {
  center: Vector3;
  height: number;
  minY: number;
};

export function getStableModelFit(vrm: VrmLike, modelConfig?: BuddyModelRenderConfig): StableModelFit {
  vrm.scene.updateMatrixWorld(true);

  const bounds = new Box3().setFromObject(vrm.scene);
  const size = new Vector3();
  const center = new Vector3();

  bounds.getSize(size);
  bounds.getCenter(center);
  const measuredHeight = Math.max(size.y * (modelConfig?.scaleMultiplier ?? 1), 0.1);

  const fit: StableModelFit = {
    center,
    height: Math.max(measuredHeight, 0.1),
    minY: bounds.min.y,
  };

  logModelFit(fit, modelConfig);

  return fit;
}
