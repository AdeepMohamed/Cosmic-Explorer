"use client";

import { memo, useRef, useMemo, useState, useCallback } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import * as THREE from "three";

interface FloatingRocketProps {
  onCatch: () => void;
}

// Reusable scratch objects to prevent per-frame GC allocations
const _newPos = new THREE.Vector3();
const _velocity = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _targetQuat = new THREE.Quaternion();
const _tailWorld = new THREE.Vector3();
const _tailOffset = new THREE.Vector3(0, -1.8, 0);
const _dummy = new THREE.Object3D();

const TRAIL_COUNT = 18;

// ─── Animated Plasma Exhaust Plume ──────────────────────────────────────────
function EnginePlume({ hovered }: { hovered: boolean }) {
  const innerRef = useRef<THREE.Mesh>(null);
  const midRef   = useRef<THREE.Mesh>(null);
  const outerRef = useRef<THREE.Mesh>(null);
  const ringRef  = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const pulse = 0.88 + Math.sin(t * 22) * 0.14;
    const pulse2 = 0.92 + Math.sin(t * 14 + 1.3) * 0.12;
    const flicker = 0.94 + Math.sin(t * 34 + 0.7) * 0.06;

    if (innerRef.current) {
      innerRef.current.scale.set(pulse, 1 + Math.sin(t * 16) * 0.14, pulse);
      (innerRef.current.material as THREE.MeshBasicMaterial).opacity =
        (hovered ? 0.98 : 0.92) * flicker;
    }
    if (midRef.current) {
      midRef.current.scale.set(pulse2, 1 + Math.sin(t * 11 + 2) * 0.16, pulse2);
      (midRef.current.material as THREE.MeshBasicMaterial).opacity =
        (hovered ? 0.72 : 0.62) * flicker;
    }
    if (outerRef.current) {
      outerRef.current.scale.set(1, 1 + Math.sin(t * 8 + 4) * 0.2, 1);
      (outerRef.current.material as THREE.MeshBasicMaterial).opacity =
        (hovered ? 0.38 : 0.28) * flicker;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 4.5;
      ringRef.current.scale.setScalar(0.9 + Math.sin(t * 24) * 0.12);
    }
  });

  const innerColor = "#ffffff";
  const midColor   = hovered ? "#ffdd44" : "#38bdf8";
  const outerColor = hovered ? "#ff6600" : "#6366f1";

  return (
    <group position={[0, -0.84, 0]}>
      {/* White-hot Mach shock core */}
      <mesh ref={innerRef} position={[0, -0.24, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.12, 0.62, 14]} />
        <meshBasicMaterial
          color={innerColor}
          transparent opacity={0.94}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Ion plasma mid-cone */}
      <mesh ref={midRef} position={[0, -0.42, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.21, 0.95, 14]} />
        <meshBasicMaterial
          color={midColor}
          transparent opacity={0.62}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Diffuse thruster halo */}
      <mesh ref={outerRef} position={[0, -0.62, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.34, 1.35, 14]} />
        <meshBasicMaterial
          color={outerColor}
          transparent opacity={0.28}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Shock diamond ring at nozzle exit */}
      <mesh ref={ringRef} position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.16, 0.026, 8, 20]} />
        <meshBasicMaterial
          color={hovered ? "#fbbf24" : "#67e8f9"}
          transparent opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

// ─── Sleek Aerospace Rocket Mesh (Lathe Hull + Cockpit + Kapton Trim) ────────
function RocketMesh({ hovered }: { hovered: boolean }) {
  // Smooth continuous aerospace fuselage curve (ogive nose -> main hull -> boattail)
  const hullGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.001, 1.36),
      new THREE.Vector2(0.045, 1.28),
      new THREE.Vector2(0.115, 1.12),
      new THREE.Vector2(0.195, 0.88),
      new THREE.Vector2(0.245, 0.58),
      new THREE.Vector2(0.265, 0.22),
      new THREE.Vector2(0.270, -0.24),
      new THREE.Vector2(0.255, -0.58),
      new THREE.Vector2(0.215, -0.74),
      new THREE.Vector2(0.175, -0.78),
    ];
    return new THREE.LatheGeometry(pts, 28);
  }, []);

  const hullColor   = hovered ? "#f0f7ff" : "#dce8f8";
  const hullEmissive = hovered ? "#25406b" : "#152238";
  const accentColor = hovered ? "#fbbf24" : "#06b6d4";
  const thermalColor = "#1b2333";
  const goldFoil = "#d99b26";

  return (
    <group>
      {/* ── Main aerodynamic fuselage */}
      <mesh geometry={hullGeo}>
        <meshStandardMaterial
          color={hullColor}
          metalness={0.55}
          roughness={0.22}
          emissive={hullEmissive}
          emissiveIntensity={0.65}
        />
      </mesh>

      {/* ── Metallic nose sensor tip */}
      <mesh position={[0, 1.35, 0]}>
        <sphereGeometry args={[0.042, 12, 12]} />
        <meshStandardMaterial
          color="#e2e8f0"
          metalness={0.95}
          roughness={0.1}
          emissive={hovered ? "#fbbf24" : "#38bdf8"}
          emissiveIntensity={0.8}
        />
      </mesh>

      {/* ── Illuminated cockpit viewport visor (front & back) */}
      {[1, -1].map((dir) => (
        <group key={dir} position={[0, 0.52, dir * 0.238]} rotation={[dir * -0.14, dir === -1 ? Math.PI : 0, 0]}>
          {/* Titanium frame */}
          <mesh>
            <torusGeometry args={[0.095, 0.018, 8, 22]} />
            <meshStandardMaterial color="#475569" metalness={0.9} roughness={0.15} />
          </mesh>
          {/* Glowing cockpit glass */}
          <mesh position={[0, 0, 0.005]}>
            <circleGeometry args={[0.082, 22]} />
            <meshBasicMaterial
              color={hovered ? "#fef08a" : "#38bdf8"}
              transparent opacity={0.9}
            />
          </mesh>
        </group>
      ))}

      {/* ── Glowing telemetry accent rings around fuselage */}
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.272, 0.272, 0.045, 28]} />
        <meshBasicMaterial color={accentColor} />
      </mesh>
      <mesh position={[0, -0.45, 0]}>
        <cylinderGeometry args={[0.264, 0.260, 0.035, 28]} />
        <meshBasicMaterial color={hovered ? "#fb923c" : "#a855f7"} />
      </mesh>

      {/* ── Gold Kapton thermal foil collar above engine */}
      <mesh position={[0, -0.68, 0]}>
        <cylinderGeometry args={[0.242, 0.215, 0.14, 24]} />
        <meshStandardMaterial
          color={goldFoil}
          metalness={0.92}
          roughness={0.22}
          emissive="#5c3804"
          emissiveIntensity={0.5}
        />
      </mesh>

      {/* ── Dark titanium heat-shield engine skirt & nozzle bell */}
      <mesh position={[0, -0.84, 0]}>
        <cylinderGeometry args={[0.145, 0.225, 0.24, 22, 1, true]} />
        <meshStandardMaterial
          color={thermalColor}
          metalness={0.88}
          roughness={0.2}
          emissive="#0f172a"
          emissiveIntensity={0.4}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* ── 4 Swept aerodynamic delta fins + glowing wingtip beacons */}
      {[0, 90, 180, 270].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const x = Math.sin(rad) * 0.255;
        const z = Math.cos(rad) * 0.255;
        return (
          <group key={deg} position={[x, -0.46, z]} rotation={[0, -rad, 0]}>
            {/* Swept main stabilizer */}
            <mesh position={[0.17, -0.02, 0]} rotation={[0, 0, -0.32]}>
              <boxGeometry args={[0.36, 0.56, 0.03]} />
              <meshStandardMaterial
                color="#cbd5e1"
                metalness={0.6}
                roughness={0.25}
                emissive={hullEmissive}
                emissiveIntensity={0.55}
              />
            </mesh>
            {/* Carbon leading edge */}
            <mesh position={[0.22, 0.04, 0]} rotation={[0, 0, -0.32]}>
              <boxGeometry args={[0.06, 0.46, 0.036]} />
              <meshStandardMaterial
                color={thermalColor}
                metalness={0.7}
                roughness={0.3}
              />
            </mesh>
            {/* Glowing wingtip navigation beacon */}
            <mesh position={[0.35, -0.22, 0]}>
              <sphereGeometry args={[0.038, 8, 8]} />
              <meshBasicMaterial color={accentColor} />
            </mesh>
          </group>
        );
      })}

      {/* ── Engine plume */}
      <EnginePlume hovered={hovered} />
    </group>
  );
}

// ─── Floating Rocket (flight path + plasma contrail + tractor lock) ─────────
function FloatingRocket({ onCatch }: FloatingRocketProps) {
  const groupRef     = useRef<THREE.Group>(null);
  const beaconRef    = useRef<THREE.Mesh>(null);
  const trailMeshRef = useRef<THREE.InstancedMesh>(null);
  const [hovered, setHovered] = useState(false);

  // Graceful orbital figure-8 path across the upper solar system
  const pathParams = useMemo(() => ({
    aX: 46, aZ: 34,
    freqX: 0.26, freqZ: 0.39,
    phaseX: 0, phaseZ: 1.05,
    baseY: 16.5,
    ampY: 2.8,
    freqY: 0.21,
  }), []);

  // Ring buffer for plasma contrail particles
  const trailPoints = useMemo(
    () => Array.from({ length: TRAIL_COUNT }, () => new THREE.Vector3(0, 16.5, 34)),
    []
  );
  const trailHead = useRef(0);
  const trailTimer = useRef(0);
  const flightTime = useRef(0);
  const prevPos = useRef(new THREE.Vector3(0, 16.5, 34));

  useFrame((state, delta) => {
    // Smooth "tractor-beam slowdown" when user hovers so it's fun & easy to catch!
    const speedScale = hovered ? 0.14 : 0.44;
    flightTime.current += Math.min(delta, 0.05) * speedScale;
    const t = flightTime.current;

    const { aX, aZ, freqX, freqZ, phaseX, phaseZ, baseY, ampY, freqY } = pathParams;
    const x = Math.sin(t * freqX + phaseX) * aX;
    const z = Math.cos(t * freqZ + phaseZ) * aZ;
    const y = baseY + Math.sin(t * freqY) * ampY;

    if (groupRef.current) {
      _newPos.set(x, y, z);
      _velocity.subVectors(_newPos, prevPos.current);

      if (_velocity.lengthSq() > 0.000001) {
        _velocity.normalize();
        _targetQuat.setFromUnitVectors(_upVec, _velocity);
        groupRef.current.quaternion.slerp(_targetQuat, 0.08);
      }

      groupRef.current.position.copy(_newPos);
      prevPos.current.copy(_newPos);

      // Compute tail exhaust world position
      _tailWorld.copy(_tailOffset).applyQuaternion(groupRef.current.quaternion).add(_newPos);
    }

    // Rotate holographic target beacon ring
    if (beaconRef.current) {
      beaconRef.current.rotation.z = state.clock.elapsedTime * (hovered ? 2.4 : 0.9);
      const s = hovered ? 1.18 + Math.sin(state.clock.elapsedTime * 8) * 0.06 : 1.0;
      beaconRef.current.scale.setScalar(s);
    }

    // Update plasma exhaust contrail ring buffer
    trailTimer.current += delta;
    if (trailTimer.current > 0.045) {
      trailTimer.current = 0;
      trailHead.current = (trailHead.current + 1) % TRAIL_COUNT;
      trailPoints[trailHead.current].copy(_tailWorld);
    }

    if (trailMeshRef.current) {
      for (let i = 0; i < TRAIL_COUNT; i++) {
        const idx = (trailHead.current - i + TRAIL_COUNT) % TRAIL_COUNT;
        const life = 1 - i / TRAIL_COUNT;
        _dummy.position.copy(trailPoints[idx]);
        _dummy.scale.setScalar(Math.max(0.02, life * (hovered ? 0.55 : 0.42)));
        _dummy.updateMatrix();
        trailMeshRef.current.setMatrixAt(i, _dummy.matrix);
      }
      trailMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const handleEnter = useCallback(() => {
    setHovered(true);
    document.body.style.cursor = "pointer";
  }, []);

  const handleLeave = useCallback(() => {
    setHovered(false);
    document.body.style.cursor = "auto";
  }, []);

  const handleClick = useCallback((e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onCatch();
  }, [onCatch]);

  return (
    <>
      {/* World-space plasma exhaust contrail */}
      <instancedMesh ref={trailMeshRef} args={[undefined, undefined, TRAIL_COUNT]} frustumCulled={false}>
        <sphereGeometry args={[0.5, 8, 8]} />
        <meshBasicMaterial
          color={hovered ? "#fbbf24" : "#38bdf8"}
          transparent
          opacity={0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      <group ref={groupRef}>
        {/* Generous invisible hit sphere for effortless clicking */}
        <mesh onClick={handleClick} onPointerEnter={handleEnter} onPointerLeave={handleLeave}>
          <sphereGeometry args={[3.8, 8, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* Scaled-up 4K Rocket Craft */}
        <group scale={[2.25, 2.25, 2.25]}>
          <RocketMesh hovered={hovered} />

          {/* Soft luminous engine-wake aura */}
          <mesh>
            <sphereGeometry args={[1.55, 14, 14]} />
            <meshBasicMaterial
              color={hovered ? "#fbbf24" : "#0ea5e9"}
              transparent
              opacity={hovered ? 0.16 : 0.06}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.BackSide}
            />
          </mesh>
        </group>

        {/* Rotating holographic target ring — makes rocket easy & exciting to spot */}
        <mesh ref={beaconRef} rotation={[Math.PI * 0.35, 0.2, 0]}>
          <torusGeometry args={[3.4, hovered ? 0.075 : 0.045, 8, 48]} />
          <meshBasicMaterial
            color={hovered ? "#fbbf24" : "#22d3ee"}
            transparent
            opacity={hovered ? 0.85 : 0.4}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Billboard interactive badge */}
        <Billboard position={[0, 4.6, 0]}>
          <Text
            fontSize={hovered ? 0.72 : 0.58}
            color={hovered ? "#fde047" : "#38bdf8"}
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.055}
            outlineColor="#000000"
          >
            {hovered ? "✦ TRACTOR LOCKED — CLICK! ✦" : "🚀 CATCH RESUME"}
          </Text>
          <Text
            visible={hovered}
            fontSize={0.4}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.04}
            outlineColor="#000000"
            position={[0, -0.78, 0]}
          >
            Grab Adeep&apos;s Resume PDF
          </Text>
        </Billboard>
      </group>
    </>
  );
}

export default memo(FloatingRocket);
