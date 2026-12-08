// ─── 2K/4K GPU Procedural Planet Texture Baker & Runtime PBR Shaders ──────────

export const planetBakeVertexShader = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Mode 0 = Albedo (RGB) + Specularity (A)
// Mode 1 = Tangent-Space Normal (RGB) + Cavity AO (A)
// Mode 2 = Night/Neon Emissive (RGB) + Cloud Mask (A)
export const planetBakeFragmentShader = /* glsl */`
  precision highp float;

  uniform float planetType;
  uniform float bakeMode;
  uniform vec3 uColor1;
  uniform vec3 uColor2;
  uniform vec3 uColor3;
  uniform vec3 uColor4;

  varying vec2 vUv;

  // ── High-quality 3D Simplex Noise ─────────────────────────────────────────
  vec3 mod289v3(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289v4(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x)  { return mod289v4(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289v3(i);
    vec4 p = permute(permute(permute(
        i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3  ns = n_ * D.wyz - D.xzx;
    vec4 j  = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x  = x_ * ns.x + ns.yyyy;
    vec4 y  = y_ * ns.x + ns.yyyy;
    vec4 h  = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  float fbm7(vec3 p) {
    float v = 0.0, a = 0.5, f = 1.0;
    for (int i = 0; i < 7; i++) {
      v += a * snoise(p * f);
      a *= 0.5;
      f *= 2.04;
    }
    return v;
  }

  float ridged5(vec3 p) {
    float v = 0.0, a = 0.5, f = 1.0;
    for (int i = 0; i < 5; i++) {
      float n = 1.0 - abs(snoise(p * f));
      v += a * n * n;
      a *= 0.5;
      f *= 2.12;
    }
    return v;
  }

  // Exact Three.js SphereGeometry equirectangular mapping
  vec3 uvToSphere(vec2 uv) {
    float uAngle = uv.x * 6.28318530718;
    float vAngle = (1.0 - uv.y) * 3.14159265359;
    return normalize(vec3(
      -cos(uAngle) * sin(vAngle),
       cos(vAngle),
       sin(uAngle) * sin(vAngle)
    ));
  }

  // Unified surface height function for normal-map baking
  float sampleHeight(vec3 p, vec2 uv, int pType) {
    if (pType == 0) {
      // Earth: deep ocean floor, continental shelf, mountain ridges
      float cont = fbm7(p * 2.1 + vec3(1.7));
      float ridges = ridged5(p * 5.2 + vec3(9.3)) * 0.32;
      float h = cont + max(0.0, cont + 0.05) * ridges;
      return max(h, -0.04); // flat ocean water surface
    } else if (pType == 1) {
      // Cyber Nexus: stepped megastructure plates & circuit trenches
      float plate = floor((fbm7(p * 3.5) * 0.5 + 0.5) * 6.0) / 6.0;
      vec2 g = abs(fract(uv * vec2(32.0, 16.0)) - 0.5);
      float trench = 1.0 - smoothstep(0.02, 0.06, min(g.x, g.y));
      return plate * 0.4 - trench * 0.18 + ridged5(p * 8.0) * 0.08;
    } else if (pType == 2) {
      // Innovation Sphere: archipelago ridges & deep ocean
      float h = fbm7(p * 2.6 + vec3(4.2)) + ridged5(p * 6.0) * 0.2;
      return max(h, 0.03);
    } else if (pType == 3) {
      // Career Orbit (Desert / Mars-like canyons & impact craters)
      float dunes = fbm7(p * 3.0) * 0.5 + ridged5(p * 7.5) * 0.35;
      float cracks = abs(fbm7(p * 9.0));
      return dunes - (1.0 - smoothstep(0.0, 0.06, cracks)) * 0.25;
    } else if (pType == 4) {
      // Hall of Legends (Faceted crystalline world)
      float crystal = ridged5(p * 5.5);
      float facets = abs(snoise(p * 14.0)) * 0.25;
      return crystal * 0.65 + facets;
    } else {
      // Communication Hub (Vortex bands & relay ridges)
      float swirl = fbm7(vec3(p.x * 3.0 + sin(p.y * 5.0) * 0.5, p.y * 5.5, p.z * 3.0));
      return swirl * 0.4 + ridged5(p * 6.0) * 0.15;
    }
  }

  void main() {
    vec3 p = uvToSphere(vUv);
    int pType = int(planetType + 0.5);
    int mode  = int(bakeMode + 0.5);

    if (mode == 0) {
      // ── MODE 0: ALBEDO (RGB) + SPECULARITY (A) ────────────────────────────
      vec3 col = vec3(0.0);
      float spec = 0.05;

      if (pType == 0) {
        // Photorealistic Earth
        float lat = abs(p.y);
        float cont = fbm7(p * 2.1 + vec3(1.7));
        float ridges = ridged5(p * 5.2 + vec3(9.3));
        float moisture = fbm7(p * 3.4 + vec3(42.0)) * 0.5 + 0.5;
        float h = cont + max(0.0, cont + 0.05) * ridges * 0.32;

        if (h < -0.04) {
          // Deep to coastal ocean bathymetry
          float depth = clamp((h + 0.45) / 0.41, 0.0001, 1.0);
          vec3 abyss = vec3(0.008, 0.032, 0.14);
          vec3 shelf = vec3(0.02, 0.16, 0.38);
          col = mix(abyss, shelf, pow(depth, 2.2));
          spec = 0.92;
        } else if (h < -0.01) {
          // Shallow turquoise reef / shelf
          float t = (h + 0.04) / 0.03;
          col = mix(vec3(0.02, 0.18, 0.42), vec3(0.06, 0.36, 0.48), t);
          spec = 0.85;
        } else if (h < 0.025) {
          // Coastline beach / lowlands
          col = mix(vec3(0.55, 0.50, 0.34), vec3(0.10, 0.34, 0.12), (h + 0.01) / 0.035);
          spec = 0.12;
        } else if (h < 0.34) {
          // Forests, grasslands & arid subtropics
          vec3 forest = vec3(0.06, 0.24, 0.07);
          vec3 savanna = vec3(0.28, 0.32, 0.11);
          vec3 desert = vec3(0.54, 0.42, 0.24);
          float aridity = smoothstep(0.35, 0.72, 1.0 - moisture) * smoothstep(0.05, 0.55, lat) * (1.0 - smoothstep(0.55, 0.8, lat));
          col = mix(forest, savanna, smoothstep(0.1, 0.3, h));
          col = mix(col, desert, aridity * 0.85);
          spec = 0.06;
        } else if (h < 0.54) {
          // Rocky alpine peaks
          float t = (h - 0.34) / 0.20;
          col = mix(vec3(0.26, 0.22, 0.18), vec3(0.48, 0.45, 0.42), t);
          spec = 0.12;
        } else {
          // Snow-capped summits
          col = vec3(0.88, 0.91, 0.96);
          spec = 0.35;
        }
        // Polar ice caps
        float iceMask = smoothstep(0.76, 0.90, lat + cont * 0.12);
        col = mix(col, vec3(0.88, 0.93, 0.98), iceMask);
        spec = mix(spec, 0.42, iceMask);
      } else if (pType == 1) {
        // Cyber Nexus: dark obsidian metal plates + glowing grid + circuit districts
        float base = fbm7(p * 3.5) * 0.5 + 0.5;
        vec3 plateCol = mix(vec3(0.015, 0.018, 0.05), vec3(0.05, 0.03, 0.14), base);
        vec2 gUV = vUv * vec2(32.0, 16.0);
        float gx = 1.0 - smoothstep(0.0, 0.045, abs(fract(gUV.x) - 0.5));
        float gy = 1.0 - smoothstep(0.0, 0.045, abs(fract(gUV.y) - 0.5));
        float grid = max(gx, gy);
        float city = smoothstep(0.48, 0.82, fbm7(p * 7.5));
        col = mix(plateCol, uColor2 * 0.42, city * 0.75);
        col = mix(col, uColor1 * 0.8, grid * 0.7);
        spec = mix(0.65, 0.9, grid);
      } else if (pType == 2) {
        // Innovation Sphere: sapphire ocean + bioluminescent tech archipelagos
        float h = fbm7(p * 2.6 + vec3(4.2)) + ridged5(p * 6.0) * 0.2;
        if (h < 0.03) {
          float depth = clamp((h + 0.4) / 0.43, 0.0001, 1.0);
          col = mix(vec3(0.005, 0.04, 0.18), vec3(0.0, 0.24, 0.46), pow(depth, 1.6));
          spec = 0.94;
        } else {
          float t = clamp((h - 0.03) / 0.45, 0.0, 1.0);
          col = mix(vec3(0.02, 0.22, 0.30), vec3(0.16, 0.45, 0.52), t);
          spec = 0.22;
        }
      } else if (pType == 3) {
        // Career Orbit: Martian iron-oxide canyons, dark basalt plains & ochre ridges
        float h = fbm7(p * 3.0);
        float ridge = ridged5(p * 7.5);
        float cracks = 1.0 - smoothstep(0.0, 0.055, abs(fbm7(p * 9.0)));
        col = mix(vec3(0.24, 0.09, 0.04), vec3(0.68, 0.36, 0.12), smoothstep(-0.25, 0.45, h));
        col = mix(col, vec3(0.84, 0.56, 0.26), ridge * 0.45);
        col = mix(col, vec3(0.14, 0.05, 0.02), cracks * 0.65);
        spec = 0.08 + cracks * 0.15;
      } else if (pType == 4) {
        // Hall of Legends: brushed gold & diamond-white crystal facets
        float h = fbm7(p * 3.4);
        float facet = abs(snoise(p * 14.0));
        vec3 bronze = vec3(0.26, 0.16, 0.02);
        vec3 gold   = vec3(0.92, 0.70, 0.16);
        vec3 pale   = vec3(1.00, 0.92, 0.55);
        col = mix(bronze, gold, smoothstep(-0.2, 0.5, h));
        col = mix(col, pale, smoothstep(0.42, 0.78, h));
        col = mix(col, vec3(0.94, 0.92, 1.0), smoothstep(0.62, 0.92, facet) * 0.85);
        spec = 0.92;
      } else {
        // Communication Hub: deep violet gas/ice bands with magenta storm eyes
        float swirl = fbm7(vec3(p.x * 3.0 + sin(p.y * 5.0) * 0.5, p.y * 5.5, p.z * 3.0));
        float band = sin(p.y * 14.0 + swirl * 3.2) * 0.5 + 0.5;
        col = mix(vec3(0.06, 0.01, 0.14), vec3(0.46, 0.04, 0.58), band);
        col = mix(col, vec3(0.88, 0.14, 0.64), smoothstep(0.55, 0.9, swirl * 0.5 + 0.5) * 0.65);
        spec = 0.55;
      }

      gl_FragColor = vec4(col, spec);
    } else if (mode == 1) {
      // ── MODE 1: TANGENT-SPACE NORMAL MAP (RGB) + CAVITY AO (A) ───────────
      float uAngle = vUv.x * 6.28318530718;
      vec3 T = normalize(vec3(sin(uAngle), 0.0, cos(uAngle)));
      vec3 B = normalize(cross(p, T));

      float eps = 0.0022;
      float hC = sampleHeight(p, vUv, pType);
      float hT = sampleHeight(normalize(p + T * eps), vUv + vec2(0.0005, 0.0), pType);
      float hB = sampleHeight(normalize(p + B * eps), vUv + vec2(0.0, 0.001), pType);

      float bumpStrength = (pType == 5) ? 2.2 : (pType == 4 || pType == 3) ? 5.5 : 4.2;
      float dT = (hT - hC) * bumpStrength;
      float dB = (hB - hC) * bumpStrength;

      vec3 tNormal = normalize(vec3(-dT, -dB, 1.0));
      float ao = clamp(0.72 + hC * 0.65, 0.45, 1.0);
      gl_FragColor = vec4(tNormal * 0.5 + 0.5, ao);
    } else {
      // ── MODE 2: NIGHT/NEON EMISSIVE (RGB) + CLOUD MASK (A) ───────────────
      vec3 emissive = vec3(0.0);
      float clouds = 0.0;

      if (pType == 0) {
        // Earth city lights on flat/coastal land + subtle multi-octave clouds
        float cont = fbm7(p * 2.1 + vec3(1.7));
        float landMask = smoothstep(-0.01, 0.04, cont) * (1.0 - smoothstep(0.25, 0.5, cont)) * (1.0 - smoothstep(0.62, 0.78, abs(p.y)));
        float urban = smoothstep(0.32, 0.72, fbm7(p * 14.0 + vec3(500.0)));
        float sparks = smoothstep(0.55, 0.85, snoise(p * 42.0));
        emissive = landMask * (urban * 0.65 + urban * sparks * 1.4) * vec3(1.0, 0.76, 0.34);

        // Swirling atmospheric weather systems
        vec3 warp = vec3(snoise(p * 2.5), snoise(p * 2.5 + 11.3), snoise(p * 2.5 + 27.1)) * 0.35;
        float c = fbm7((p + warp) * 3.1 + vec3(8.2));
        clouds = smoothstep(0.08, 0.54, c);
      } else if (pType == 1) {
        // Cyber city neon nodes & data conduits
        vec2 gUV = vUv * vec2(32.0, 16.0);
        float gx = 1.0 - smoothstep(0.0, 0.035, abs(fract(gUV.x) - 0.5));
        float gy = 1.0 - smoothstep(0.0, 0.035, abs(fract(gUV.y) - 0.5));
        float nodes = smoothstep(0.58, 0.90, fbm7(p * 16.0 + vec3(31.0)));
        emissive = uColor1 * (max(gx, gy) * 0.45 + nodes * 1.8) + uColor3 * smoothstep(0.75, 0.95, snoise(p * 26.0)) * 0.9;
      } else if (pType == 2) {
        // Innovation Sphere: bioluminescent reefs + soft wispy clouds
        float bio = smoothstep(0.45, 0.86, fbm7(p * 12.0 + vec3(19.0)));
        emissive = bio * vec3(0.0, 0.85, 1.0) * 0.9;
        float c = fbm7(p * 2.8 + vec3(21.4));
        clouds = smoothstep(0.14, 0.58, c) * 0.85;
      } else if (pType == 3) {
        // Faint warm geothermal canyon glow
        float cracks = 1.0 - smoothstep(0.0, 0.03, abs(fbm7(p * 9.0)));
        emissive = cracks * vec3(1.0, 0.35, 0.05) * 0.55;
      } else if (pType == 4) {
        // Golden crystal veins
        float glitter = smoothstep(0.68, 0.94, abs(snoise(p * 18.0)));
        emissive = glitter * vec3(1.0, 0.86, 0.38) * 1.1;
      } else {
        // Communication relay bands
        float ring = smoothstep(0.62, 0.92, abs(snoise(vec3(length(p.xz) * 7.0, p.y * 3.5, 1.2))));
        emissive = ring * vec3(1.0, 0.2, 0.95) * 0.95;
        float c = fbm7(p * 3.6 + vec3(5.0));
        clouds = smoothstep(0.2, 0.65, c) * 0.45;
      }

      gl_FragColor = vec4(emissive, clouds);
    }
  }
`;

// ─── Lean 4K Runtime Planet PBR Shader (3 Texture Reads + Normal Map) ────────

export const planetVertexShader = /* glsl */`
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;
  varying vec3 vViewDirection;
  varying vec3 vTangent;
  varying vec3 vBitangent;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);

    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    vViewDirection = normalize(cameraPosition - worldPos.xyz);

    // Exact world-space TBN for spherical normal mapping
    vec3 objN = normalize(position);
    float uAngle = uv.x * 6.28318530718;
    vec3 objT = normalize(vec3(sin(uAngle), 0.0, cos(uAngle)));
    vec3 objB = normalize(cross(objN, objT));

    mat3 normMat3 = mat3(modelMatrix);
    vWorldNormal = normalize(normMat3 * objN);
    vTangent     = normalize(normMat3 * objT);
    vBitangent   = normalize(normMat3 * objB);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const planetFragmentShader = /* glsl */`
  precision highp float;

  uniform float time;
  uniform float planetType;
  uniform vec3 sunPosition;
  uniform vec3 atmosphereColor;
  uniform sampler2D uAlbedoMap;
  uniform sampler2D uSurfaceMap;
  uniform sampler2D uFxMap;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;
  varying vec3 vViewDirection;
  varying vec3 vTangent;
  varying vec3 vBitangent;

  void main() {
    vec4 albedoSpec = texture2D(uAlbedoMap, vUv);
    vec4 normAo     = texture2D(uSurfaceMap, vUv);
    vec4 fx         = texture2D(uFxMap, vUv);

    vec3 surfColor = albedoSpec.rgb;
    float specMask = albedoSpec.a;
    float ao       = normAo.a;

    // Perturb world normal using baked 2K tangent-space normal map
    vec3 mapN = normAo.rgb * 2.0 - 1.0;
    vec3 N = normalize(vTangent * mapN.x + vBitangent * mapN.y + vWorldNormal * mapN.z);
    vec3 geomN = normalize(vWorldNormal);

    vec3 L = normalize(sunPosition - vWorldPosition);
    vec3 V = normalize(vViewDirection);

    // Macro & micro diffuse illumination
    float geomNdotL = dot(geomN, L);
    float NdotL = max(dot(N, L), 0.0);
    // Soften self-shadowing near horizon
    float shadowMask = smoothstep(-0.08, 0.14, geomNdotL);
    float diffuse = NdotL * shadowMask;

    // Subtle atmospheric ambient + bounce
    vec3 ambient = surfColor * (0.035 + 0.03 * ao) + atmosphereColor * 0.015;

    // Specular highlight (sharper on water/crystal, broad on rock)
    vec3 H = normalize(L + V);
    float shininess = mix(24.0, 110.0, specMask);
    float specPow = pow(max(dot(N, H), 0.0001), shininess) * specMask * shadowMask;
    // Grazing Fresnel reflection boost on oceans & crystal
    float oneMinusNdotV = max(1.0 - max(dot(geomN, V), 0.0), 0.0001);
    float fresnel = pow(oneMinusNdotV, 4.0);
    vec3 specColor = vec3(1.0, 0.96, 0.88) * (specPow * (0.85 + 0.6 * fresnel));

    // Terminator twilight scattering (warm sunset band along day-night boundary)
    float terminator = exp(-pow(geomNdotL * 4.2, 2.0)) * (1.0 - max(dot(geomN, V), 0.0) * 0.4);
    vec3 twilight = mix(atmosphereColor, vec3(1.0, 0.48, 0.18), 0.55) * terminator * 0.22;

    // Drifting 2K cloud layer + subtle cloud shadow onto surface
    int pType = int(planetType + 0.5);
    vec3 cloudLayer = vec3(0.0);
    float cloudAlpha = 0.0;
    if (pType == 0 || pType == 2 || pType == 5) {
      vec2 cloudUv = vec2(fract(vUv.x + time * 0.0045), vUv.y);
      float cloud = texture2D(uFxMap, cloudUv).a;
      // Offset sample toward light for soft cloud shadow
      vec2 shadowUv = vec2(fract(cloudUv.x - 0.0035), clamp(cloudUv.y - 0.0015, 0.0, 1.0));
      float cloudShadow = texture2D(uFxMap, shadowUv).a;

      diffuse *= (1.0 - cloudShadow * 0.38);
      float cloudLit = smoothstep(-0.15, 0.25, geomNdotL) * (0.15 + 0.85 * max(geomNdotL, 0.0));
      vec3 cloudTint = (pType == 5) ? vec3(0.95, 0.72, 1.0) : vec3(0.96, 0.98, 1.0);
      cloudLayer = cloudTint * cloudLit + mix(atmosphereColor, vec3(1.0, 0.5, 0.2), 0.5) * terminator * 0.35;
      cloudAlpha = cloud * 0.82;
    }

    // Night-side city lights & self-illumination
    vec3 emissive = vec3(0.0);
    if (pType == 0) {
      // City lights appear smoothly on the night side, slightly veiled by clouds
      float nightMask = smoothstep(0.12, -0.14, geomNdotL);
      emissive = fx.rgb * nightMask * (1.0 - cloudAlpha * 0.65) * 1.45;
    } else if (pType == 1) {
      // Cyber planet pulses gently
      float pulse = 0.85 + 0.25 * sin(time * 1.8 + vUv.y * 12.0);
      emissive = fx.rgb * pulse * 1.15;
    } else if (pType == 2) {
      float pulse = 0.75 + 0.3 * sin(time * 1.4 + vUv.x * 18.0);
      emissive = fx.rgb * pulse * (0.45 + 0.65 * smoothstep(0.2, -0.1, geomNdotL));
    } else {
      emissive = fx.rgb * (0.5 + 0.5 * smoothstep(0.25, -0.15, geomNdotL));
    }

    // Subtle atmospheric Rayleigh rim sheen on surface edge
    vec3 rimGlow = atmosphereColor * pow(oneMinusNdotV, 3.2) * (0.18 + 0.55 * max(geomNdotL, 0.0));

    vec3 litSurface = surfColor * diffuse * ao + ambient + specColor + twilight;
    vec3 finalColor = mix(litSurface, cloudLayer, cloudAlpha) + emissive + rimGlow;

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

// ─── Atmosphere Rim Shader ─────────────────────────────────────────────────

export const atmosphereVertexShader = /* glsl */`
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const atmosphereFragmentShader = /* glsl */`
  precision highp float;

  uniform vec3 atmosphereColor;
  uniform float atmosphereIntensity;
  uniform vec3 sunPosition;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPosition);
    // BackSide shell: dot(-N, V) is 0 at outer silhouette and ~0.38 at planet limb
    float limb = clamp(dot(-N, V) * 2.35, 0.0001, 1.0);
    float rim = pow(limb, 2.2);

    vec3 L = normalize(sunPosition - vWorldPosition);
    float sunFacing = smoothstep(-0.35, 0.85, dot(N, L));

    vec3 dayColor = atmosphereColor * 1.5;
    vec3 termColor = mix(atmosphereColor, vec3(1.0, 0.45, 0.18), 0.5);
    vec3 finalColor = mix(termColor, dayColor, sunFacing);

    float alpha = rim * atmosphereIntensity * (0.12 + 0.88 * sunFacing);
    gl_FragColor = vec4(finalColor, clamp(alpha, 0.0, 0.85));
  }
`;

// ─── Planetary Ice & Dust Ring Shader ───────────────────────────────────────

export const planetaryRingVertexShader = /* glsl */`
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  void main() {
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const planetaryRingFragmentShader = /* glsl */`
  precision highp float;

  uniform float innerRadius;
  uniform float outerRadius;
  uniform vec3 ringColor;
  uniform vec3 sunPosition;
  uniform vec3 planetCenter;
  uniform float planetRadius;

  varying vec3 vLocalPos;
  varying vec3 vWorldPos;

  void main() {
    float r = length(vLocalPos.xy);
    float t = clamp((r - innerRadius) / (outerRadius - innerRadius), 0.0, 1.0);

    // Multi-frequency icy ringlets + Cassini-style division
    float bands = sin(t * 48.0) * 0.5 + 0.5;
    float fine  = sin(t * 140.0) * 0.5 + 0.5;
    float cassiniGap = smoothstep(0.02, 0.06, abs(t - 0.64));
    float innerGap   = smoothstep(0.01, 0.04, abs(t - 0.28));
    float edgeFade   = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.86, 1.0, t));

    float density = (0.35 + 0.45 * bands + 0.2 * fine) * cassiniGap * innerGap * edgeFade;

    // Planet shadow cast across the back of the ring
    vec3 toSun = normalize(sunPosition - planetCenter);
    vec3 rel = vWorldPos - planetCenter;
    float proj = dot(rel, toSun);
    float perpDist = length(rel - toSun * proj);
    float inShadow = (proj < 0.0) ? smoothstep(planetRadius * 0.92, planetRadius * 1.08, perpDist) : 1.0;

    vec3 col = mix(ringColor * 0.7, vec3(1.0, 0.94, 0.85), bands * 0.65) * (0.12 + 0.88 * inShadow);
    gl_FragColor = vec4(col, density * 0.68);
  }
`;
