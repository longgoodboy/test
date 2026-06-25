import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useMemo, useRef, useState, type ReactNode } from "react";
import type { Group } from "three";
import { BuddyVRM } from "./BuddyVRM";

type BuddyModelPreview3DProps = {
  autoRotate?: boolean;
  className?: string;
  modelId: string;
  pedestalTone?: "common" | "rare" | "epic" | "legendary";
  previewAction?: string;
  size?: "card" | "detail";
  vrmUrl: string;
};

const pedestalToneClass = {
  common: "from-slate-100/90 via-slate-50 to-white dark:from-slate-700 dark:via-slate-800 dark:to-slate-900",
  rare: "from-cyan-100/90 via-sky-50 to-white dark:from-cyan-700/70 dark:via-slate-800 dark:to-slate-900",
  epic: "from-violet-100/90 via-fuchsia-50 to-white dark:from-violet-700/70 dark:via-slate-800 dark:to-slate-900",
  legendary: "from-amber-100/95 via-orange-50 to-white dark:from-amber-600/70 dark:via-slate-800 dark:to-slate-900",
} as const;

function PreviewRig({
  autoRotate,
  children,
  size,
}: {
  autoRotate: boolean;
  children: ReactNode;
  size: "card" | "detail";
}) {
  const groupRef = useRef<Group | null>(null);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    if (autoRotate) {
      groupRef.current.rotation.y += delta * (size === "detail" ? 0.24 : 0.32);
    }
    groupRef.current.position.y = -1.05 + Math.sin(state.clock.elapsedTime * 1.35) * 0.015;
  });

  return (
    <group ref={groupRef} position={[0, -1.05, 0]}>
      {children}
    </group>
  );
}

function Pedestal({ tone }: { tone: BuddyModelPreview3DProps["pedestalTone"] }) {
  const resolvedTone = tone ?? "common";
  return (
    <>
      <mesh position={[0, -1.35, 0]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.32, 48]} />
        <meshStandardMaterial color="#0f172a" opacity={0.18} transparent />
      </mesh>
      <mesh castShadow position={[0, -1.08, 0]}>
        <cylinderGeometry args={[0.88, 1.08, 0.24, 48]} />
        <meshStandardMaterial color={resolvedTone === "legendary" ? "#f8fafc" : "#e2e8f0"} metalness={0.35} roughness={0.5} />
      </mesh>
    </>
  );
}

export function BuddyModelPreview3D({
  autoRotate = true,
  className = "",
  modelId,
  pedestalTone = "common",
  previewAction = "idle",
  size = "card",
  vrmUrl,
}: BuddyModelPreview3DProps) {
  const [isReady, setIsReady] = useState(false);
  const camera = useMemo(
    () => (size === "detail"
      ? { fov: 24, position: [0, 0.72, 4.9] as [number, number, number] }
      : { fov: 26, position: [0, 0.72, 4.1] as [number, number, number] }),
    [size],
  );

  return (
    <div className={`relative overflow-hidden rounded-[1.5rem] ${className}`}>
      <div className={`absolute inset-x-[14%] top-4 h-16 rounded-full bg-gradient-to-r ${pedestalToneClass[pedestalTone]} opacity-60 blur-3xl`} />
      {!isReady ? <div className="absolute inset-0 animate-pulse bg-white/35 dark:bg-white/[0.04]" /> : null}
      <Canvas camera={camera} dpr={[1, 1.5]} frameloop="always" gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={1.6} />
        <hemisphereLight color="#ffffff" groundColor="#94a3b8" intensity={0.85} />
        <directionalLight castShadow intensity={1.35} position={[2.6, 4.6, 2.2]} />
        <spotLight angle={0.42} intensity={2.4} penumbra={0.9} position={[0, 5.5, 2.5]} />
        <Suspense fallback={null}>
          <PreviewRig autoRotate={autoRotate} size={size}>
            <BuddyVRM
              autoEnterOnMount={false}
              currentAction={previewAction}
              currentExpression="relaxed"
              modelId={modelId}
              onReady={() => setIsReady(true)}
              proceduralFallback={false}
              vrmUrl={vrmUrl}
            />
          </PreviewRig>
          <Pedestal tone={pedestalTone} />
          <ContactShadows blur={2.6} color="#0f172a" far={2.8} opacity={0.36} position={[0, -1.18, 0]} resolution={256} scale={3.4} />
          <Environment preset="city" />
        </Suspense>
        <OrbitControls autoRotate={false} enablePan={false} enableZoom={false} maxPolarAngle={1.62} minPolarAngle={1.1} />
      </Canvas>
    </div>
  );
}
