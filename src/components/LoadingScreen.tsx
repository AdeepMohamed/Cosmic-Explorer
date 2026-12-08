"use client";

import { memo, useEffect, useRef, useState } from "react";

const PHASES = [
  "INITIALIZING QUANTUM ENGINE...",
  "BAKING 4K PLANETARY SURFACES...",
  "CALIBRATING ORBITAL MECHANICS...",
  "IGNITING SOLAR PHOTOSPHERE...",
  "ENGAGING HYPERDRIVE...",
];

const TELEMETRY_ITEMS = [
  { label: "WEBGL2 // 4K", threshold: 15 },
  { label: "PBR // 2048px", threshold: 45 },
  { label: "GALAXY // 55K", threshold: 75 },
];

// Ultra-lightweight 2D warp-tunnel starfield (<0.3ms/frame, stops cleanly on unmount)
const WarpCanvas = memo(function WarpCanvas({ speedMultiplier }: { speedMultiplier: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const speedRef = useRef(speedMultiplier);

  useEffect(() => {
    speedRef.current = speedMultiplier;
  }, [speedMultiplier]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isMobile = window.innerWidth < 768;
    const STAR_COUNT = isMobile ? 90 : 180;
    const dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    // Deterministic star initialization
    let seed = 987654321;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const palette = ["#e0f7ff", "#67e8f9", "#c084fc", "#f472b6", "#ffffff"];
    const stars = Array.from({ length: STAR_COUNT }, () => ({
      x: (rand() - 0.5) * width * 1.6,
      y: (rand() - 0.5) * height * 1.6,
      z: rand() * 1200 + 80,
      pz: 0,
      color: palette[Math.floor(rand() * palette.length)],
    }));
    stars.forEach((s) => { s.pz = s.z; });

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 16.67, 2.5);
      lastTime = now;

      ctx.fillStyle = "rgba(0, 0, 8, 0.34)";
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const spd = 7.5 * speedRef.current * dt;

      for (let i = 0; i < STAR_COUNT; i++) {
        const s = stars[i];
        s.pz = s.z;
        s.z -= spd;

        if (s.z <= 10) {
          s.x = (rand() - 0.5) * width * 1.6;
          s.y = (rand() - 0.5) * height * 1.6;
          s.z = 1200;
          s.pz = 1200;
        }

        const sx = cx + (s.x / s.z) * 420;
        const sy = cy + (s.y / s.z) * 420;
        const px = cx + (s.x / s.pz) * 420;
        const py = cy + (s.y / s.pz) * 420;

        if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) continue;

        const alpha = Math.min(1, (1 - s.z / 1200) * 1.25);
        const lw = Math.max(0.6, (1 - s.z / 1200) * 2.2);

        ctx.strokeStyle = s.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
      }}
    />
  );
});

export default function LoadingScreen() {
  const [progress, setProgress] = useState(0);

  // Smooth ~2.1s progression accelerating into warp jump
  useEffect(() => {
    const id = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          clearInterval(id);
          return 100;
        }
        return Math.min(p + 5, 100);
      });
    }, 95);
    return () => clearInterval(id);
  }, []);

  const phase = PHASES[Math.min(Math.floor((progress / 100) * (PHASES.length - 1)), PHASES.length - 1)];
  const warpSpeed = progress > 75 ? 1 + ((progress - 75) / 25) * 3.8 : 1;

  return (
    <div className="loading-screen" style={{ zIndex: 9999, overflow: "hidden" }}>
      {/* Hyperspace 3D star-streak canvas */}
      <WarpCanvas speedMultiplier={warpSpeed} />

      {/* Ambient deep-space nebula glow */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "radial-gradient(circle at 50% 46%, rgba(6,182,212,0.14) 0%, rgba(124,58,237,0.11) 28%, rgba(236,72,153,0.05) 48%, rgba(0,0,8,0.65) 75%)",
        }}
      />

      {/* Subtle sci-fi CRT scanline & vignette */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(6,182,212,0.018) 3px, rgba(6,182,212,0.018) 4px)",
        }}
      />

      {/* HUD Corner Brackets + Telemetry */}
      <div
        className="loading-corner-hud"
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 20,
          pointerEvents: "none",
          zIndex: 2,
        }}
      >
        <div style={{ position: "absolute", top: 0, left: 0, width: 32, height: 32, borderTop: "2px solid rgba(6,182,212,0.55)", borderLeft: "2px solid rgba(6,182,212,0.55)" }} />
        <div style={{ position: "absolute", top: 0, right: 0, width: 32, height: 32, borderTop: "2px solid rgba(6,182,212,0.55)", borderRight: "2px solid rgba(6,182,212,0.55)" }} />
        <div style={{ position: "absolute", bottom: 0, left: 0, width: 32, height: 32, borderBottom: "2px solid rgba(168,85,247,0.55)", borderLeft: "2px solid rgba(168,85,247,0.55)" }} />
        <div style={{ position: "absolute", bottom: 0, right: 0, width: 32, height: 32, borderBottom: "2px solid rgba(168,85,247,0.55)", borderRight: "2px solid rgba(168,85,247,0.55)" }} />

        <div
          className="loading-corner-text-left"
          style={{
            position: "absolute", top: 10, left: 42,
            fontFamily: "Orbitron, monospace", fontSize: 9, letterSpacing: "0.22em",
            color: "rgba(6,182,212,0.55)",
          }}
        >
          SYS // BOOT_SEQ_v4.0
        </div>
        <div
          className="loading-corner-text-right"
          style={{
            position: "absolute", top: 10, right: 42,
            fontFamily: "Orbitron, monospace", fontSize: 9, letterSpacing: "0.22em",
            color: "rgba(168,85,247,0.65)",
          }}
        >
          SECTOR // ADEEP-7
        </div>
      </div>

      {/* Central Reactor Emblem + Title + Telemetry */}
      <div style={{ position: "relative", textAlign: "center", zIndex: 3, padding: "0 20px", width: "100%", maxWidth: 460 }}>
        {/* Multi-axis 3D Gyroscope Reactor */}
        <div style={{
          width: 210,
          height: 210,
          position: "relative",
          margin: "0 auto 30px",
          perspective: "700px",
        }}>
          {/* Outer SVG precision degree ticks & glowing arcs */}
          <svg
            viewBox="0 0 210 210"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              animation: "spin-slow 14s linear infinite",
              willChange: "transform",
            }}
          >
            <circle
              cx="105" cy="105" r="98"
              fill="none"
              stroke="rgba(6,182,212,0.22)"
              strokeWidth="1"
              strokeDasharray="4 6"
            />
            <circle
              cx="105" cy="105" r="90"
              fill="none"
              stroke="#06b6d4"
              strokeWidth="2"
              strokeDasharray="70 110 28 110"
              strokeLinecap="round"
              opacity="0.75"
            />
          </svg>

          {/* Counter-rotating inner purple scanner arc */}
          <svg
            viewBox="0 0 210 210"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              animation: "spin-slow 9s linear infinite reverse",
              willChange: "transform",
            }}
          >
            <circle
              cx="105" cy="105" r="76"
              fill="none"
              stroke="#a855f7"
              strokeWidth="1.5"
              strokeDasharray="42 75 18 75"
              strokeLinecap="round"
              opacity="0.7"
            />
          </svg>

          {/* Tilted 3D elliptical orbital rings */}
          <div style={{
            position: "absolute",
            inset: 16,
            borderRadius: "50%",
            border: "1px solid rgba(6,182,212,0.45)",
            boxShadow: "0 0 18px rgba(6,182,212,0.2)",
            transform: "rotateX(70deg) rotateY(22deg)",
            animation: "spin-slow 6s linear infinite",
            willChange: "transform",
          }} />
          <div style={{
            position: "absolute",
            inset: 16,
            borderRadius: "50%",
            border: "1px solid rgba(236,72,153,0.4)",
            boxShadow: "0 0 16px rgba(236,72,153,0.18)",
            transform: "rotateX(70deg) rotateY(-28deg)",
            animation: "spin-slow 7.5s linear infinite reverse",
            willChange: "transform",
          }} />

          {/* Glowing Plasma Core */}
          <div style={{
            position: "absolute",
            inset: 46,
            borderRadius: "50%",
            background: "radial-gradient(circle at 38% 35%, rgba(103,232,249,0.92) 0%, rgba(124,58,237,0.75) 52%, rgba(236,72,153,0.3) 82%, transparent 100%)",
            boxShadow: "0 0 50px rgba(6,182,212,0.55), 0 0 100px rgba(124,58,237,0.35), inset 0 0 24px rgba(255,255,255,0.25)",
            animation: "pulse-glow 2s ease-in-out infinite",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: "1px solid rgba(103,232,249,0.5)",
          }}>
            <span style={{
              fontFamily: "Orbitron, monospace",
              fontSize: 30,
              fontWeight: 900,
              color: "#ffffff",
              letterSpacing: "0.08em",
              textShadow: "0 0 16px #06b6d4, 0 0 32px #a855f7",
              lineHeight: 1,
            }}>
              CE
            </span>
          </div>

          {/* Orbiting energy nodes */}
          {[0, 90, 180, 270].map((deg) => (
            <div
              key={deg}
              style={{
                position: "absolute",
                inset: 0,
                transform: `rotate(${deg}deg)`,
                animation: "spin-slow 12s linear infinite",
                willChange: "transform",
              }}
            >
              <div style={{
                position: "absolute",
                top: 3,
                left: "50%",
                width: 7,
                height: 7,
                borderRadius: "50%",
                transform: "translateX(-50%)",
                background: deg % 180 === 0 ? "#67e8f9" : "#f472b6",
                boxShadow: `0 0 12px ${deg % 180 === 0 ? "#06b6d4" : "#ec4899"}`,
              }} />
            </div>
          ))}
        </div>

        {/* Title */}
        <h1 style={{
          fontFamily: "Orbitron, monospace",
          fontSize: "clamp(22px, 4.2vw, 36px)",
          fontWeight: 900,
          letterSpacing: "0.28em",
          textTransform: "uppercase",
          background: "linear-gradient(120deg, #67e8f9 0%, #a855f7 52%, #ec4899 100%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          backgroundClip: "text",
          filter: "drop-shadow(0 0 18px rgba(6,182,212,0.35))",
          marginBottom: 8,
        }}>
          COSMIC EXPLORER
        </h1>

        <p style={{
          fontFamily: "Rajdhani, sans-serif",
          fontSize: 13,
          fontWeight: 600,
          letterSpacing: "0.52em",
          color: "rgba(103,232,249,0.75)",
          textTransform: "uppercase",
          marginBottom: 28,
        }}>
          Adeep&apos;s Universe
        </p>

        {/* System Subsystem Check Badges */}
        <div style={{
          display: "flex",
          justifyContent: "center",
          gap: 10,
          flexWrap: "wrap",
          marginBottom: 22,
        }}>
          {TELEMETRY_ITEMS.map((item) => {
            const active = progress >= item.threshold;
            return (
              <div
                key={item.label}
                style={{
                  padding: "4px 10px",
                  borderRadius: 6,
                  background: active ? "rgba(6,182,212,0.12)" : "rgba(255,255,255,0.03)",
                  border: `1px solid ${active ? "rgba(6,182,212,0.45)" : "rgba(255,255,255,0.08)"}`,
                  fontFamily: "Orbitron, monospace",
                  fontSize: 8.5,
                  letterSpacing: "0.14em",
                  color: active ? "#67e8f9" : "rgba(255,255,255,0.28)",
                  transition: "color 0.25s ease, border-color 0.25s ease, background 0.25s ease",
                }}
              >
                {active ? "● " : "○ "}
                {item.label}
              </div>
            );
          })}
        </div>

        {/* Laser Progress Bar */}
        <div style={{ width: "min(340px, 86vw)", margin: "0 auto" }}>
          <div style={{
            position: "relative",
            background: "rgba(6,182,212,0.12)",
            borderRadius: 6,
            height: 5,
            overflow: "hidden",
            border: "1px solid rgba(6,182,212,0.28)",
            boxShadow: "inset 0 0 8px rgba(0,0,0,0.6)",
          }}>
            <div style={{
              position: "relative",
              height: "100%",
              width: "100%",
              transformOrigin: "left",
              transform: `scaleX(${Math.min(progress, 100) / 100})`,
              background: "linear-gradient(90deg, #06b6d4 0%, #a855f7 65%, #f472b6 100%)",
              boxShadow: "0 0 14px rgba(6,182,212,0.8)",
              transition: "transform 0.14s linear",
              willChange: "transform",
            }} />
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
            <p style={{
              fontFamily: "Orbitron, monospace",
              fontSize: 9.5,
              color: "rgba(103,232,249,0.7)",
              letterSpacing: "0.16em",
            }}>
              {phase}
            </p>
            <p style={{
              fontFamily: "Orbitron, monospace",
              fontSize: 11,
              fontWeight: 700,
              color: "#67e8f9",
              textShadow: "0 0 10px rgba(6,182,212,0.6)",
            }}>
              {Math.min(Math.floor(progress), 100)}%
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
