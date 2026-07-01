import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Environment, OrbitControls } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { useTranslation } from "react-i18next";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { PCFShadowMap } from "three";
import { Buddy3DStage } from "./Buddy3DStage";
import { BuddyVRM } from "./BuddyVRM";
import { DEFAULT_VRM_URL, FORCED_CAMERA_ZOOM, MAX_CAMERA_ZOOM as CONFIG_MAX_CAMERA_ZOOM, MODEL_CONFIGS, resolveCanonicalVRMUrl } from "./config/buddyModels";
import type { BuddyInteractionZone } from "./actions/buddyActionResolver";
import type { BuddyExpression } from "./types/buddyTypes";
import { useTheme } from "../../theme/ThemeProvider";
import type { BuddyAccent, BuddyMood, BuddyVariant } from "./BuddyModel";

const DEFAULT_CAMERA_ZOOM = FORCED_CAMERA_ZOOM;
const MAX_CAMERA_ZOOM = CONFIG_MAX_CAMERA_ZOOM;
const MIN_CAMERA_ZOOM = DEFAULT_CAMERA_ZOOM;
const DEFAULT_CAMERA_TARGET: [number, number, number] = [0, 1.05, 0];

type SceneTheme = {
  ambientBoost: number;
  backgroundFallback: string;
  environmentIntensity: number;
  exposure: number;
  floorOpacity: number;
  keyLightBoost: number;
  overlay: string;
  panelClassName: string;
  rimColor: string;
  rimLightBoost: number;
  roomGradient: string;
  shadowOpacity: number;
};

type BuddySceneBuddy = {
  accent?: BuddyAccent;
  emoji?: string;
  fallbackImage?: string;
  gradient?: string;
  id: BuddyVariant | string;
  mood?: BuddyMood;
};

type BuddySceneEquippedModel = {
  id?: string;
  name?: string;
};

export type BuddySceneState = {
  error: unknown;
  loading: boolean;
  loadingActions: Record<string, boolean>;
  progress: number;
  requiresContinuousRender: boolean;
  visibleReady: boolean;
  warmingUp: boolean;
};

type BuddySceneProps = {
  actionNonce: number;
  autoEnterOnMount?: boolean;
  backgroundImage?: string;
  buddy: BuddySceneBuddy;
  className?: string;
  currentAction: string;
  currentExpression?: BuddyExpression;
  entranceSequenceId?: number;
  equippedModel?: BuddySceneEquippedModel | null;
  modelId?: string;
  onActionFinished?: (() => void) | null;
  onBuddyInteraction?: ((zone: BuddyInteractionZone) => void) | null;
  onReady?: (() => void) | null;
  onStateChange?: ((sceneState: BuddySceneState) => void) | null;
  sceneControls?: React.ReactNode;
  topOverlay?: React.ReactNode;
  cameraOffsetLeft?: boolean;
  vrmUrl: string;
};

function SceneExposure({ exposure }: { exposure: number }) {
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    gl.toneMappingExposure = exposure;
  }, [exposure, gl]);

  return null;
}

function createSceneTheme(resolvedTheme: string | undefined): SceneTheme {
  if (resolvedTheme === "dark") {
    return {
      ambientBoost: 0.64,
      backgroundFallback: "linear-gradient(135deg, rgba(36,46,72,0.98), rgba(20,31,52,0.99))",
      environmentIntensity: 0.24,
      exposure: 0.9,
      floorOpacity: 0.28,
      keyLightBoost: 0.66,
      overlay: "radial-gradient(circle at 50% 12%, rgba(186,201,225,0.18), transparent 58%)",
      panelClassName: "border-[var(--room-panel-border)] bg-[var(--room-panel)] text-[var(--room-panel-foreground)] shadow-[0_18px_48px_rgba(2,6,23,0.46)]",
      rimColor: "#bfdbfe",
      rimLightBoost: 0.14,
      roomGradient: "from-[#283552] via-[#1d2a45] to-[#151f35]",
      shadowOpacity: 0.18,
    };
  }

  return {
    ambientBoost: 0.72,
    backgroundFallback: "linear-gradient(135deg, rgba(43,60,91,0.92), rgba(70,93,128,0.82))",
    environmentIntensity: 0.28,
    exposure: 0.94,
    floorOpacity: 0.22,
    keyLightBoost: 0.72,
    overlay: "radial-gradient(circle at 50% 10%, rgba(255,255,255,0.2), transparent 58%)",
    panelClassName: "border-[var(--room-panel-border)] bg-[var(--room-panel)] text-[var(--room-panel-foreground)] shadow-lg",
    rimColor: "#93c5fd",
    rimLightBoost: 0.16,
    roomGradient: "from-sky-950 via-slate-800 to-blue-900",
    shadowOpacity: 0.14,
  };
}

function BuddyFloor({ opacity }: { opacity: number }) {
  return (
    <mesh position={[0, -0.002, 0]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[8.5, 8.5]} />
      <shadowMaterial opacity={opacity} transparent />
    </mesh>
  );
}

export function BuddyScene({
  actionNonce,
  autoEnterOnMount = false,
  backgroundImage = "",
  buddy,
  className = "",
  currentAction,
  currentExpression = "neutral",
  entranceSequenceId = 0,
  equippedModel,
  modelId,
  onActionFinished,
  onBuddyInteraction = null,
  onReady,
  onStateChange,
  sceneControls = null,
  topOverlay = null,
  vrmUrl,
  cameraOffsetLeft = false,
}: BuddySceneProps) {
  const { t } = useTranslation();
  const [sceneState, setSceneState] = useState<BuddySceneState>({
    error: null,
    loading: false,
    loadingActions: {},
    progress: 0,
    requiresContinuousRender: false,
    visibleReady: false,
    warmingUp: false,
  });
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const hasSavedControlsStateRef = useRef(false);
  const isResettingViewRef = useRef(false);
  const interactionStartZoomRef = useRef(DEFAULT_CAMERA_ZOOM);
  const zoomRef = useRef(DEFAULT_CAMERA_ZOOM);
  const previousZoomRef = useRef(DEFAULT_CAMERA_ZOOM);
  const isBuddy3DActive = Boolean(equippedModel);
  const canonicalVrmUrl = useMemo(() => resolveCanonicalVRMUrl(vrmUrl, modelId), [modelId, vrmUrl]);
  const modelConfig = MODEL_CONFIGS[canonicalVrmUrl] ?? MODEL_CONFIGS[DEFAULT_VRM_URL];
  const ambientIntensity = modelConfig.ambientIntensity ?? 1;
  const keyLightIntensity = modelConfig.keyLightIntensity ?? 1;
  const rimLightIntensity = modelConfig.rimLightIntensity ?? 1;
  const { resolvedTheme } = useTheme();
  const sceneTheme = useMemo(() => createSceneTheme(resolvedTheme), [resolvedTheme]);
  const roomBackgroundStyle = backgroundImage
    ? {
        backgroundImage: `linear-gradient(rgba(15,23,42,0.18), rgba(15,23,42,0.32)), url(${backgroundImage})`,
        backgroundPosition: "center",
        backgroundSize: "cover",
      }
    : { backgroundImage: sceneTheme.backgroundFallback };

  useEffect(() => {
    zoomRef.current = DEFAULT_CAMERA_ZOOM;
    previousZoomRef.current = DEFAULT_CAMERA_ZOOM;
  }, [canonicalVrmUrl]);

  useEffect(() => {
    onStateChange?.(sceneState);
  }, [onStateChange, sceneState]);

  const syncZoom = (nextZoom: number) => {
    const controls = controlsRef.current;
    const camera = controls?.object;

    if (!controls || !camera || !("zoom" in camera)) {
      return;
    }

    zoomRef.current = nextZoom;
    previousZoomRef.current = nextZoom;
    camera.zoom = nextZoom;
    camera.updateProjectionMatrix();
    controls.update();
  };

  const resetView = () => {
    isResettingViewRef.current = true;
    zoomRef.current = DEFAULT_CAMERA_ZOOM;
    previousZoomRef.current = DEFAULT_CAMERA_ZOOM;

    const controls = controlsRef.current;
    if (!controls) {
      isResettingViewRef.current = false;
      return;
    }

    controls.reset();
    if ("zoom" in controls.object) {
      controls.object.zoom = DEFAULT_CAMERA_ZOOM;
      controls.object.updateProjectionMatrix();
    }
    controls.target.set(...DEFAULT_CAMERA_TARGET);
    controls.update();
    window.requestAnimationFrame(() => {
      isResettingViewRef.current = false;
    });
  };

  const handleZoomIn = () => {
    syncZoom(Math.min(MAX_CAMERA_ZOOM, zoomRef.current + 20));
  };

  const handleZoomOut = () => {
    if (zoomRef.current <= DEFAULT_CAMERA_ZOOM + 20) {
      resetView();
      return;
    }

    syncZoom(Math.max(MIN_CAMERA_ZOOM, zoomRef.current - 20));
  };

  if (!isBuddy3DActive) {
    return (
      <div
        className={`overflow-hidden rounded-[1.75rem] border border-border/70 bg-gradient-to-br ${sceneTheme.roomGradient} ${className}`}
        style={roomBackgroundStyle}
      >
        <Buddy3DStage
          accent={buddy.accent}
          className="min-h-[540px]"
          fallbackEmoji={buddy.emoji}
          fallbackImage={buddy.fallbackImage}
          gradient={buddy.gradient}
          mood={buddy.mood}
          selected
          stageVariant="room"
          variant={buddy.id as BuddyVariant}
        />
      </div>
    );
  }

  const coreProgress = Math.max(0, Math.min(100, Math.round((sceneState.progress ?? 0) * 100)));
  const shouldContinuouslyRender = sceneState.loading
    || sceneState.warmingUp
    || !sceneState.visibleReady
    || sceneState.requiresContinuousRender;

  return (
    <div
      className={`relative h-[540px] overflow-hidden rounded-[1.75rem] border border-border/70 bg-gradient-to-br ${sceneTheme.roomGradient} ${className}`}
      style={roomBackgroundStyle}
    >
      <div className="absolute inset-0" style={{ backgroundImage: sceneTheme.overlay }} />
      {topOverlay ? <div className="pointer-events-none absolute inset-x-4 top-4 z-20 md:inset-x-5 md:top-5">{topOverlay}</div> : null}
      <div className={`absolute bottom-4 right-4 z-20 flex items-center gap-2 rounded-2xl border p-2 backdrop-blur md:bottom-5 md:right-5 ${sceneTheme.panelClassName}`}>
        {sceneControls ? <div className="flex items-center gap-2">{sceneControls}</div> : null}
        <button
          className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--room-control)] text-lg font-black transition hover:bg-[var(--room-control-hover)]"
          onClick={handleZoomIn}
          type="button"
        >
          +
        </button>
        <button
          className="grid h-9 min-w-[58px] place-items-center rounded-xl bg-[var(--room-control)] px-2 text-xs font-black transition hover:bg-[var(--room-control-hover)]"
          onClick={resetView}
          type="button"
        >
          {t("buddy.scene.reset")}
        </button>
        <button
          className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--room-control)] text-lg font-black transition hover:bg-[var(--room-control-hover)]"
          onClick={handleZoomOut}
          type="button"
        >
          -
        </button>
      </div>

      {sceneState.loading ? (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 px-6 text-center text-sm font-semibold text-[var(--room-panel-foreground)]">
          <div>{t("buddy.scene.loading")}</div>
          <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${coreProgress}%` }} />
          </div>
          <div className="text-xs font-bold uppercase tracking-[0.14em] opacity-80">{coreProgress}%</div>
        </div>
      ) : null}

      {sceneState.warmingUp && sceneState.visibleReady ? (
        <div className={`absolute bottom-4 left-4 z-10 rounded-2xl border px-4 py-3 text-xs font-bold backdrop-blur ${sceneTheme.panelClassName}`}>
          {t("buddy.scene.warmingUp", { progress: coreProgress })}
        </div>
      ) : null}

      {sceneState.error && !sceneState.loading ? (
        <div className={`absolute inset-4 z-10 rounded-2xl border p-4 text-sm font-semibold backdrop-blur ${sceneTheme.panelClassName}`}>
          {t("buddy.scene.loadError")}
        </div>
      ) : null}

      <div className={`absolute inset-y-0 left-0 transition-all duration-300 ease-out ${cameraOffsetLeft ? "w-full md:w-[68%]" : "w-full"}`}>
        <Canvas
        frameloop={shouldContinuouslyRender ? "always" : "demand"}
        dpr={[1, 1.5]}
        gl={{ antialias: false, powerPreference: "high-performance" }}
        orthographic
        camera={{ position: [0, 1.15, 10], zoom: DEFAULT_CAMERA_ZOOM }}
        resize={{ debounce: { resize: 80, scroll: 40 } }}
        shadows={{ type: PCFShadowMap }}
      >
        <SceneExposure exposure={sceneTheme.exposure} />
        <ambientLight intensity={ambientIntensity * sceneTheme.ambientBoost} />
        <directionalLight
          castShadow
          intensity={keyLightIntensity * sceneTheme.keyLightBoost}
          position={[1.7, 3.4, 2.3]}
          shadow-bias={-0.00012}
          shadow-camera-left={-4}
          shadow-camera-right={4}
          shadow-camera-top={4}
          shadow-camera-bottom={-4}
          shadow-camera-near={0.1}
          shadow-camera-far={12}
          shadow-mapSize-width={512}
          shadow-mapSize-height={512}
          shadow-opacity={sceneTheme.shadowOpacity}
        />
        <directionalLight color={sceneTheme.rimColor} intensity={rimLightIntensity * sceneTheme.rimLightBoost} position={[-2.4, 1.8, 1.5]} />

        <Suspense fallback={null}>
          <BuddyFloor opacity={sceneTheme.floorOpacity} />
          <BuddyVRM
            actionNonce={actionNonce}
            autoEnterOnMount={autoEnterOnMount}
            currentAction={currentAction}
            currentExpression={currentExpression}
            entranceSequenceId={entranceSequenceId}
            key={modelId ?? vrmUrl}
            modelId={modelId}
            onActionFinished={onActionFinished}
            onBuddyInteraction={onBuddyInteraction}
            onReady={onReady}
            onStateChange={setSceneState}
            vrmUrl={vrmUrl}
          />
          {sceneState.visibleReady ? <Environment preset="city" resolution={32} /> : null}
        </Suspense>

        <OrbitControls
          ref={(instance) => {
            controlsRef.current = instance;

            if (instance && !hasSavedControlsStateRef.current) {
              instance.target.set(...DEFAULT_CAMERA_TARGET);
              instance.saveState();
              hasSavedControlsStateRef.current = true;
            }
          }}
          onStart={() => {
            const startZoom = controlsRef.current?.object?.zoom;
            if (typeof startZoom === "number") {
              interactionStartZoomRef.current = startZoom;
            }
          }}
          onChange={() => {
            if (isResettingViewRef.current) {
              return;
            }

            const controls = controlsRef.current;
            const nextZoom = controls?.object?.zoom;
            if (typeof nextZoom === "number") {
              zoomRef.current = nextZoom;
              previousZoomRef.current = nextZoom;
            }
          }}
          onEnd={() => {
            if (isResettingViewRef.current) {
              return;
            }

            const nextZoom = controlsRef.current?.object?.zoom;
            const startZoom = interactionStartZoomRef.current;
            const didStartZoomedIn = startZoom > DEFAULT_CAMERA_ZOOM + 0.5;
            const didZoomBackNearDefault = typeof nextZoom === "number" && nextZoom <= DEFAULT_CAMERA_ZOOM + 0.5;

            if (didStartZoomedIn && didZoomBackNearDefault) {
              resetView();
            }
          }}
          enablePan={false}
          enableRotate
          enableZoom
          maxPolarAngle={Math.PI / 2}
          maxZoom={MAX_CAMERA_ZOOM}
          minPolarAngle={Math.PI / 2}
          minZoom={MIN_CAMERA_ZOOM}
          target={DEFAULT_CAMERA_TARGET}
          zoomToCursor
          zoomSpeed={0.9}
        />
        </Canvas>
      </div>
    </div>
  );
}
