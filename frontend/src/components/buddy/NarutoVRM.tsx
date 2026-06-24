import React from "react";
import type { Group, Object3D, Vector3 } from "three";
import type { BuddyModelRenderConfig } from "./types/buddyTypes";
import { RasenganProp } from "./RasenganProp";

type FitLike = {
  center: Vector3;
  minY: number;
};

type VrmLike = {
  humanoid?: {
    getNormalizedBoneNode: (boneName: string) => Object3D | null;
  };
  scene: Object3D;
};

type NarutoVRMProps = {
  currentAction?: string;
  entranceGroupRef: React.Ref<Group>;
  fit: FitLike;
  groupRef: React.Ref<Group>;
  interactionHitboxes: React.ReactNode;
  modelConfig?: BuddyModelRenderConfig;
  scale: number;
  vrm: VrmLike;
};

export function NarutoVRM({
  currentAction,
  entranceGroupRef,
  fit,
  groupRef,
  interactionHitboxes,
  modelConfig,
  scale,
  vrm,
}: NarutoVRMProps) {
  const leftHandBone = vrm.humanoid?.getNormalizedBoneNode("leftHand") ?? null;
  const rightHandBone = vrm.humanoid?.getNormalizedBoneNode("rightHand") ?? null;
  const rasenganConfig = modelConfig?.handProps?.rasengan ?? null;

  return (
    <group ref={entranceGroupRef}>
      <group ref={groupRef} scale={scale}>
        <primitive object={vrm.scene} position={[-fit.center.x, -fit.minY + (modelConfig?.yOffset ?? 0), -fit.center.z]} />
      </group>
      {interactionHitboxes}
      {rasenganConfig ? (
        <RasenganProp
          currentAction={currentAction}
          leftHandBone={leftHandBone}
          propConfig={rasenganConfig}
          rightHandBone={rightHandBone}
          sceneRoot={vrm.scene}
        />
      ) : null}
    </group>
  );
}
