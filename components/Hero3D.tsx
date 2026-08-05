'use client';

import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, MeshDistortMaterial } from '@react-three/drei';
import * as THREE from 'three';

const Shape = () => {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.x = state.clock.elapsedTime * 0.1;
      meshRef.current.rotation.y = state.clock.elapsedTime * 0.15;
    }
  });

  return (
    <Float speed={1.5} rotationIntensity={0.5} floatIntensity={1}>
      <mesh ref={meshRef} scale={2}>
        <octahedronGeometry args={[1, 4]} />
        <MeshDistortMaterial
          color="#000000"
          envMapIntensity={2}
          clearcoat={1}
          clearcoatRoughness={0.05}
          metalness={1}
          roughness={0.1}
          distort={0.4}
          speed={1.5}
        />
      </mesh>
    </Float>
  );
};

export const Hero3D = () => {
  return (
    <div className="w-full h-[60vh] md:h-[75vh] relative bg-[#0a0a0a] overflow-hidden rounded-none mt-4">
      <div className="absolute inset-0 z-0">
        <Canvas camera={{ position: [0, 0, 7], fov: 40 }} dpr={[1, 2]}>
          <ambientLight intensity={0.5} />
          <directionalLight position={[10, 10, 5]} intensity={2} color="#ffffff" />
          <directionalLight position={[-10, -10, -5]} intensity={1} color="#ffffff" />
          <Shape />
          <Environment preset="studio" />
        </Canvas>
      </div>
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center pointer-events-none p-8 text-center bg-gradient-to-b from-transparent via-transparent to-[#0a0a0a]/90">
        <h1 className="text-5xl md:text-8xl lg:text-9xl font-bold tracking-tighter text-white mb-6 uppercase drop-shadow-2xl">
          Telemetry<br/>Engine
        </h1>
        <p className="text-xs md:text-sm text-neutral-300 max-w-lg font-medium uppercase tracking-[0.2em] leading-relaxed">
          Real-time personalization. The collection adapts dynamically based on your implicit session signals.
        </p>
      </div>
    </div>
  );
};
