"use client";

import { memo, useRef, useEffect } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import gsap from "gsap";
import type { PlanetData } from "@/data/planets";

interface CameraRigProps {
  activePlanet: PlanetData | null;
  planetPositions: React.MutableRefObject<Map<string, THREE.Vector3>>;
  onArrived: () => void;
  onDeparted: () => void;
  setIsFlying: (v: boolean) => void;
}

const HOME_POS_DESKTOP  = new THREE.Vector3(0, 28, 85);
const HOME_POS_PORTRAIT = new THREE.Vector3(0, 40, 122);
const HOME_TARGET       = new THREE.Vector3(0, 0, 0);

function CameraRig({
  activePlanet,
  planetPositions,
  onArrived,
  onDeparted,
  setIsFlying,
}: CameraRigProps) {
  const { camera, size } = useThree();
  const lookTarget  = useRef(new THREE.Vector3(0, 0, 0));
  const isAnimating = useRef(false);
  const prevPlanet  = useRef<string | null>(null);
  const isPortrait  = size.width < size.height;

  const callbacksRef = useRef({ onArrived, onDeparted, setIsFlying });
  useEffect(() => {
    callbacksRef.current = { onArrived, onDeparted, setIsFlying };
  }, [onArrived, onDeparted, setIsFlying]);

  useEffect(() => {
    if (activePlanet && activePlanet.id !== prevPlanet.current) {
      prevPlanet.current = activePlanet.id;
      const planetPos = planetPositions.current.get(activePlanet.id);
      if (!planetPos) return;

      const dist  = activePlanet.size * (isPortrait ? 4.8 : 3.8);
      const angle = Math.atan2(planetPos.z, planetPos.x);
      const targetCamPos = new THREE.Vector3(
        planetPos.x + Math.cos(angle + 0.4) * dist,
        planetPos.y + dist * 0.35,
        planetPos.z + Math.sin(angle + 0.4) * dist,
      );

      isAnimating.current = true;
      callbacksRef.current.setIsFlying(true);

      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(lookTarget.current);

      gsap.to(camera.position, {
        x: targetCamPos.x,
        y: targetCamPos.y,
        z: targetCamPos.z,
        duration: 1.6,
        ease: "power3.inOut",
        onComplete: () => {
          isAnimating.current = false;
          callbacksRef.current.setIsFlying(false);
          callbacksRef.current.onArrived();
        },
      });

      gsap.to(lookTarget.current, {
        x: planetPos.x,
        y: planetPos.y,
        z: planetPos.z,
        duration: 1.6,
        ease: "power3.inOut",
      });

    } else if (!activePlanet && prevPlanet.current !== null) {
      prevPlanet.current = null;
      isAnimating.current = true;
      callbacksRef.current.setIsFlying(true);

      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(lookTarget.current);

      const homePos = isPortrait ? HOME_POS_PORTRAIT : HOME_POS_DESKTOP;
      gsap.to(camera.position, {
        x: homePos.x,
        y: homePos.y,
        z: homePos.z,
        duration: 1.4,
        ease: "power2.inOut",
        onComplete: () => {
          isAnimating.current = false;
          callbacksRef.current.setIsFlying(false);
          callbacksRef.current.onDeparted();
        },
      });
      gsap.to(lookTarget.current, {
        x: HOME_TARGET.x,
        y: HOME_TARGET.y,
        z: HOME_TARGET.z,
        duration: 1.4,
        ease: "power2.inOut",
      });
    }
  }, [activePlanet, camera, planetPositions, isPortrait]);

  useFrame(() => {
    if (isAnimating.current) {
      camera.lookAt(lookTarget.current);
    }
  });

  return null;
}

export default memo(CameraRig);
