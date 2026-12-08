"use client";

import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface AsteroidBeltProps {
  count?: number;
}

function createRng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pure 3D spatial boulder displacement so coincident vertices on non-indexed faces
// move identically — zero torn triangles or spiky artifacts!
function asteroidDisplacement(x: number, y: number, z: number): number {
  const n1 = Math.sin(x * 2.3 + y * 1.7) * Math.cos(z * 2.1 - x * 1.1);
  const n2 = Math.sin(y * 4.7 - z * 3.9) * Math.cos(x * 4.3 + y * 2.9);
  const n3 = Math.sin(z * 8.1 + x * 7.3 + y * 6.7);

  // Subtle macro elongation + rocky ridges
  let disp = 1.0 + n1 * 0.22 + n2 * 0.11 + n3 * 0.045;

  // Sculpted impact craters on unit sphere directions
  const craters: Array<[number, number, number, number, number]> = [
    [0.65, 0.45, 0.60, 0.55, 0.22],
    [-0.70, -0.35, 0.62, 0.48, 0.18],
    [0.15, -0.82, -0.55, 0.44, 0.16],
    [-0.45, 0.72, -0.52, 0.40, 0.15],
  ];
  for (let c = 0; c < craters.length; c++) {
    const [cx, cy, cz, rad, depth] = craters[c];
    const dx = x - cx;
    const dy = y - cy;
    const dz = z - cz;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < rad) {
      const t = d / rad;
      // Bowl depression with raised ejecta rim
      const bowl = Math.cos(t * Math.PI * 0.5);
      const rim = Math.exp(-Math.pow((t - 0.85) * 6.0, 2.0)) * 0.35;
      disp -= bowl * bowl * depth - rim * depth;
    }
  }

  return Math.max(0.55, disp);
}

const asteroidVertexShader = /* glsl */`
  uniform float uTime;

  attribute vec4 aOrbit;
  attribute vec3 aTumble;
  attribute vec3 aMineral;

  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vMineral;

  mat3 rotY(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
  }
  mat3 rotX(float a) {
    float c = cos(a), s = sin(a);
    return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
  }

  void main() {
    vLocalPos = position;
    vMineral = aMineral;

    float rx = aTumble.x + uTime * aTumble.z;
    float ry = aTumble.y + uTime * aTumble.z * 0.72;
    mat3 tumbleMat = rotY(ry) * rotX(rx);

    // Transform local vertex by instance scale matrix, then tumble, then place on orbit
    vec4 scaled = instanceMatrix * vec4(position, 1.0);
    vec3 tumbledPos = tumbleMat * scaled.xyz;

    float ang = aOrbit.y + aOrbit.z * uTime;
    vec3 orbitOffset = vec3(cos(ang) * aOrbit.x, aOrbit.w, sin(ang) * aOrbit.x);
    vec3 worldPos = tumbledPos + orbitOffset;

    // Approximate inverse-transpose normal for non-uniform scale + tumble
    vec3 invScaledN = normal / vec3(
      length(instanceMatrix[0].xyz),
      length(instanceMatrix[1].xyz),
      length(instanceMatrix[2].xyz)
    );
    vWorldNormal = normalize(tumbleMat * invScaledN);
    vWorldPos = worldPos;

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const asteroidFragmentShader = /* glsl */`
  precision highp float;

  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vMineral;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float rockNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i);
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    return mix(
      mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
      mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
      f.z
    );
  }

  void main() {
    // Procedural mineral grain & micro-crater shading in rock local space
    vec3 p = vLocalPos * 4.5;
    float g1 = rockNoise(p);
    float g2 = rockNoise(p * 2.7 + 7.3);
    float strata = g1 * 0.65 + g2 * 0.35;

    // Perturb world normal slightly for crisp stony facet detail
    vec3 dpdx = dFdx(vWorldPos);
    vec3 dpdy = dFdy(vWorldPos);
    vec3 faceN = normalize(cross(dpdx, dpdy));
    vec3 N = normalize(mix(vWorldNormal, faceN, 0.25));

    vec3 L = normalize(-vWorldPos); // Sun is at (0,0,0)
    vec3 V = normalize(cameraPosition - vWorldPos);

    float ndotl = max(dot(N, L), 0.0);
    // Warm sunlit silicate/iron diffuse + subtle ambient cavity bounce
    vec3 rockAlbedo = vMineral * (0.68 + 0.55 * strata);
    vec3 sunLight = vec3(1.0, 0.92, 0.78) * (ndotl * 1.55);

    // Subtle metallic mineral specular glint on sun-facing ridges
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0001), 24.0) * (0.15 + 0.35 * g2) * smoothstep(0.0, 0.2, ndotl);

    // Galactic nebula & starlight bounce so the dark side has crisp 3D depth instead of pure black
    float rim = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.8);
    vec3 starAmbient = rockAlbedo * vec3(0.24, 0.26, 0.38) + vec3(0.14, 0.16, 0.28) * rim;

    vec3 col = rockAlbedo * sunLight + vec3(1.0, 0.94, 0.85) * spec + starAmbient;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function AsteroidBelt({ count = 1200 }: AsteroidBeltProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const { geometry, uniforms } = useMemo(() => {
    const geo = new THREE.IcosahedronGeometry(1, count > 700 ? 2 : 1);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).normalize();
      const d = asteroidDisplacement(v.x, v.y, v.z);
      pos.setXYZ(i, v.x * d, v.y * d, v.z * d);
    }
    geo.computeVertexNormals();

    const orbitArr   = new Float32Array(count * 4);
    const tumbleArr  = new Float32Array(count * 3);
    const mineralArr = new Float32Array(count * 3);
    const rand = createRng(1337);

    // Realistic asteroid compositions: C-type (dark slate), S-type (stony ochre), M-type (silvery iron)
    const rockTones = [
      [0.42, 0.39, 0.36], // Carbonaceous stony grey
      [0.58, 0.48, 0.38], // Silicate warm tan
      [0.64, 0.56, 0.48], // Bright highland regolith
      [0.50, 0.52, 0.56], // Nickel-iron metallic slate
      [0.48, 0.36, 0.28], // Iron-oxide basalt
    ];

    for (let i = 0; i < count; i++) {
      const t = rand();
      const radius = 66 + t * 10 + (rand() - 0.5) * 4.5;
      const angle0 = rand() * Math.PI * 2;
      const speed  = (0.06 + rand() * 0.05) * (rand() < 0.5 ? 1 : -1) * 0.015;
      const y      = (rand() - 0.5) * 3.4;

      orbitArr[i * 4]     = radius;
      orbitArr[i * 4 + 1] = angle0;
      orbitArr[i * 4 + 2] = speed;
      orbitArr[i * 4 + 3] = y;

      tumbleArr[i * 3]     = rand() * Math.PI * 2;
      tumbleArr[i * 3 + 1] = rand() * Math.PI * 2;
      tumbleArr[i * 3 + 2] = 0.14 + rand() * 0.38;

      const tone = rockTones[Math.floor(rand() * rockTones.length)];
      const brightness = 0.78 + rand() * 0.45;
      mineralArr[i * 3]     = tone[0] * brightness;
      mineralArr[i * 3 + 1] = tone[1] * brightness;
      mineralArr[i * 3 + 2] = tone[2] * brightness;
    }

    geo.setAttribute("aOrbit",   new THREE.InstancedBufferAttribute(orbitArr, 4));
    geo.setAttribute("aTumble",  new THREE.InstancedBufferAttribute(tumbleArr, 3));
    geo.setAttribute("aMineral", new THREE.InstancedBufferAttribute(mineralArr, 3));

    return {
      geometry: geo,
      uniforms: { uTime: { value: 0 } },
    };
  }, [count]);

  // Populate non-uniform boulder scale variations ONCE on mount
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const rand = createRng(7741);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const isLarge = rand() > 0.92;
      const base = isLarge ? 0.42 + rand() * 0.48 : 0.12 + rand() * 0.34;
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(
        base * (0.75 + rand() * 0.7),
        base * (0.55 + rand() * 0.55),
        base * (0.75 + rand() * 0.7),
      );
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [count]);

  useFrame((state) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <instancedMesh ref={meshRef} args={[geometry, undefined, count]} frustumCulled={false}>
      <shaderMaterial
        ref={matRef}
        vertexShader={asteroidVertexShader}
        fragmentShader={asteroidFragmentShader}
        uniforms={uniforms}
      />
    </instancedMesh>
  );
}

export default memo(AsteroidBelt);
