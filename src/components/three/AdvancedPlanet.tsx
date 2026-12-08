"use client";

import { memo, useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import * as THREE from "three";
import {
  planetBakeVertexShader,
  planetBakeFragmentShader,
  planetVertexShader,
  planetFragmentShader,
  atmosphereVertexShader,
  atmosphereFragmentShader,
  planetaryRingVertexShader,
  planetaryRingFragmentShader,
} from "@/shaders/planet";
import { bakeShaderToRenderTarget, scheduleGpuBake } from "@/utils/gpuTextureBaker";
import type { PlanetData } from "@/data/planets";

interface AdvancedPlanetProps {
  planet: PlanetData;
  planetTypeIndex: number;
  atmosphereColor: THREE.Color;
  atmosphereIntensity?: number;
  color1?: THREE.Color;
  color2?: THREE.Color;
  color3?: THREE.Color;
  color4?: THREE.Color;
  onClick: (planet: PlanetData) => void;
  isActive: boolean;
  planetPositions?: React.MutableRefObject<Map<string, THREE.Vector3>>;
  planetSegments?: number;
  atmoSegments?: number;
  textureWidth?: number;
  textureHeight?: number;
}

const SUN_POSITION = new THREE.Vector3(0, 0, 0);
const DEFAULT_C1 = new THREE.Color("#06b6d4");
const DEFAULT_C2 = new THREE.Color("#a855f7");
const DEFAULT_C3 = new THREE.Color("#ec4899");
const DEFAULT_C4 = new THREE.Color("#ffffff");

// Tiny neutral placeholder texture until GPU bake completes on mount
let fallbackTex: THREE.DataTexture | null = null;
function getFallbackTexture(): THREE.DataTexture {
  if (!fallbackTex) {
    fallbackTex = new THREE.DataTexture(new Uint8Array([128, 128, 255, 0]), 1, 1, THREE.RGBAFormat);
    fallbackTex.needsUpdate = true;
  }
  return fallbackTex;
}

function AdvancedPlanet({
  planet,
  planetTypeIndex,
  atmosphereColor,
  atmosphereIntensity = 1.2,
  color1 = DEFAULT_C1,
  color2 = DEFAULT_C2,
  color3 = DEFAULT_C3,
  color4 = DEFAULT_C4,
  onClick,
  isActive,
  planetPositions,
  planetSegments = 64,
  atmoSegments = 48,
  textureWidth = 2048,
  textureHeight = 1024,
}: AdvancedPlanetProps) {
  const { gl } = useThree();
  const groupRef     = useRef<THREE.Group>(null);
  const meshRef      = useRef<THREE.Mesh>(null);
  const glowRef      = useRef<THREE.Mesh>(null);
  const glowMatRef   = useRef<THREE.MeshBasicMaterial>(null);
  const planetMatRef = useRef<THREE.ShaderMaterial>(null);
  const ringMatRef   = useRef<THREE.ShaderMaterial>(null);

  const [hovered, setHovered] = useState(false);
  const angleRef = useRef(planet.orbitRadius * 12.34);

  const planetUniforms = useMemo(() => {
    const placeholder = getFallbackTexture();
    return {
      time:            { value: 0 },
      planetType:      { value: planetTypeIndex },
      sunPosition:     { value: SUN_POSITION },
      atmosphereColor: { value: atmosphereColor },
      uAlbedoMap:      { value: placeholder as THREE.Texture },
      uSurfaceMap:     { value: placeholder as THREE.Texture },
      uFxMap:          { value: placeholder as THREE.Texture },
    };
  }, [planetTypeIndex, atmosphereColor]);

  const atmosphereUniforms = useMemo(() => ({
    atmosphereColor:     { value: atmosphereColor },
    atmosphereIntensity: { value: atmosphereIntensity },
    sunPosition:         { value: SUN_POSITION },
  }), [atmosphereColor, atmosphereIntensity]);

  const hasRing = planet.id === "experience";
  const ringInner = planet.size * 1.42;
  const ringOuter = planet.size * 2.38;

  const ringUniforms = useMemo(() => ({
    innerRadius:  { value: ringInner },
    outerRadius:  { value: ringOuter },
    ringColor:    { value: new THREE.Color("#d9a973") },
    sunPosition:  { value: SUN_POSITION },
    planetCenter: { value: new THREE.Vector3() },
    planetRadius: { value: planet.size },
  }), [ringInner, ringOuter, planet.size]);

  // Bake procedural Albedo, Normal+AO, and Emissive+Clouds staggered across frames
  useEffect(() => {
    const w = textureWidth;
    const h = textureHeight;

    const makeBakeUniforms = (mode: number) => ({
      planetType: { value: planetTypeIndex },
      bakeMode:   { value: mode },
      uColor1:    { value: color1 },
      uColor2:    { value: color2 },
      uColor3:    { value: color3 },
      uColor4:    { value: color4 },
    });

    let albedoRT: THREE.WebGLRenderTarget | null = null;
    let surfaceRT: THREE.WebGLRenderTarget | null = null;
    let fxRT: THREE.WebGLRenderTarget | null = null;

    const cancelBake = scheduleGpuBake(() => {
      albedoRT = bakeShaderToRenderTarget(gl, {
        vertexShader: planetBakeVertexShader,
        fragmentShader: planetBakeFragmentShader,
        uniforms: makeBakeUniforms(0),
        width: w,
        height: h,
      });

      surfaceRT = bakeShaderToRenderTarget(gl, {
        vertexShader: planetBakeVertexShader,
        fragmentShader: planetBakeFragmentShader,
        uniforms: makeBakeUniforms(1),
        width: w,
        height: h,
      });

      fxRT = bakeShaderToRenderTarget(gl, {
        vertexShader: planetBakeVertexShader,
        fragmentShader: planetBakeFragmentShader,
        uniforms: makeBakeUniforms(2),
        width: Math.max(512, w / 2),
        height: Math.max(256, h / 2),
      });

      if (planetMatRef.current) {
        planetMatRef.current.uniforms.uAlbedoMap.value = albedoRT.texture;
        planetMatRef.current.uniforms.uSurfaceMap.value = surfaceRT.texture;
        planetMatRef.current.uniforms.uFxMap.value = fxRT.texture;
      }
    });

    return () => {
      cancelBake();
      albedoRT?.dispose();
      surfaceRT?.dispose();
      fxRT?.dispose();
    };
  }, [gl, planetTypeIndex, color1, color2, color3, color4, textureWidth, textureHeight]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;

    // Orbital motion
    angleRef.current += delta * planet.speed * 0.1;
    if (groupRef.current) {
      groupRef.current.position.x = Math.cos(angleRef.current) * planet.orbitRadius;
      groupRef.current.position.z = Math.sin(angleRef.current) * planet.orbitRadius;
      if (planetPositions) {
        const existing = planetPositions.current.get(planet.id);
        if (existing) {
          existing.copy(groupRef.current.position);
        } else {
          planetPositions.current.set(planet.id, groupRef.current.position.clone());
        }
      }
      if (ringMatRef.current) {
        ringMatRef.current.uniforms.planetCenter.value.copy(groupRef.current.position);
      }
    }

    // Planet self-rotation
    if (meshRef.current) meshRef.current.rotation.y += delta * 0.14;

    // Animate clouds / cyber pulse
    if (planetMatRef.current) planetMatRef.current.uniforms.time.value = t;

    // Pulse glow
    if (glowRef.current) {
      const pulse = 1 + Math.sin(t * 1.4 * planet.speed) * 0.12;
      glowRef.current.scale.setScalar(hovered || isActive ? pulse * 1.5 : pulse);
    }
    if (glowMatRef.current) {
      glowMatRef.current.opacity = hovered || isActive ? 0.35 : 0.08;
    }
  });

  const handlePointerEnter = useCallback(() => {
    setHovered(true);
    document.body.style.cursor = "pointer";
  }, []);

  const handlePointerLeave = useCallback(() => {
    setHovered(false);
    document.body.style.cursor = "auto";
  }, []);

  const handleClick = useCallback((e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onClick(planet);
  }, [onClick, planet]);

  const atmoScale = 1.08 + (hovered || isActive ? 0.02 : 0);

  return (
    <group ref={groupRef}>
      {/* Outer selection glow */}
      <mesh ref={glowRef} scale={1.8}>
        <sphereGeometry args={[planet.size, 24, 24]} />
        <meshBasicMaterial
          ref={glowMatRef}
          color={planet.glowColor}
          transparent
          opacity={0.08}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Atmospheric scattering shell */}
      <mesh scale={atmoScale}>
        <sphereGeometry args={[planet.size, atmoSegments, atmoSegments]} />
        <shaderMaterial
          vertexShader={atmosphereVertexShader}
          fragmentShader={atmosphereFragmentShader}
          uniforms={atmosphereUniforms}
          transparent
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* High-detail 4K planet surface */}
      <mesh
        ref={meshRef}
        onClick={handleClick}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
      >
        <sphereGeometry args={[planet.size, planetSegments, planetSegments]} />
        <shaderMaterial
          ref={planetMatRef}
          vertexShader={planetVertexShader}
          fragmentShader={planetFragmentShader}
          uniforms={planetUniforms}
        />
      </mesh>

      {/* Realistic icy planetary ring for Career Orbit */}
      {hasRing && (
        <mesh rotation={[Math.PI * 0.42, 0.18, 0]}>
          <ringGeometry args={[ringInner, ringOuter, 96]} />
          <shaderMaterial
            ref={ringMatRef}
            vertexShader={planetaryRingVertexShader}
            fragmentShader={planetaryRingFragmentShader}
            uniforms={ringUniforms}
            transparent
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Hover/active energy ring — pre-mounted to avoid hover hitch */}
      <mesh rotation={[Math.PI * 0.45, 0, 0]} visible={hovered || isActive}>
        <torusGeometry args={[planet.size * 1.35, 0.06, 8, 64]} />
        <meshBasicMaterial
          color={planet.glowColor}
          transparent opacity={0.7}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Active scan ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]} visible={isActive}>
        <ringGeometry args={[planet.size * 1.6, planet.size * 1.65, 64]} />
        <meshBasicMaterial
          color={planet.glowColor}
          transparent opacity={0.5}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Billboard label */}
      <Billboard position={[0, planet.size + 2.2, 0]}>
        <Text
          fontSize={0.72}
          color={planet.glowColor}
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.05}
          outlineColor="#000000"
        >
          {planet.icon} {planet.label}
        </Text>
      </Billboard>

      <Billboard position={[0, planet.size + 3.7, 0]} visible={hovered}>
        <Text
          fontSize={0.42}
          color="white"
          anchorX="center"
          anchorY="middle"
          maxWidth={10}
          textAlign="center"
          outlineWidth={0.04}
          outlineColor="#000000"
        >
          {planet.description}
        </Text>
      </Billboard>
    </group>
  );
}

export default memo(AdvancedPlanet);
