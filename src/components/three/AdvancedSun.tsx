"use client";

import { memo, useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import * as THREE from "three";
import {
  sunFragmentShader,
  sunVertexShader,
  coronaFragmentShader,
  coronaVertexShader,
  flareVertexShader,
  flareFragmentShader,
} from "@/shaders/galaxy";

function AdvancedSun() {
  const sunMatRef    = useRef<THREE.ShaderMaterial>(null);
  const coronaMatRef = useRef<THREE.ShaderMaterial>(null);
  const outerMatRef  = useRef<THREE.ShaderMaterial>(null);
  const flareMat1Ref = useRef<THREE.ShaderMaterial>(null);
  const flareMat2Ref = useRef<THREE.ShaderMaterial>(null);
  const flare1Ref    = useRef<THREE.Mesh>(null);
  const flare2Ref    = useRef<THREE.Mesh>(null);
  const groupRef     = useRef<THREE.Group>(null);

  const sunUniforms = useMemo(() => ({ time: { value: 0 } }), []);
  const coronaUniforms = useMemo(() => ({
    time: { value: 0 },
    coronaColor: { value: new THREE.Color("#ff8830") },
  }), []);
  const outerUniforms = useMemo(() => ({
    time: { value: 0 },
    coronaColor: { value: new THREE.Color("#cc3300") },
  }), []);
  const flareUniforms1 = useMemo(() => ({
    time: { value: 0 },
    flareColor: { value: new THREE.Color("#ff7020") },
  }), []);
  const flareUniforms2 = useMemo(() => ({
    time: { value: 0 },
    flareColor: { value: new THREE.Color("#ff9933") },
  }), []);

  const flareGeo1 = useMemo(() => new THREE.TorusGeometry(6.6, 0.22, 10, 64, Math.PI * 0.56), []);
  const flareGeo2 = useMemo(() => new THREE.TorusGeometry(7.2, 0.16, 10, 64, Math.PI * 0.44), []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (sunMatRef.current)    sunMatRef.current.uniforms.time.value    = t;
    if (coronaMatRef.current) coronaMatRef.current.uniforms.time.value = t;
    if (outerMatRef.current)  outerMatRef.current.uniforms.time.value  = t;
    if (flareMat1Ref.current) flareMat1Ref.current.uniforms.time.value = t;
    if (flareMat2Ref.current) flareMat2Ref.current.uniforms.time.value = t + 1.7;

    if (flare1Ref.current) {
      flare1Ref.current.rotation.z = t * 0.22;
      flare1Ref.current.rotation.x = Math.sin(t * 0.16) * 0.35;
      flare1Ref.current.scale.setScalar(0.85 + Math.sin(t * 1.4) * 0.14);
    }
    if (flare2Ref.current) {
      flare2Ref.current.rotation.z = -t * 0.18;
      flare2Ref.current.rotation.y = Math.sin(t * 0.22) * 0.45;
      flare2Ref.current.scale.setScalar(0.78 + Math.sin(t * 1.1 + 1.0) * 0.18);
    }
    if (groupRef.current) groupRef.current.rotation.y += 0.0004;
  });

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      {/* Far outer atmospheric corona */}
      <mesh>
        <sphereGeometry args={[10.2, 32, 32]} />
        <shaderMaterial
          ref={outerMatRef}
          vertexShader={coronaVertexShader}
          fragmentShader={coronaFragmentShader}
          uniforms={outerUniforms}
          transparent
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Inner bright solar corona */}
      <mesh>
        <sphereGeometry args={[6.8, 48, 48]} />
        <shaderMaterial
          ref={coronaMatRef}
          vertexShader={coronaVertexShader}
          fragmentShader={coronaFragmentShader}
          uniforms={coronaUniforms}
          transparent
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Animated magnetic solar prominence arcs */}
      <mesh ref={flare1Ref} geometry={flareGeo1}>
        <shaderMaterial
          ref={flareMat1Ref}
          vertexShader={flareVertexShader}
          fragmentShader={flareFragmentShader}
          uniforms={flareUniforms1}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh ref={flare2Ref} geometry={flareGeo2}>
        <shaderMaterial
          ref={flareMat2Ref}
          vertexShader={flareVertexShader}
          fragmentShader={flareFragmentShader}
          uniforms={flareUniforms2}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 4K Photorealistic SDO Solar Photosphere */}
      <mesh>
        <sphereGeometry args={[5.2, 96, 96]} />
        <shaderMaterial
          ref={sunMatRef}
          vertexShader={sunVertexShader}
          fragmentShader={sunFragmentShader}
          uniforms={sunUniforms}
        />
      </mesh>

      {/* Equatorial plasma haze ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[5.8, 7.2, 96]} />
        <meshBasicMaterial
          color="#ff8822"
          transparent opacity={0.07}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Primary solar illumination */}
      <pointLight intensity={6.0} color="#ffebc2" distance={450} decay={1.35} />

      {/* Labels */}
      <Billboard position={[0, 7.8, 0]}>
        <Text fontSize={0.95} color="#ffd070" anchorX="center" anchorY="middle" outlineWidth={0.06} outlineColor="#000">
          ✦ ADEEP CORE ✦
        </Text>
      </Billboard>
      <Billboard position={[0, 6.5, 0]}>
        <Text fontSize={0.52} color="#ffaa40" anchorX="center" anchorY="middle" outlineWidth={0.04} outlineColor="#000">
          AI & Full Stack Engineer
        </Text>
      </Billboard>
    </group>
  );
}

export default memo(AdvancedSun);
