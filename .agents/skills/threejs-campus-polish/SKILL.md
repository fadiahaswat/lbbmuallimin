---
name: threejs-campus-polish
description: Best-practice Three.js 3D campus polishing, balanced PBR lighting, non-blocky anatomical procedural NPCs, contact shadows, instanced wind foliage, and zero-collision crowd simulation (synthesized from CloudAI-X/threejs-skills, gamedev-skills/awesome-gamedev-agent-skills, and cortiz2894/stylized-components).
---

# Three.js 3D Campus & NPC Polish Skill

## 1. Balanced Renderer & Lighting (`CloudAI-X/threejs-skills/threejs-lighting`)
- Use `ACESFilmicToneMapping`, `antialias: true`, and cap `pixelRatio` at `1.5` (desktop) / `1.25` (mobile).
- Generate `RoomEnvironment` PMREM once at startup (0 per-frame cost) with `environmentIntensity` `0.14–0.34`.
- Pair key `DirectionalLight` (`PCFSoftShadowMap`, `2048px` desktop / `1024px` mobile, updated every 4 frames via `autoUpdate = false`) with a non-shadow cool sky fill light so shaded facades retain depth.

## 2. Smooth Anatomical Procedural Characters (Zero-Boxy)
- Use shared singleton geometries (`LatheGeometry` oval torso, `CapsuleGeometry` limbs & shoes, `SphereGeometry` oval head, nose, ears, visor) and a cached `MeshStandardMaterial` map so 350+ NPCs cost minimal VRAM and draw time.
- Add a shared radial-gradient **Contact Shadow Disc** (`y = 0.015`, `depthWrite: false`) under every character to ground crowds without shadow-map overhead.
- Vary casual NPCs across 5 outfit styles (jacket, polo, koko+peci, tunic+hijab, vest) and 18 color palettes.

## 3. Zero-Collision Crowds & Constant-Speed Paths
- Manage dynamic zones with exclusive spot reservation (`occupied = new Set()`) where `spots.length >= npcCount + 3`, plus lightweight pairwise personal-space separation (`minDist = 1.15m`).
- Use `perimeterOnly` around water bodies (Embung) and `corridorOnly` on narrow balconies.
- Compute marching/driving segment durations from real Euclidean distance divided by constant speed (`2.6 m/s` PBB marching, `6.5–7.2 m/s` vehicles), with shortest-angle yaw slerp at corners.

## 4. Single-Draw-Call Instanced Environment Polish (`cortiz2894/stylized-components`)
- Scatter stylized grass tufts via a single `THREE.InstancedMesh` with vertex-shader wind sway (`onBeforeCompile`) and per-instance HSL color variation.
- Add lightweight ambient sky life (gliding campus birds) for depth and scale.
