// ─── 4K Galaxy Starfield, Deep-Space Nebula Dome & Solar Shaders ──────────────

export const galaxyVertexShader = /* glsl */`
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aTwinkle;

  uniform float time;
  uniform float pixelRatio;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSpike;

  void main() {
    vColor = aColor;
    float twinkle = sin(time * (0.9 + aTwinkle * 1.6) + aTwinkle * 100.0) * 0.5 + 0.5;
    vAlpha = 0.48 + twinkle * 0.52;

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPos.z, 1.0);
    float ptSize = aSize * pixelRatio * (310.0 / dist);

    // Brightest hero stars get optical 4-point diffraction spikes
    vSpike = step(1.68, aSize);
    gl_PointSize = clamp(ptSize, 0.65, vSpike > 0.5 ? 11.0 : 5.5);
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const galaxyFragmentShader = /* glsl */`
  precision highp float;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSpike;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d2 = dot(uv, uv);
    if (d2 > 0.25) discard;

    // Crisp airy-disk core + soft halo (sqrt-free for core)
    float core = exp(-d2 * 64.0);
    float halo = exp(-d2 * 14.0) * 0.55;

    // Subtle 4-point telescope diffraction spikes on bright O/B stars
    float spike = 0.0;
    if (vSpike > 0.5) {
      float ax = exp(-abs(uv.y) * 28.0) * exp(-abs(uv.x) * 6.5);
      float ay = exp(-abs(uv.x) * 28.0) * exp(-abs(uv.y) * 6.5);
      spike = (ax + ay) * 0.65;
    }

    float intensity = (core * 1.45 + halo + spike) * vAlpha;
    vec3 col = mix(vColor, vec3(1.0), core * 0.55);
    gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 1.0));
  }
`;

// ─── Deep-Space Milky Way Nebula Bake & Dome ────────────────────────────────

export const nebulaBakeVertexShader = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const nebulaBakeFragmentShader = /* glsl */`
  precision highp float;
  varying vec2 vUv;

  vec3 mod289v3(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 mod289v4(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 permute(vec4 x){return mod289v4(((x*34.0)+1.0)*x);}
  vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
  float snoise(vec3 v){
    const vec2 C=vec2(1.0/6.0,1.0/3.0);
    const vec4 D=vec4(0.0,0.5,1.0,2.0);
    vec3 i=floor(v+dot(v,C.yyy));
    vec3 x0=v-i+dot(i,C.xxx);
    vec3 g=step(x0.yzx,x0.xyz);
    vec3 l=1.0-g;
    vec3 i1=min(g.xyz,l.zxy);
    vec3 i2=max(g.xyz,l.zxy);
    vec3 x1=x0-i1+C.xxx;
    vec3 x2=x0-i2+C.yyy;
    vec3 x3=x0-D.yyy;
    i=mod289v3(i);
    vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
    float n_=0.142857142857;
    vec3 ns=n_*D.wyz-D.xzx;
    vec4 j=p-49.0*floor(p*ns.z*ns.z);
    vec4 x_=floor(j*ns.z);
    vec4 y_=floor(j-7.0*x_);
    vec4 x=x_*ns.x+ns.yyyy;
    vec4 y=y_*ns.x+ns.yyyy;
    vec4 h=1.0-abs(x)-abs(y);
    vec4 b0=vec4(x.xy,y.xy);
    vec4 b1=vec4(x.zw,y.zw);
    vec4 s0=floor(b0)*2.0+1.0;
    vec4 s1=floor(b1)*2.0+1.0;
    vec4 sh=-step(h,vec4(0.0));
    vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
    vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
    vec3 p0=vec3(a0.xy,h.x);
    vec3 p1=vec3(a0.zw,h.y);
    vec3 p2=vec3(a1.xy,h.z);
    vec3 p3=vec3(a1.zw,h.w);
    vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
    p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
    vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
    m=m*m;
    return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
  }

  float fbm6(vec3 p) {
    float v = 0.0, a = 0.5, f = 1.0;
    for (int i = 0; i < 6; i++) {
      v += a * snoise(p * f);
      a *= 0.5;
      f *= 2.05;
    }
    return v;
  }

  void main() {
    float uAngle = vUv.x * 6.28318530718;
    float vAngle = (1.0 - vUv.y) * 3.14159265359;
    vec3 dir = normalize(vec3(-cos(uAngle) * sin(vAngle), cos(vAngle), sin(uAngle) * sin(vAngle)));

    // Tilt galactic plane slightly for dramatic diagonal Milky Way sweep
    float tilt = 0.36;
    float cs = cos(tilt), sn = sin(tilt);
    vec3 gDir = vec3(dir.x, dir.y * cs - dir.z * sn, dir.y * sn + dir.z * cs);

    float band = exp(-pow(gDir.y * 3.6, 2.0));
    vec3 warp = vec3(fbm6(gDir * 2.2), fbm6(gDir * 2.2 + 7.1), fbm6(gDir * 2.2 + 19.4)) * 0.45;
    float cloud1 = fbm6((gDir + warp) * 2.8) * 0.5 + 0.5;
    float cloud2 = fbm6((gDir - warp * 0.6) * 5.5 + 3.7) * 0.5 + 0.5;
    // Dark galactic dust absorption rift along the center of the band
    float dustRift = smoothstep(0.32, 0.72, fbm6(gDir * 4.5 + warp * 1.2) * 0.5 + 0.5);
    float dustMask = 1.0 - band * dustRift * 0.72;

    // Subtle deep-space palette — rich cosmic obsidian, sapphire, violet, warm core
    vec3 spaceBg = vec3(0.004, 0.006, 0.022);
    vec3 blueNeb = vec3(0.025, 0.085, 0.22) * pow(max(cloud1, 0.0001), 1.65);
    vec3 violNeb = vec3(0.095, 0.028, 0.20) * pow(max(cloud2, 0.0001), 2.0);
    vec3 coreGlow = vec3(0.18, 0.10, 0.06) * exp(-length(gDir - vec3(0.0, 0.0, -1.0)) * 2.2);

    vec3 col = spaceBg + (blueNeb * 0.52 + violNeb * 0.45) * (0.28 + 0.78 * band) * dustMask + coreGlow * dustMask;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const nebulaDomeVertexShader = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const nebulaDomeFragmentShader = /* glsl */`
  uniform sampler2D uNebulaMap;
  varying vec2 vUv;
  void main() {
    gl_FragColor = texture2D(uNebulaMap, vUv);
  }
`;

// ─── NASA SDO-Style Photorealistic Sun & Corona Shaders ───────────────────────

export const sunVertexShader = /* glsl */`
  varying vec3 vNormal;
  varying vec3 vWorldNormal;
  varying vec3 vPosition;
  varying vec3 vWorldPos;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vPosition = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const sunFragmentShader = /* glsl */`
  precision highp float;

  uniform float time;
  varying vec3 vNormal;
  varying vec3 vWorldNormal;
  varying vec3 vPosition;
  varying vec3 vWorldPos;

  vec3 mod289v3(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 mod289v4(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 permute(vec4 x){return mod289v4(((x*34.0)+1.0)*x);}
  vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
  float snoise(vec3 v){
    const vec2 C=vec2(1.0/6.0,1.0/3.0);
    const vec4 D=vec4(0.0,0.5,1.0,2.0);
    vec3 i=floor(v+dot(v,C.yyy));
    vec3 x0=v-i+dot(i,C.xxx);
    vec3 g=step(x0.yzx,x0.xyz);
    vec3 l=1.0-g;
    vec3 i1=min(g.xyz,l.zxy);
    vec3 i2=max(g.xyz,l.zxy);
    vec3 x1=x0-i1+C.xxx;
    vec3 x2=x0-i2+C.yyy;
    vec3 x3=x0-D.yyy;
    i=mod289v3(i);
    vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
    float n_=0.142857142857;
    vec3 ns=n_*D.wyz-D.xzx;
    vec4 j=p-49.0*floor(p*ns.z*ns.z);
    vec4 x_=floor(j*ns.z);
    vec4 y_=floor(j-7.0*x_);
    vec4 x=x_*ns.x+ns.yyyy;
    vec4 y=y_*ns.x+ns.yyyy;
    vec4 h=1.0-abs(x)-abs(y);
    vec4 b0=vec4(x.xy,y.xy);
    vec4 b1=vec4(x.zw,y.zw);
    vec4 s0=floor(b0)*2.0+1.0;
    vec4 s1=floor(b1)*2.0+1.0;
    vec4 sh=-step(h,vec4(0.0));
    vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
    vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
    vec3 p0=vec3(a0.xy,h.x);
    vec3 p1=vec3(a0.zw,h.y);
    vec3 p2=vec3(a1.xy,h.z);
    vec3 p3=vec3(a1.zw,h.w);
    vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
    p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
    vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
    m=m*m;
    return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
  }

  void main() {
    float t = time * 0.18;
    vec3 p = normalize(vPosition) * 3.2;

    // Solar convection cells (granulation) + magnetic active filaments
    float n1 = snoise(p * 0.9 + vec3(t, t * 0.6, -t * 0.4));
    float n2 = snoise(p * 2.4 - vec3(t * 0.9, -t * 0.5, t * 0.7));
    float gran = 1.0 - abs(snoise(p * 5.2 + vec3(n1 * 0.6, t * 0.4, n2 * 0.6)));
    gran = pow(max(gran, 0.0001), 1.4);

    float plasma = (n1 * 0.45 + n2 * 0.3 + gran * 0.55) * 0.5 + 0.35;
    // Occasional dark magnetic sunspots
    float spot = smoothstep(0.62, 0.88, n1 * 0.7 + n2 * 0.3);

    vec3 umbra     = vec3(0.28, 0.04, 0.005);
    vec3 crimson   = vec3(0.92, 0.20, 0.02);
    vec3 orange    = vec3(1.00, 0.56, 0.08);
    vec3 gold      = vec3(1.00, 0.86, 0.42);
    vec3 whiteHot  = vec3(1.25, 1.15, 0.92);

    vec3 col = mix(umbra, crimson, smoothstep(0.05, 0.30, plasma));
    col = mix(col, orange,   smoothstep(0.28, 0.54, plasma));
    col = mix(col, gold,     smoothstep(0.50, 0.76, plasma));
    col = mix(col, whiteHot, smoothstep(0.74, 0.96, plasma));
    col = mix(col, umbra * 1.4, spot * 0.65);

    // Realistic solar limb darkening + glowing chromosphere rim
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndotv = max(dot(normalize(vWorldNormal), viewDir), 0.0);
    float limbDark = pow(max(ndotv, 0.0001), 0.45);
    float chromoRim = pow(max(1.0 - ndotv, 0.0001), 4.0);
    col = col * (0.42 + 0.68 * limbDark) + vec3(1.0, 0.35, 0.06) * chromoRim * 0.9;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const coronaVertexShader = /* glsl */`
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main(){
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const coronaFragmentShader = /* glsl */`
  precision highp float;

  uniform float time;
  uniform vec3 coronaColor;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main(){
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    // Smooth outer falloff on BackSide sphere
    float limb = clamp(dot(-N, V) * 1.65, 0.0, 1.0);
    float rim = pow(max(limb, 0.0001), 2.8);
    float pulse = 0.88 + 0.12 * sin(time * 1.2 + vWorldPos.x * 0.5);
    gl_FragColor = vec4(coronaColor, rim * 0.65 * pulse);
  }
`;

export const flareVertexShader = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const flareFragmentShader = /* glsl */`
  precision highp float;
  uniform float time;
  uniform vec3 flareColor;
  varying vec2 vUv;

  void main() {
    // Taper smoothly at both ends of the arc and across tube cross-section
    float arcFade = sin(vUv.x * 3.14159265);
    float tubeCore = sin(vUv.y * 3.14159265);
    float flow = 0.72 + 0.28 * sin(vUv.x * 16.0 - time * 3.2);
    float alpha = pow(max(arcFade, 0.0001), 1.5) * pow(max(tubeCore, 0.0001), 1.4) * flow * 0.72;
    vec3 col = mix(flareColor, vec3(1.0, 0.92, 0.65), tubeCore * 0.55);
    gl_FragColor = vec4(col, alpha);
  }
`;
