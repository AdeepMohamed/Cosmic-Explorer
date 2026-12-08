"use client";

import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  galaxyVertexShader,
  galaxyFragmentShader,
  nebulaBakeVertexShader,
  nebulaBakeFragmentShader,
  nebulaDomeVertexShader,
  nebulaDomeFragmentShader,
} from "@/shaders/galaxy";
import { bakeShaderToRenderTarget, scheduleGpuBake } from "@/utils/gpuTextureBaker";

function createRng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let fallbackNebulaTex: THREE.DataTexture | null = null;
function getFallbackNebula(): THREE.DataTexture {
  if (!fallbackNebulaTex) {
    fallbackNebulaTex = new THREE.DataTexture(new Uint8Array([1, 2, 8, 255]), 1, 1, THREE.RGBAFormat);
    fallbackNebulaTex.needsUpdate = true;
  }
  return fallbackNebulaTex;
}

interface GalaxyStarfieldProps {
  starCount?: number;
  textureWidth?: number;
  textureHeight?: number;
}

function GalaxyStarfield({
  starCount = 55000,
  textureWidth = 2048,
  textureHeight = 1024,
}: GalaxyStarfieldProps) {
  const { gl } = useThree();
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const nebulaMatRef = useRef<THREE.ShaderMaterial>(null);

  const { geometry, starUniforms, nebulaUniforms } = useMemo(() => {
    const rand = createRng(42079);
    const STAR_COUNT = starCount;
    const positions = new Float32Array(STAR_COUNT * 3);
    const aColor    = new Float32Array(STAR_COUNT * 3);
    const aSize     = new Float32Array(STAR_COUNT);
    const aTwinkle  = new Float32Array(STAR_COUNT);

    // Spectral star color palette (O, B, A, F, G, K, M)
    const spectralColors = [
      [0.64, 0.78, 1.00], // O — blue supergiant
      [0.78, 0.88, 1.00], // B — blue-white
      [1.00, 1.00, 1.00], // A — pure white
      [1.00, 0.97, 0.88], // F — pale yellow-white
      [1.00, 0.90, 0.58], // G — solar yellow
      [1.00, 0.70, 0.36], // K — warm orange
      [1.00, 0.45, 0.25], // M — red dwarf/giant
    ];
    const weights = [0.02, 0.08, 0.14, 0.18, 0.32, 0.18, 0.08];

    function pickColor(): number[] {
      const r = rand();
      let sum = 0;
      for (let i = 0; i < weights.length; i++) {
        sum += weights[i];
        if (r < sum) return spectralColors[i];
      }
      return spectralColors[4];
    }

    for (let i = 0; i < STAR_COUNT; i++) {
      const bucket = rand();
      let x = 0, y = 0, z = 0;

      if (bucket < 0.12) {
        // Galactic core — dense luminous ellipsoid
        const r = Math.pow(rand(), 1.5) * 115;
        const th = rand() * Math.PI * 2;
        const ph = Math.acos(2 * rand() - 1);
        x = r * Math.sin(ph) * Math.cos(th);
        y = r * Math.sin(ph) * Math.sin(th) * 0.16;
        z = r * Math.cos(ph) - 380;
      } else if (bucket < 0.74) {
        // 4 logarithmic spiral arms
        const arm = Math.floor(rand() * 4);
        const t   = Math.pow(rand(), 0.55) * 5.8;
        const ang = t * 1.05 + arm * Math.PI * 0.5;
        const rad = t * 56 + rand() * 26;
        const spread = (1 - t / 5.8) * 18 + 3;
        x = Math.cos(ang) * rad + (rand() - 0.5) * spread;
        y = (rand() - 0.5) * spread * 0.2;
        z = Math.sin(ang) * rad - 380 + (rand() - 0.5) * spread;
      } else {
        // Deep-sky 360-degree halo field
        const r  = 240 + rand() * 1100;
        const th = rand() * Math.PI * 2;
        const ph = Math.acos(2 * rand() - 1);
        x = r * Math.sin(ph) * Math.cos(th);
        y = r * Math.sin(ph) * Math.sin(th) * 0.45;
        z = r * Math.cos(ph) - 200;
      }

      positions[i * 3]     = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      const col = pickColor();
      const dCore = Math.sqrt(x * x + (z + 380) * (z + 380));
      const brighten = Math.max(0, 1 - dCore / 220) * 0.25;
      aColor[i * 3]     = Math.min(1, col[0] + brighten);
      aColor[i * 3 + 1] = Math.min(1, col[1] + brighten * 0.7);
      aColor[i * 3 + 2] = Math.min(1, col[2] + brighten * 0.3);

      // Top ~1.5% stars get larger size to trigger optical diffraction spikes
      const isHero = rand() > 0.985;
      aSize[i]    = isHero ? 1.72 + rand() * 0.45 : 0.35 + rand() * 1.28;
      aTwinkle[i] = rand();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aColor",   new THREE.BufferAttribute(aColor,    3));
    geo.setAttribute("aSize",    new THREE.BufferAttribute(aSize,     1));
    geo.setAttribute("aTwinkle", new THREE.BufferAttribute(aTwinkle,  1));

    const sUniforms = {
      time:       { value: 0 },
      pixelRatio: { value: typeof window !== "undefined" ? Math.min(window.devicePixelRatio, 2) : 1 },
    };

    const nUniforms = {
      uNebulaMap: { value: getFallbackNebula() as THREE.Texture },
    };

    return { geometry: geo, starUniforms: sUniforms, nebulaUniforms: nUniforms };
  }, [starCount]);

  // Bake deep-space Milky Way nebula dome via staggered GPU queue
  useEffect(() => {
    let nebulaRT: THREE.WebGLRenderTarget | null = null;

    const cancelBake = scheduleGpuBake(() => {
      nebulaRT = bakeShaderToRenderTarget(gl, {
        vertexShader: nebulaBakeVertexShader,
        fragmentShader: nebulaBakeFragmentShader,
        uniforms: {},
        width: textureWidth,
        height: textureHeight,
      });

      if (nebulaMatRef.current) {
        nebulaMatRef.current.uniforms.uNebulaMap.value = nebulaRT.texture;
      }
    });

    return () => {
      cancelBake();
      nebulaRT?.dispose();
    };
  }, [gl, textureWidth, textureHeight]);

  useFrame((state) => {
    if (matRef.current) {
      matRef.current.uniforms.time.value = state.clock.elapsedTime;
    }
  });

  return (
    <group>
      {/* Pre-baked 2K Milky Way Nebula & Dust-Lane Sky Dome */}
      <mesh frustumCulled={false}>
        <sphereGeometry args={[2800, 32, 32]} />
        <shaderMaterial
          ref={nebulaMatRef}
          vertexShader={nebulaDomeVertexShader}
          fragmentShader={nebulaDomeFragmentShader}
          uniforms={nebulaUniforms}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {/* 55,000 Spectral Stars with 4-point Diffraction Spikes */}
      <points geometry={geometry} frustumCulled={false}>
        <shaderMaterial
          ref={matRef}
          vertexShader={galaxyVertexShader}
          fragmentShader={galaxyFragmentShader}
          uniforms={starUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}

export default memo(GalaxyStarfield);
