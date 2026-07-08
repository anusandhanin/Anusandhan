import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Float, RoundedBox, Text } from "@react-three/drei";
import { useRef } from "react";
import type { Group } from "three";

function CameraDrift() {
  const { camera } = useThree();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    camera.position.x = Math.sin(t * 0.12) * 0.35;
    camera.position.y = 0.4 + Math.sin(t * 0.08) * 0.15;
    camera.lookAt(0, 0, 0);
  });
  return null;
}


function FloatingBook({ position, color, tilt = 0 }: { position: [number, number, number]; color: string; tilt?: number }) {
  return (
    <Float speed={1.4} rotationIntensity={0.4} floatIntensity={0.9}>
      <RoundedBox args={[1.4, 0.22, 1]} radius={0.06} smoothness={4} position={position} rotation={[0, tilt, 0]}>
        <meshStandardMaterial color={color} roughness={0.55} metalness={0.05} />
      </RoundedBox>
    </Float>
  );
}

function Laptop({ position }: { position: [number, number, number] }) {
  return (
    <Float speed={1.1} rotationIntensity={0.25} floatIntensity={0.7}>
      <group position={position}>
        <RoundedBox args={[1.8, 0.08, 1.15]} radius={0.04} smoothness={4} position={[0, 0, 0]}>
          <meshStandardMaterial color="#e6ecf5" roughness={0.4} metalness={0.35} />
        </RoundedBox>
        <group rotation={[-1.2, 0, 0]} position={[0, 0.05, -0.55]}>
          <RoundedBox args={[1.8, 1.1, 0.08]} radius={0.04} smoothness={4}>
            <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.2} />
          </RoundedBox>
          <mesh position={[0, 0, 0.05]}>
            <planeGeometry args={[1.62, 0.96]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.35} />
          </mesh>
        </group>
      </group>
    </Float>
  );
}

function MindMap({ position }: { position: [number, number, number] }) {
  const ref = useRef<Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.15;
  });
  const nodes: [number, number, number][] = [
    [0, 0, 0], [0.9, 0.4, 0.1], [-0.85, 0.35, -0.1], [0.5, -0.7, 0.2], [-0.55, -0.6, 0], [1.15, -0.15, -0.15],
  ];
  return (
    <Float speed={0.9} rotationIntensity={0.2} floatIntensity={0.6}>
      <group ref={ref} position={position}>
        {nodes.map((p, i) => (
          <mesh key={i} position={p}>
            <sphereGeometry args={[i === 0 ? 0.18 : 0.11, 24, 24]} />
            <meshStandardMaterial color={i === 0 ? "#7c3aed" : "#60a5fa"} roughness={0.35} metalness={0.15} emissive={i === 0 ? "#7c3aed" : "#3b82f6"} emissiveIntensity={0.25} />
          </mesh>
        ))}
      </group>
    </Float>
  );
}

function Cap({ position }: { position: [number, number, number] }) {
  return (
    <Float speed={1.2} rotationIntensity={0.3} floatIntensity={0.8}>
      <group position={position} rotation={[0.2, 0.6, 0.1]}>
        <mesh>
          <boxGeometry args={[1.3, 0.06, 1.3]} />
          <meshStandardMaterial color="#0f172a" roughness={0.45} />
        </mesh>
        <mesh position={[0, -0.2, 0]}>
          <cylinderGeometry args={[0.35, 0.42, 0.35, 24]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} />
        </mesh>
        <mesh position={[0.55, 0.05, 0]}>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.3} metalness={0.4} />
        </mesh>
      </group>
    </Float>
  );
}

function Flashcard({ position, label }: { position: [number, number, number]; label: string }) {
  return (
    <Float speed={1.05} rotationIntensity={0.35} floatIntensity={0.9}>
      <group position={position} rotation={[0, -0.35, 0.08]}>
        <RoundedBox args={[1.15, 0.72, 0.05]} radius={0.06} smoothness={4}>
          <meshStandardMaterial color="#ffffff" roughness={0.35} />
        </RoundedBox>
        <Text position={[0, 0, 0.03]} fontSize={0.14} color="#1e3a8a" anchorX="center" anchorY="middle">
          {label}
        </Text>
      </group>
    </Float>
  );
}

export function HeroScene() {
  return (
    <Canvas
      camera={{ position: [0, 0.4, 6], fov: 42 }}
      dpr={[1, 1.6]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ width: "100%", height: "100%" }}
    >
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 4, 5]} intensity={1.1} color="#f0f9ff" />
      <directionalLight position={[-4, -2, 2]} intensity={0.4} color="#c7d2fe" />
      <CameraDrift />


      <Laptop position={[0, -0.4, 0]} />
      <FloatingBook position={[-2.1, 0.9, -0.6]} color="#38bdf8" tilt={0.4} />
      <FloatingBook position={[2.2, 1.1, -0.4]} color="#7c3aed" tilt={-0.5} />
      <FloatingBook position={[-1.9, -1.3, 0.4]} color="#4f46e5" tilt={0.2} />
      <Flashcard position={[2.4, -0.4, 0.6]} label="Q ?" />
      <MindMap position={[-2.6, 0.1, 0.7]} />
      <Cap position={[2.3, 1.6, 0.3]} />

      <Environment preset="city" />
    </Canvas>
  );
}
