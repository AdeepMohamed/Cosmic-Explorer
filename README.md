<div align="center">

# 🪐 COSMIC EXPLORER
### *An Interactive 3D Solar System Developer Universe*

<p>
  <a href="https://portfolio-five-nu-17r9maetjb.vercel.app" target="_blank">
    <img src="https://img.shields.io/badge/LAUNCH_UNIVERSE-Vercel-0F766E?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo" />
  </a>
  <img src="https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/Three.js_%2B_R3F-000000?style=for-the-badge&logo=threedotjs&logoColor=white" alt="Three.js" />
  <img src="https://img.shields.io/badge/Custom_GLSL_Shaders-7C3AED?style=for-the-badge" alt="GLSL" />
  <img src="https://img.shields.io/badge/GSAP-88CE02?style=for-the-badge&logo=greensock&logoColor=black" alt="GSAP" />
</p>

**Orbit through planets representing real engineering domains — from AI Agents & IoT to Full-Stack systems — complete with procedural GLSL shaders, rocket flight physics, and ambient Web Audio.**

</div>

---

## 🌌 Visual & Scene Architecture

```mermaid
flowchart LR
    U[Visitor / CameraRig] --> SS[SolarSystem Scene]
    SS --> SUN[AdvancedSun + PostProcessing]
    SS --> PL[AdvancedPlanet Orbitals]
    SS --> ENV[GalaxyStarfield · NebulaBackground · AsteroidBelt · ShootingStars]
    SS --> RKT[FloatingRocket Navigation]
    PL -->|Planet Selection| UI[HUD Overlay Panels]
    UI --> P1[AboutPanel & ExperiencePanel]
    UI --> P2[ProjectsPanel & SkillsPanel]
    UI --> P3[AchievementsPanel & ContactPanel]
    UI --> RES[ResumeModal PDF]
    AUD[AudioController · Howler] --> SS
```

---

## ✨ Key Features

| Subsystem | Implementation Highlights |
| :--- | :--- |
| **Custom GLSL Shaders** | Procedural galaxy and planetary surface shaders (`src/shaders/galaxy.ts`, `planet.ts`) rendered via React Three Fiber |
| **Orbital Scene Graph** | `SolarSystem`, `AdvancedSun`, `AdvancedPlanet`, `AsteroidBelt`, `FloatingRocket`, `ShootingStars`, `NebulaBackground`, and `PostProcessing` |
| **Cinematic Camera Rig** | Smooth GSAP + Framer Motion orbital transitions between system overview and focused planetary HUD panels |
| **Interactive Portfolio HUD** | Dedicated panels for `About`, `Experience` (CSIR-CECRI, Pantech eLearning, Vedant IT), `Projects`, `Skills`, `Achievements`, `Contact`, and built-in `ResumeModal` |
| **Spatial Audio** | Interactive ambient soundscape managed by `AudioController` (`howler`) |

---

## 🛠️ Tech Stack

- **Framework**: Next.js 16.2.9 · React 19.2.4 · TypeScript
- **3D & Shaders**: Three.js · `@react-three/fiber` · `@react-three/drei` · `@react-three/postprocessing` · Custom GLSL · Leva
- **Animation & Audio**: GSAP · Framer Motion · Howler · Tailwind CSS v4

---

## 🚀 Local Setup

```bash
git clone https://github.com/AdeepMohamed/Cosmic-Explorer.git
cd Cosmic-Explorer
npm install
npm run dev
```

Open `http://localhost:3000` to explore the 3D Solar System locally.

---

<div align="center">
  <sub>Crafted by <a href="https://github.com/AdeepMohamed">Adeep Mohamed P</a> • <a href="https://portfolio-five-nu-17r9maetjb.vercel.app">Live Experience</a></sub>
</div>
