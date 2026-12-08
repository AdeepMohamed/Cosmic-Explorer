export type QualityTier = "low" | "medium" | "high";

export interface QualitySettings {
  dpr: number;
  multisampling: number;
  bloomEnabled: boolean;
  bloomLevels: number;
  bloomResolutionScale: number;
  starCount: number;
  asteroidCount: number;
  planetSegments: number;
  atmoSegments: number;
  textureWidth: number;
  textureHeight: number;
}

export function detectInitialQualityTier(): QualityTier {
  if (typeof window === "undefined") return "medium";

  const isSmallScreen = window.innerWidth < 768;
  const isCoarsePointer = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;

  if (isSmallScreen || isCoarsePointer || cores <= 4 || memory <= 4) {
    return "low";
  }

  if (cores >= 8 && memory >= 8) {
    return "high";
  }

  return "medium";
}

export function getQualitySettings(tier: QualityTier): QualitySettings {
  const nativeDpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1.5;

  if (tier === "low") {
    return {
      dpr: Math.min(nativeDpr, 1.15),
      multisampling: 0,
      bloomEnabled: false,
      bloomLevels: 3,
      bloomResolutionScale: 0.35,
      starCount: 22000,
      asteroidCount: 550,
      planetSegments: 40,
      atmoSegments: 28,
      textureWidth: 1024,
      textureHeight: 512,
    };
  }

  if (tier === "medium") {
    return {
      dpr: Math.min(nativeDpr, 1.5),
      multisampling: 0,
      bloomEnabled: true,
      bloomLevels: 4,
      bloomResolutionScale: 0.5,
      starCount: 38000,
      asteroidCount: 850,
      planetSegments: 52,
      atmoSegments: 36,
      textureWidth: 1024,
      textureHeight: 512,
    };
  }

  return {
    dpr: Math.min(nativeDpr, 2),
    multisampling: 4,
    bloomEnabled: true,
    bloomLevels: 5,
    bloomResolutionScale: 0.75,
    starCount: 55000,
    asteroidCount: 1200,
    planetSegments: 64,
    atmoSegments: 48,
    textureWidth: 2048,
    textureHeight: 1024,
  };
}
