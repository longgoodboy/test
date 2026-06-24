import type { BuddyAnimationConfig } from "../types/buddyTypes";

export const ACTION_LIBRARY: Record<string, BuddyAnimationConfig & { format: "vrma" | "mixamo-fbx"; oneShotDuration: number; useClip: boolean }> = {
  idle: { format: "vrma", loop: true, oneShotDuration: 0, url: "/animations/Relax.vrma", useClip: true, id: "idle" },
  relax: { format: "vrma", loop: true, oneShotDuration: 0, url: "/animations/Relax.vrma", useClip: true, id: "relax" },
  thinking: { format: "vrma", loop: true, oneShotDuration: 0, url: "/animations/Thinking.vrma", useClip: true, id: "thinking" },
  talking: { format: "vrma", loop: true, oneShotDuration: 0, url: "/animations/Thinking.vrma", useClip: true, id: "talking" },
  lookAround: { format: "vrma", loop: true, oneShotDuration: 0, url: "/animations/LookAround.vrma", useClip: true, id: "lookAround" },
  clapping: { format: "vrma", loop: false, oneShotDuration: 2.4, url: "/animations/Clapping.vrma", useClip: true, id: "clapping" },
  goodbye: { format: "vrma", loop: false, oneShotDuration: 2.4, url: "/animations/Goodbye.vrma", useClip: true, id: "goodbye" },
  jump: { format: "vrma", loop: false, oneShotDuration: 1.8, url: "/animations/Jump.vrma", useClip: true, id: "jump" },
  angry: { format: "vrma", loop: false, oneShotDuration: 1.8, url: "/animations/Angry.vrma", useClip: true, id: "angry" },
  blush: { format: "vrma", loop: false, oneShotDuration: 1.8, url: "/animations/Blush.vrma", useClip: true, id: "blush" },
  sad: { format: "vrma", loop: false, oneShotDuration: 1.8, url: "/animations/Sad.vrma", useClip: true, id: "sad" },
  sleepy: { format: "vrma", loop: true, oneShotDuration: 0, url: "/animations/Sleepy.vrma", useClip: true, id: "sleepy" },
  surprised: { format: "vrma", loop: false, oneShotDuration: 1.8, url: "/animations/Surprised.vrma", useClip: true, id: "surprised" },
  greeting: { format: "vrma", loop: false, oneShotDuration: 2.4, url: "/animations/vrma_02.vrma", useClip: true, id: "greeting" },
  peace: { format: "vrma", loop: false, oneShotDuration: 2.4, url: "/animations/vrma_03.vrma", useClip: true, id: "peace" },
  shoot: { format: "vrma", loop: false, oneShotDuration: 2.1, url: "/animations/vrma_04.vrma", useClip: true, id: "shoot" },
  spin: { format: "vrma", loop: false, oneShotDuration: 2.1, url: "/animations/vrma_05.vrma", useClip: true, id: "spin" },
  pose: { format: "vrma", loop: true, oneShotDuration: 0, url: "/animations/vrma_06.vrma", useClip: true, id: "pose" },
  catwalk: { format: "mixamo-fbx", loop: false, oneShotDuration: 2.6, url: "/animations/catwalk.fbx", useClip: true, id: "catwalk" },
  squat: { format: "vrma", loop: false, oneShotDuration: 2, url: "/animations/vrma_07.vrma", useClip: true, id: "squat" },
  rasengan: { format: "mixamo-fbx", loop: false, oneShotDuration: 2.8, url: "/animations/rasengananimation.fbx", useClip: true, id: "rasengan" },
};

export const DEFAULT_ACTION = "idle";
