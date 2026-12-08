"use client";

import { memo } from "react";
import { EffectComposer, Bloom } from "@react-three/postprocessing";

interface PostProcessingProps {
  enabled?: boolean;
  multisampling?: number;
  levels?: number;
  resolutionScale?: number;
}

function PostProcessing({
  enabled = true,
  multisampling = 4,
  levels = 5,
  resolutionScale = 0.75,
}: PostProcessingProps) {
  if (!enabled) return null;

  return (
    <EffectComposer multisampling={multisampling} enableNormalPass={false}>
      <Bloom
        intensity={0.42}
        luminanceThreshold={0.72}
        luminanceSmoothing={0.85}
        mipmapBlur
        levels={levels}
        resolutionScale={resolutionScale}
        radius={0.45}
      />
    </EffectComposer>
  );
}

export default memo(PostProcessing);
