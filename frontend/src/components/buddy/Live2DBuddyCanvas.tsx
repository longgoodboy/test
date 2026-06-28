import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

const LIVE2D_CORE_URL = "/live2d/live2dcubismcore.min.js";

let isPluginRegistered = false;
let coreLoaderPromise: Promise<void> | null = null;

type Live2DModelInstance = {
  anchor: { set: (x: number, y: number) => void };
  destroy: () => void;
  expression: (id?: number | string) => Promise<boolean>;
  motion: (group: string, index?: number, priority?: number) => Promise<boolean>;
  position: { set: (x: number, y: number) => void };
  scale: { set: (value: number) => void };
};

type Live2DAppInstance = {
  init: (options: Record<string, unknown>) => Promise<void>;
  destroy: (removeView?: boolean, stageOptions?: { children?: boolean }) => void;
  canvas: HTMLCanvasElement;
  stage: { addChild: (child: unknown) => void };
  _cancelResize?: (() => void) | null;
};

type Live2DModule = {
  Application: new () => Live2DAppInstance;
  extensions: { add: (plugin: unknown) => void };
  configureCubismSDK: (config?: { memorySizeMB?: number }) => void;
  cubismReady?: () => Promise<void>;
  Live2DModel: {
    from: (source: string) => Promise<Live2DModelInstance>;
  };
  Live2DPlugin: unknown;
  MotionPriority: { IDLE: number };
};

async function loadLive2DModule(): Promise<Live2DModule> {
  const [{ Application, extensions }, engineModule] = await Promise.all([
    import("pixi.js"),
    import("untitled-pixi-live2d-engine/cubism"),
  ]);

  return {
    Application: Application as Live2DModule["Application"],
    extensions: extensions as Live2DModule["extensions"],
    configureCubismSDK: engineModule.configureCubismSDK as Live2DModule["configureCubismSDK"],
    Live2DModel: engineModule.Live2DModel as Live2DModule["Live2DModel"],
    Live2DPlugin: engineModule.Live2DPlugin,
    MotionPriority: engineModule.MotionPriority as Live2DModule["MotionPriority"],
    cubismReady: (engineModule as { cubismReady?: Live2DModule["cubismReady"] }).cubismReady,
  };
}

function registerPluginOnce(live2dModule: Live2DModule) {
  if (isPluginRegistered) return;
  live2dModule.extensions.add(live2dModule.Live2DPlugin);
  live2dModule.configureCubismSDK({ memorySizeMB: 64 });
  isPluginRegistered = true;
}

async function waitForCubismCoreReady(timeoutMs = 4000) {
  if (typeof window === "undefined") return;

  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    const core = (window as Window & { Live2DCubismCore?: { Version?: unknown } }).Live2DCubismCore;
    if (core && typeof core === "object") {
      return;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 50));
  }

  throw new Error("Live2D core was loaded but not ready in time.");
}

function loadCubismCore() {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }

  if ((window as Window & { Live2DCubismCore?: unknown }).Live2DCubismCore) {
    return Promise.resolve();
  }

  if (coreLoaderPromise) {
    return coreLoaderPromise;
  }

  coreLoaderPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector(`script[data-live2d-core="true"]`) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Live2D core failed to load.")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = LIVE2D_CORE_URL;
    script.async = true;
    script.dataset.live2dCore = "true";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Live2D core failed to load."));
    document.head.appendChild(script);
  });

  return coreLoaderPromise;
}

const live2DLayoutMap: Array<{ match: string; scale: number; y: number; x: number }> = [
  { match: "140maneki", scale: 0.086, y: 0.68, x: 0.5 },
  { match: "011chasham", scale: 0.086, y: 0.68, x: 0.5 },
];

function resolveModelLayout(modelUrl: string) {
  return live2DLayoutMap.find((entry) => modelUrl.includes(entry.match)) ?? { scale: 0.086, y: 0.68, x: 0.5 };
}

function safeDestroyModel(model: Live2DModelInstance | null) {
  if (!model) return;
  try {
    model.destroy();
  } catch (error) {
    console.warn("Failed to destroy Live2D model:", error);
  }
}

function safeDestroyApp(app: Live2DAppInstance | null) {
  if (!app) return;
  try {
    if (typeof app._cancelResize !== "function") {
      app._cancelResize = () => undefined;
    }
    app.destroy(true, { children: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("reading 'destroy'")) {
      return;
    }
    console.warn("Failed to destroy Live2D app:", error);
  }
}

export type Live2DBuddyCanvasProps = {
  className?: string;
  enableMotion?: boolean;
  expressionId?: number | string;
  fallbackImage?: string;
  layout?: Partial<{ scale: number; x: number; y: number }>;
  modelLabel?: string;
  modelUrl: string;
  motionIndex?: number;
  motionNonce?: number;
};

export function Live2DBuddyCanvas({
  className = "",
  enableMotion = true,
  expressionId = "regoff",
  fallbackImage,
  layout,
  modelLabel = "Buddy",
  modelUrl,
  motionIndex = 1,
  motionNonce = 0,
}: Live2DBuddyCanvasProps) {
  const { t } = useTranslation();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const appRef = useRef<Live2DAppInstance | null>(null);
  const modelRef = useRef<Live2DModelInstance | null>(null);
  const motionPriorityRef = useRef<number>(0);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const hostElement = host;

    let isDisposed = false;
    let cleanupResize: (() => void) | null = null;

    setStatus("loading");
    setErrorMessage("");

    async function mountModel() {
      await loadCubismCore();
      await waitForCubismCoreReady();
      const live2dModule = await loadLive2DModule();
      registerPluginOnce(live2dModule);
      await live2dModule.cubismReady?.();

      const app = new live2dModule.Application();
      await app.init({
        antialias: true,
        autoDensity: true,
        backgroundAlpha: 0,
        preference: "webgl",
        resizeTo: hostElement,
        resolution: window.devicePixelRatio || 1,
      });

      if (isDisposed) {
        safeDestroyApp(app);
        return;
      }

      hostElement.innerHTML = "";
      hostElement.appendChild(app.canvas);
      appRef.current = app;

      const model = await live2dModule.Live2DModel.from(modelUrl);
      if (isDisposed) {
        safeDestroyModel(model);
        safeDestroyApp(app);
        return;
      }

      modelRef.current = model;
      model.anchor.set(0.5, 0.5);
      app.stage.addChild(model);

      const resolvedLayout = { ...resolveModelLayout(modelUrl), ...layout };
      const fitModel = () => {
        const width = hostElement.clientWidth || 480;
        const height = hostElement.clientHeight || 520;
        const responsiveScale = resolvedLayout.scale * Math.min(width / 720, height / 440);
        model.scale.set(responsiveScale);
        model.position.set(width * resolvedLayout.x, height * resolvedLayout.y);
      };

      fitModel();
      const resizeObserver = new ResizeObserver(() => fitModel());
      resizeObserver.observe(hostElement);
      cleanupResize = () => resizeObserver.disconnect();

      try {
        await model.expression(expressionId);
      } catch (error) {
        console.warn("Expression error:", error);
      }

      if (enableMotion) {
        try {
          await model.motion("", motionIndex, live2dModule.MotionPriority.IDLE);
        } catch (error) {
          console.warn("Motion error:", error);
        }
      }
    }

    void (async () => {
      try {
        await mountModel();
        if (!isDisposed) {
          setStatus("ready");
        }
      } catch (error) {
        if (isDisposed) return;
        await new Promise((resolve) => window.setTimeout(resolve, 180));
        try {
          await mountModel();
          if (!isDisposed) {
            setStatus("ready");
          }
        } catch (retryError) {
          console.error("Failed to mount Live2D model after retry", retryError);
          if (!isDisposed) {
            setStatus("error");
            setErrorMessage(retryError instanceof Error ? retryError.message : String(retryError));
          }
        }
      }
    })();

    return () => {
      isDisposed = true;
      cleanupResize?.();
      const app = appRef.current;
      const model = modelRef.current;
      appRef.current = null;
      modelRef.current = null;

      safeDestroyModel(model);
      safeDestroyApp(app);

      hostElement.innerHTML = "";
    };
  }, [layout, modelUrl]);

  useEffect(() => {
    if (status !== "ready" || !modelRef.current) return;

    modelRef.current.expression(expressionId).catch((error) => {
      console.warn("Expression error:", error);
    });
  }, [expressionId, status]);

  useEffect(() => {
    if (!enableMotion || status !== "ready" || !modelRef.current) return;

    modelRef.current.motion("", motionIndex, motionPriorityRef.current).catch((error) => {
      console.warn("Motion error:", error);
    });
  }, [enableMotion, motionIndex, motionNonce, status]);

  return (
    <div className={`relative ${className}`}>
      <div className="h-full w-full" ref={hostRef} />
      {status === "loading" && (
        <div className="absolute inset-0 grid place-items-center rounded-[inherit] bg-white/35 text-sm font-bold text-slate-500 backdrop-blur-[1px] dark:bg-slate-950/25 dark:text-slate-200">
          {t("buddy.live2d.loading", { model: modelLabel })}
        </div>
      )}
      {status === "error" && fallbackImage && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-4">
          <img alt="Fallback buddy" className={`h-full w-full object-contain ${className}`} src={fallbackImage} />
          <div className="absolute bottom-6 w-full max-w-sm rounded-2xl bg-white/95 p-4 text-center text-sm font-medium text-slate-700 shadow-xl backdrop-blur-sm dark:bg-slate-800/95 dark:text-slate-200">
            {t("buddy.live2d.fallback")}
            <div className="mt-2 break-all text-xs text-red-500">{errorMessage}</div>
          </div>
        </div>
      )}
    </div>
  );
}
