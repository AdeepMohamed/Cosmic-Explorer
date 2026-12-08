"use client";

import { memo, useMemo } from "react";
import * as THREE from "three";

interface OrbitRingProps {
  radius: number;
  color: string;
}

function OrbitRing({ radius, color }: OrbitRingProps) {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({
    color: new THREE.Color(color),
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }), [color]);

  return (
    <mesh rotation={[Math.PI / 2, 0, 0]} material={mat}>
      <ringGeometry args={[radius - 0.14, radius + 0.14, 160]} />
    </mesh>
  );
}

export default memo(OrbitRing);
