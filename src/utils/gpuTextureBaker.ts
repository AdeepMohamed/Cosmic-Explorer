import * as THREE from "three";

export interface BakePassConfig {
  vertexShader: string;
  fragmentShader: string;
  uniforms: Record<string, THREE.IUniform>;
  width: number;
  height: number;
  anisotropy?: number;
}

/**
 * Bakes a procedural GLSL shader once onto a GPU WebGLRenderTarget texture,
 * restoring all renderer state and disposing temporary geometry/materials.
 */
export function bakeShaderToRenderTarget(
  gl: THREE.WebGLRenderer,
  config: BakePassConfig
): THREE.WebGLRenderTarget {
  const { vertexShader, fragmentShader, uniforms, width, height, anisotropy = 8 } = config;

  const rt = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.UnsignedByteType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
    stencilBuffer: false,
  });
  rt.texture.wrapS = THREE.RepeatWrapping;
  rt.texture.wrapT = THREE.ClampToEdgeWrapping;
  rt.texture.anisotropy = Math.min(anisotropy, gl.capabilities.getMaxAnisotropy());

  const prevTarget = gl.getRenderTarget();
  const prevAutoClear = gl.autoClear;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geometry = new THREE.PlaneGeometry(2, 2);
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });

  const quad = new THREE.Mesh(geometry, material);
  scene.add(quad);

  try {
    gl.autoClear = true;
    gl.setRenderTarget(rt);
    gl.clear();
    gl.render(scene, camera);
  } finally {
    gl.setRenderTarget(prevTarget);
    gl.autoClear = prevAutoClear;
    geometry.dispose();
    material.dispose();
  }

  return rt;
}

const bakeQueue: Array<() => void> = [];
let bakeRafId: number | null = null;

function flushBakeQueue() {
  bakeRafId = null;
  const next = bakeQueue.shift();
  if (next) {
    next();
  }
  if (bakeQueue.length > 0 && typeof window !== "undefined") {
    bakeRafId = window.requestAnimationFrame(flushBakeQueue);
  }
}

/**
 * Schedules a GPU bake task one-per-animation-frame to keep startup silky smooth.
 */
export function scheduleGpuBake(task: () => void): () => void {
  let cancelled = false;
  const wrapped = () => {
    if (!cancelled) task();
  };
  bakeQueue.push(wrapped);
  if (bakeRafId === null && typeof window !== "undefined") {
    bakeRafId = window.requestAnimationFrame(flushBakeQueue);
  }
  return () => {
    cancelled = true;
    const idx = bakeQueue.indexOf(wrapped);
    if (idx !== -1) bakeQueue.splice(idx, 1);
  };
}
