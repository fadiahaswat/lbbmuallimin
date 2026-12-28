import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { personDetailDistance } from './campusBatches.js';
import { createCampusCinematic, campusGrade } from './campusCinematic.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createOutdoorLighting } from './campusRealism.js';
import {
  ArrowLeft,
  Camera,
  Eye,
  EyeOff,
  Layers,
  Map as MapIcon,
  Menu,
  Moon,
  Navigation,
  Sun,
  Sunset,
  Video,
  X,
  AlertTriangle,
  Building2,
} from 'lucide-react';
import {
  CAMPUS_WORLD,
  CAMPUS_ZONES,
  TIME_PRESETS,
} from '../../data/campus3dData.js';
import { FLOORS_CONFIG } from '../../data/basecampFloorplanData.js';
import {
  CAMPUS_COLLIDERS,
  buildSkyDome,
  buildPlayerAvatar,
  populateCampusScene,
  resolveCampusCollision,
} from './campusSceneBuilder.js';
import CampusMinimapSvg from './CampusMinimapSvg.jsx';
import { findCampusZone, arrivalView } from './campusNavigation.js';
import VirtualJoystick from './VirtualJoystick.jsx';
import {
  GtaRadar,
  GtaClock,
  GtaZoneToast,
  GtaControlsHint,
  GtaIntro,
} from './GtaHud.jsx';
import { GlassButton, GlassTabs } from '@/components/liquid-glass';

const TIME_ORDER = ['siang', 'senja', 'malam'];
const CAMERA_ORDER = ['bahu', 'ikuti', 'udara', 'dekat'];
const TIME_CLOCK = {
  siang: { clock: '13:20', label: 'Siang' },
  senja: { clock: '17:50', label: 'Senja' },
  malam: { clock: '20:45', label: 'Malam' },
};

export default function Kampus3DPrototype({ onBack }) {
  const containerRef = useRef(null);
  const rendererRef = useRef(null);
  const sceneCtrlRef = useRef(null);
  const timeTargetRef = useRef(TIME_PRESETS.senja);
  const showLabelsRef = useRef(false);
  const labelNodesRef = useRef({});
  const introRef = useRef(true);
  const introBlendRef = useRef(1);
  const startRef = useRef(() => {});

  const playerRef = useRef({
    x: CAMPUS_WORLD.spawn.x,
    z: CAMPUS_WORLD.spawn.z,
    yaw: CAMPUS_WORLD.spawn.yaw,
    vy: 0,
    jumpY: 0,
  });
  const camOrbitRef = useRef({
    yaw: CAMPUS_WORLD.spawn.yaw + Math.PI,
    pitch: 0.34,
    dist: 26,
    targetX: CAMPUS_WORLD.spawn.x,
    targetY: 2.4,
    targetZ: CAMPUS_WORLD.spawn.z,
    focusOverride: null,
  });
  const keysRef = useRef({});
  const joystickRef = useRef({ x: 0, y: 0 });

  const [phase, setPhase] = useState('intro'); // 'intro' | 'leaving' | 'play'
  const [timeMode, setTimeMode] = useState('senja');
  const [cameraMode, setCameraMode] = useState('bahu');
  const [basecampFloor, setBasecampFloor] = useState('all');
  const [selectedZoneId, setSelectedZoneId] = useState(null);
  const [showLabels, setShowLabels] = useState(false);
  const [panel, setPanel] = useState(null);
  const showMinimap = panel === 'map';
  const showMenu = panel === 'menu';
  const showFloorDrawer = panel === 'floors';
  const togglePanel = useCallback((name) => {
    setPanel(current => current === name ? null : name);
  }, []);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [flashPhoto, setFlashPhoto] = useState(false);
  const [live, setLive] = useState({
    x: CAMPUS_WORLD.spawn.x,
    z: CAMPUS_WORLD.spawn.z,
    yaw: CAMPUS_WORLD.spawn.yaw,
    camYaw: CAMPUS_WORLD.spawn.yaw + Math.PI,
  });
  const [zoneToast, setZoneToast] = useState(null);
  const [visited, setVisited] = useState(() => new Set());
  const [hintVisible, setHintVisible] = useState(true);

  const selectedZone = useMemo(
    () => CAMPUS_ZONES.find((z) => z.id === selectedZoneId) || null,
    [selectedZoneId]
  );

  const activeFloorData = useMemo(() => {
    if (basecampFloor === 'all') return null;
    return FLOORS_CONFIG.find((f) => f.floor === basecampFloor) || null;
  }, [basecampFloor]);

  useEffect(() => {
    timeTargetRef.current = TIME_PRESETS[timeMode] || TIME_PRESETS.siang;
  }, [timeMode]);

  useEffect(() => {
    if (cameraMode === 'dekat') {
      camOrbitRef.current.pitch = 0.18;
      camOrbitRef.current.dist = 5.6;
      camOrbitRef.current.focusOverride = null;
    } else if (cameraMode === 'udara') {
      camOrbitRef.current.pitch = 0.98;
      camOrbitRef.current.dist = 108;
    } else if (cameraMode === 'bahu') {
      camOrbitRef.current.pitch = 0.42;
      camOrbitRef.current.dist = 15;
      camOrbitRef.current.focusOverride = null;
    } else {
      camOrbitRef.current.pitch = 0.52;
      camOrbitRef.current.dist = 54;
    }
  }, [cameraMode]);

  useEffect(() => {
    showLabelsRef.current = showLabels;
  }, [showLabels]);

  useEffect(() => {
    sceneCtrlRef.current?.setVisibleFloor?.(basecampFloor);
  }, [basecampFloor]);

  useEffect(() => {
    if (!zoneToast) return undefined;
    const t = setTimeout(() => setZoneToast(null), 3800);
    return () => clearTimeout(t);
  }, [zoneToast]);

  useEffect(() => {
    if (phase !== 'play') return undefined;
    const t = setTimeout(() => setHintVisible(false), 14000);
    return () => clearTimeout(t);
  }, [phase]);

  const startGame = useCallback(() => {
    if (!introRef.current) return;
    introRef.current = false;
    const p = playerRef.current;
    camOrbitRef.current.yaw = p.yaw + Math.PI;
    camOrbitRef.current.pitch = 0.34;
    camOrbitRef.current.dist = 26;
    camOrbitRef.current.focusOverride = null;
    setPhase('leaving');
    setTimeout(() => setPhase('play'), 1200);
  }, []);
  startRef.current = startGame;

  const cycleTime = useCallback(() => {
    setTimeMode((cur) => TIME_ORDER[(TIME_ORDER.indexOf(cur) + 1) % TIME_ORDER.length]);
  }, []);

  const cycleCamera = useCallback(() => {
    setCameraMode((cur) => CAMERA_ORDER[(CAMERA_ORDER.indexOf(cur) + 1) % CAMERA_ORDER.length]);
  }, []);

  const focusZone = useCallback((zoneId, teleportAvatar = true) => {
    const zone = CAMPUS_ZONES.find((z) => z.id === zoneId);
    if (!zone) return;
    setSelectedZoneId(zoneId);
    setPanel(zoneId === 'basecamp' ? 'floors' : null);
    if (zoneId !== 'basecamp') setBasecampFloor('all');

    if (teleportAvatar && zone.arrival) {
      const { player, orbit } = arrivalView(zone);
      Object.assign(playerRef.current, player);
      Object.assign(camOrbitRef.current, orbit);
      setCameraMode('bahu');
    } else {
      camOrbitRef.current.focusOverride = {
        x: zone.position.x,
        y: zone.id === 'basecamp' ? 8 : 3,
        z: zone.position.z,
      };
      if (zone.id === 'basecamp') camOrbitRef.current.yaw = 0;
      camOrbitRef.current.dist = zone.id === 'basecamp' ? 72 : 44;
      camOrbitRef.current.pitch = zone.id === 'basecamp' ? 1.05 : 0.46;
    }
  }, []);

  const handleJump = useCallback(() => {
    if (playerRef.current.jumpY <= 0.01) {
      playerRef.current.vy = 12.2;
    }
  }, []);

  const handleSnapshot = useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    setFlashPhoto(true);
    setTimeout(() => setFlashPhoto(false), 220);
    try {
      if (renderer.userData?.renderOnce) renderer.userData.renderOnce();
      const dataUrl = renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `peta-3d-kampus-muallimin-${Date.now()}.png`;
      a.click();
    } catch (err) {
      console.error('Snapshot gagal:', err);
    }
  }, []);

  // Siklus hidup renderer dan kontrol kampus.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const mobileDevice = window.innerWidth < 768;
    setIsMobile(mobileDevice);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(TIME_PRESETS.senja.fogColor, 0.0021);

    const camera = new THREE.PerspectiveCamera(
      55,
      container.clientWidth / container.clientHeight,
      0.5,
      850
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    const maxRatio = () => Math.min(window.devicePixelRatio || 1, container.clientWidth < 768 ? 1 : 1.25);
    renderer.setPixelRatio(maxRatio());
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !mobileDevice;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;

    renderer.userData = { renderOnce: () => renderer.render(scene, camera) };
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // PMREM IBL sekali di awal (nol beban per-frame) agar kaca, bodi kendaraan, piala, & louver masjid berkilau realistis!
    const outdoor = createOutdoorLighting(renderer, campusGrade);
    let indoorFallback = null;
    let environmentPreset = null;
    const setEnvironment = preset => {
      if (environmentPreset === preset.id) return;
      environmentPreset = preset.id;
      try {
        scene.environment = outdoor.get(preset);
      } catch {
        if (!indoorFallback) {
          const pmrem = new THREE.PMREMGenerator(renderer);
          const room = new RoomEnvironment();
          indoorFallback = pmrem.fromScene(room, .04);
          room.dispose(); pmrem.dispose();
        }
        scene.environment = indoorFallback.texture;
      }
    };
    setEnvironment(TIME_PRESETS.senja);
    scene.environmentIntensity = 0.42;

    const sky = buildSkyDome();
    scene.add(sky.mesh);

    const hemiLight = new THREE.HemisphereLight('#b7dcff', '#596b4d', 0.52);
    scene.add(hemiLight);

    const ambientLight = new THREE.AmbientLight('#ffffff', 0.08);
    scene.add(ambientLight);

    // Fill light dingin dari sisi berlawanan matahari (tanpa shadow) agar sisi teduh bangunan & kendaraan tetap berdimensi tajam
    const fillLight = new THREE.DirectionalLight('#93c5fd', 0.26);
    fillLight.position.set(110, 48, -75);
    scene.add(fillLight);

    const sunLight = new THREE.DirectionalLight('#ff964f', 1.24);
    sunLight.position.set(-130, 34, 48);
    sunLight.castShadow = !mobileDevice;
    const shadowSize = 1024;
    sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 360;
    sunLight.shadow.camera.left = -140;
    sunLight.shadow.camera.right = 140;
    sunLight.shadow.camera.top = 120;
    sunLight.shadow.camera.bottom = -120;
    sunLight.shadow.bias = -0.00035;
    sunLight.shadow.normalBias = 0.035;
    scene.add(sunLight);

    const campusCtrl = populateCampusScene(scene);
    const cinematic = createCampusCinematic(scene, campusCtrl);
    sceneCtrlRef.current = campusCtrl;

    const playerAvatar = buildPlayerAvatar();
    playerAvatar.group.position.set(playerRef.current.x, 0, playerRef.current.z);
    scene.add(playerAvatar.group);

    let currentZone = null;

    // Drag to orbit + click to inspect building
    const selectable = [];
    scene.traverse(obj => {
      if (obj.isMesh && obj.userData.zoneId) selectable.push(obj);
    });
    const raycaster = new THREE.Raycaster();
    raycaster.layers.enable(1);
    const pointer = new THREE.Vector2();
    let isDragging = false;
    let pointerDownPos = { x: 0, y: 0 };
    let lastPointer = { x: 0, y: 0 };

    const onPointerDown = (e) => {
      if (introRef.current) return;
      isDragging = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      lastPointer = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e) => {
      if (!isDragging) return;
      const dx = e.clientX - lastPointer.x;
      const dy = e.clientY - lastPointer.y;
      lastPointer = { x: e.clientX, y: e.clientY };
      camOrbitRef.current.yaw -= dx * 0.0065;
      camOrbitRef.current.pitch = Math.max(
        0.1,
        Math.min(1.42, camOrbitRef.current.pitch + dy * 0.0055)
      );
    };

    const onPointerUp = (e) => {
      if (!isDragging) return;
      isDragging = false;
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved < 6) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(selectable, false);
        const hitZone = hits.find((h) => h.object?.userData?.zoneId);
        if (hitZone) {
          focusZone(hitZone.object.userData.zoneId, false);
        } else {
          setSelectedZoneId(null);
        }
      }
    };

    const onWheel = (e) => {
      e.preventDefault();
      camOrbitRef.current.dist = Math.max(
        4.5,
        Math.min(165, camOrbitRef.current.dist + e.deltaY * 0.05)
      );
    };

    const onKeyDown = (e) => {
      keysRef.current[e.code] = true;
      if (introRef.current) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          startRef.current();
        }
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleJump();
      } else if (e.code === 'KeyM') {
        togglePanel('map');
      } else if (e.code === 'Escape') {
        setSelectedZoneId(null);
        setPanel(null);
        camOrbitRef.current.focusOverride = null;
      }
    };
    const onKeyUp = (e) => {
      keysRef.current[e.code] = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      narrow = w < 768;
      setIsMobile(narrow);
      renderer.setPixelRatio(maxRatio() * renderScale);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    const projVec = new THREE.Vector3();
    const tmpColor = new THREE.Color();
    const tmpSunPos = new THREE.Vector3();
    const playPos = new THREE.Vector3();
    const playLook = new THREE.Vector3();
    // Halangi kamera bahu di dinding tanpa menguji semua segitiga setiap frame.
    const walls = CAMPUS_COLLIDERS.filter(b => b.name !== 'EmbungWater').map(b => {
      const height = /Basecamp|Asrama|Masjid/.test(b.name) ? 18 : 5;
      return new THREE.Box3(
        new THREE.Vector3(b.minX, 0, b.minZ),
        new THREE.Vector3(b.maxX, height, b.maxZ)
      );
    });
    const sight = new THREE.Ray();
    const hit = new THREE.Vector3();
    const introPos = new THREE.Vector3();
    const introLook = new THREE.Vector3(-6, 7, 6);

    let animId = 0;
    let lastTime = performance.now();
    let syncAccum = 0;
    let frameCounter = 0;
    let perfSamples = 0;
    let perfDtSum = 0;
    let reduced = false;
    let renderScale = 1;
    let narrow = mobileDevice;

    const animate = (now) => {
      animId = requestAnimationFrame(animate);
      if (document.hidden) {
        keysRef.current = {};
        lastTime = now;
        return;
      }
      frameCounter++;
      if (frameCounter % (reduced ? 12 : 6) === 0) {
        renderer.shadowMap.needsUpdate = true;
      }
      const frameSeconds = (now - lastTime) / 1000;
      const dt = Math.min(frameSeconds, 0.05);
      lastTime = now;
      const elapsed = now * 0.001;
      const intro = introRef.current;
      const keys = keysRef.current;
      const p = playerRef.current;
      const orb = camOrbitRef.current;

      // 1. Input jalan kaki / lari
      let speed = 0;
      let sprinting = false;
      if (!intro) {
        let moveX = joystickRef.current.x;
        let moveZ = joystickRef.current.y;
        if (keys.KeyW || keys.ArrowUp) moveZ -= 1;
        if (keys.KeyS || keys.ArrowDown) moveZ += 1;
        if (keys.KeyA || keys.ArrowLeft) moveX -= 1;
        if (keys.KeyD || keys.ArrowRight) moveX += 1;

        const moveLen = Math.hypot(moveX, moveZ);
        if (moveLen > 0.08) {
          orb.focusOverride = null;
          const nx = moveX / Math.max(1, moveLen);
          const nz = moveZ / Math.max(1, moveLen);
          const camYaw = orb.yaw;
          const worldDx = nx * Math.cos(camYaw) + nz * Math.sin(camYaw);
          const worldDz = -nx * Math.sin(camYaw) + nz * Math.cos(camYaw);
          sprinting = Boolean(keys.ShiftLeft || keys.ShiftRight);
          // Slow down for close inspection and keep sideways motion in the phone viewport.
          const travel = THREE.MathUtils.smoothstep(orb.dist, 5.6, 15);
          speed = sprinting ? THREE.MathUtils.lerp(7, 32, travel) : THREE.MathUtils.lerp(3.6, 20, travel);
          const rawX = Math.max(CAMPUS_WORLD.bounds.minX, Math.min(CAMPUS_WORLD.bounds.maxX, p.x + worldDx * speed * dt));
          const rawZ = Math.max(CAMPUS_WORLD.bounds.minZ, Math.min(CAMPUS_WORLD.bounds.maxZ, p.z + worldDz * speed * dt));
          const resolved = resolveCampusCollision(rawX, rawZ, 0.65);
          p.x = resolved.x;
          p.z = resolved.z;
          p.yaw = Math.atan2(worldDx, worldDz);
        }
      }

      if (p.jumpY > 0 || p.vy !== 0) {
        p.jumpY += p.vy * dt;
        p.vy -= 30 * dt;
        if (p.jumpY <= 0) {
          p.jumpY = 0;
          p.vy = 0;
        }
      }

      playerAvatar.group.position.set(p.x, campusCtrl.groundHeight(p.x, p.z), p.z);
      playerAvatar.group.rotation.y = p.yaw;
      playerAvatar.updateAnim(elapsed, speed, p.jumpY, dt, sprinting);

      // Deteksi zona
      if (!intro) {
        const best = findCampusZone(p);
        const bestId = best ? best.id : null;
        if (bestId !== currentZone) {
          currentZone = bestId;
          if (best) {
            setZoneToast({ key: Date.now(), name: best.shortName, badge: best.badge });
            setVisited((prev) => {
              if (prev.has(best.id)) return prev;
              const next = new Set(prev);
              next.add(best.id);
              return next;
            });
          }
        }
      }

      // Sinkron radar (~8x/detik agar React super ringan)
      syncAccum += dt;
      if (syncAccum > 0.12) {
        syncAccum = 0;
        setLive((s) => {
          if (
            Math.abs(s.x - p.x) < 0.08 &&
            Math.abs(s.z - p.z) < 0.08 &&
            Math.abs(s.yaw - p.yaw) < 0.015 &&
            Math.abs(s.camYaw - orb.yaw) < 0.015
          ) {
            return s;
          }
          return { x: p.x, z: p.z, yaw: p.yaw, camYaw: orb.yaw };
        });
      }

      // 2. Transisi waktu (Siang / Senja / Malam)
      const tPreset = timeTargetRef.current;
      const grade = campusGrade(tPreset.id);
      setEnvironment(tPreset);
      const lerpAmt = Math.min(1, dt * 3.5);
      sky.uniforms.uTime.value = elapsed;
      sky.uniforms.uTopColor.value.lerp(tmpColor.set(grade.skyTop || tPreset.skyTop), lerpAmt);
      sky.uniforms.uHorizonColor.value.lerp(tmpColor.set(grade.skyHorizon || tPreset.skyHorizon), lerpAmt);
      sky.uniforms.uGroundColor.value.lerp(tmpColor.set(grade.skyGround || tPreset.skyGround), lerpAmt);
      sky.uniforms.uSunColor.value.lerp(tmpColor.set(tPreset.sunColor), lerpAmt);
      sky.uniforms.uNightFactor.value += ((tPreset.id === 'malam' ? 1 : 0) - sky.uniforms.uNightFactor.value) * lerpAmt;

      tmpSunPos.set(...tPreset.sunPos);
      sunLight.position.lerp(tmpSunPos, lerpAmt);
      sky.uniforms.uSunDir.value.copy(sunLight.position).normalize();
      sunLight.color.lerp(tmpColor.set(tPreset.sunColor), lerpAmt);
      sunLight.intensity += (tPreset.sunIntensity * grade.sun - sunLight.intensity) * lerpAmt;
      hemiLight.color.lerp(tmpColor.set(tPreset.hemiSky), lerpAmt);
      hemiLight.groundColor.lerp(tmpColor.set(tPreset.hemiGround), lerpAmt);
      hemiLight.intensity += (tPreset.hemiIntensity * grade.hemi - hemiLight.intensity) * lerpAmt;
      ambientLight.intensity += (grade.ambient - ambientLight.intensity) * lerpAmt;
      scene.fog.color.lerp(tmpColor.set(grade.fog), lerpAmt);
      scene.fog.density += (grade.density - scene.fog.density) * lerpAmt;
      scene.environmentIntensity += (grade.env - scene.environmentIntensity) * lerpAmt;
      fillLight.intensity += (grade.fill - fillLight.intensity) * lerpAmt;
      renderer.toneMappingExposure += (grade.exposure - renderer.toneMappingExposure) * lerpAmt;

      campusCtrl.lampMaterials.forEach((mat) => {
        mat.emissiveIntensity += (tPreset.lampGlow - mat.emissiveIntensity) * lerpAmt;
      });
      const targetPointInt = tPreset.id === 'malam' ? 28 : tPreset.id === 'senja' ? 12 : 0;
      campusCtrl.nightPointLights?.forEach((ptLight) => {
        ptLight.intensity += (targetPointInt - ptLight.intensity) * lerpAmt;
      });

      // 3. Kamera (orbit saat intro -> fly-in mulus ke karakter)
      const goalX = orb.focusOverride ? orb.focusOverride.x : p.x;
      const followHeight = THREE.MathUtils.lerp(1.48, 2.6, THREE.MathUtils.smoothstep(orb.dist, 5.6, 14));
      const goalY = orb.focusOverride ? orb.focusOverride.y : followHeight + p.jumpY * 0.4;
      const goalZ = orb.focusOverride ? orb.focusOverride.z : p.z;

      orb.targetX += (goalX - orb.targetX) * Math.min(1, dt * 8);
      orb.targetY += (goalY - orb.targetY) * Math.min(1, dt * 8);
      orb.targetZ += (goalZ - orb.targetZ) * Math.min(1, dt * 8);

      const horiz = orb.dist * Math.cos(orb.pitch);
      playPos.set(
        orb.targetX + Math.sin(orb.yaw) * horiz,
        Math.max(2.2, orb.targetY + orb.dist * Math.sin(orb.pitch)),
        orb.targetZ + Math.cos(orb.yaw) * horiz
      );
      playLook.set(orb.targetX, orb.targetY, orb.targetZ);
      if (!intro && !orb.focusOverride && orb.pitch < 0.85) {
        sight.origin.copy(playLook);
        sight.direction.subVectors(playPos, playLook).normalize();
        let distance = orb.dist;
        for (const wall of walls) {
          if (sight.intersectBox(wall, hit)) {
            distance = Math.min(distance, Math.max(1.2, hit.distanceTo(playLook) - 0.8));
          }
        }
        sight.at(distance, playPos);
      }

      if (introBlendRef.current > 0) {
        const iy = elapsed * 0.09 + 0.6;
        const ip = 0.42 + Math.sin(elapsed * 0.15) * 0.04;
        introPos.set(
          introLook.x + Math.sin(iy) * 145 * Math.cos(ip),
          introLook.y + 145 * Math.sin(ip),
          introLook.z + Math.cos(iy) * 145 * Math.cos(ip)
        );
        if (!intro) {
          introBlendRef.current = Math.max(0, introBlendRef.current - dt / 1.15);
        }
        const bRaw = introBlendRef.current;
        const b = bRaw * bRaw * (3 - 2 * bRaw);
        camera.position.lerpVectors(playPos, introPos, b);
        projVec.lerpVectors(playLook, introLook, b);
        camera.lookAt(projVec);
      } else {
        camera.position.copy(playPos);
        camera.lookAt(playLook);
      }

      // Abaikan kompilasi shader awal. Ukur durasi asli, bukan langkah simulasi.
      if (frameCounter > 5 && frameSeconds < 0.5) {
        perfSamples++;
        perfDtSum += frameSeconds;
        if (perfSamples >= 10 && perfDtSum >= 1.5) {
          const fps = perfSamples / perfDtSum;
          const nextScale = fps < 30 ? Math.max(0.7, renderScale - 0.15)
            : fps > 52 ? Math.min(1, renderScale + 0.15) : renderScale;
          if (nextScale !== renderScale) {
            renderScale = nextScale;
            reduced = renderScale < 1;
            renderer.setPixelRatio(maxRatio() * renderScale);
          }
          perfSamples = 0;
          perfDtSum = 0;
        }
      }

      campusCtrl.update(elapsed, dt, camera.position);
      playerAvatar.setDetail(camera.position.distanceToSquared(playerAvatar.group.position) < personDetailDistance(narrow || reduced) ** 2);
      campusCtrl.batches.update(camera, narrow || reduced, elapsed, renderer.shadowMap.enabled);
      cinematic.update(camera, elapsed, dt, tPreset, narrow || reduced, intro);
      renderer.render(scene, camera);

      // 5. Label 3D opsional
      if (showLabelsRef.current) {
        const cw = container.clientWidth;
        const ch = container.clientHeight;
        CAMPUS_ZONES.forEach((zone) => {
          const el = labelNodesRef.current[zone.id];
          if (!el) return;
          const labelH = zone.id === 'basecamp' ? 16 : zone.id === 'masjid' ? 21 : zone.id === 'asrama' ? 15 : 6.5;
          projVec.set(zone.position.x, labelH, zone.position.z);
          projVec.project(camera);
          if (projVec.z > 1) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
          } else {
            const sx = (projVec.x * 0.5 + 0.5) * cw;
            const sy = (-projVec.y * 0.5 + 0.5) * ch;
            el.style.opacity = '1';
            el.style.pointerEvents = 'auto';
            el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
          }
        });
      }
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      cinematic.dispose();
      campusCtrl.batches.dispose();
      campusCtrl.surfaceDetail.dispose();
      sunLight.shadow.dispose();
      ro.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      outdoor.dispose();
      indoorFallback?.dispose();
      renderer.dispose();
      if (dom.parentNode) dom.parentNode.removeChild(dom);
    };
  }, [focusZone, handleJump, togglePanel]);

  const TimeIcon = timeMode === 'siang' ? Sun : timeMode === 'senja' ? Sunset : Moon;
  const inGame = phase !== 'intro';
  const clockInfo = TIME_CLOCK[timeMode] || TIME_CLOCK.senja;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 overflow-hidden select-none font-sans">
      {/* VIEWPORT 3D PENUH */}
      <div ref={containerRef} className="w-full h-full touch-none cursor-grab active:cursor-grabbing" />

      {/* Vignette CSS tipis (zero GPU cost!) */}
      <div
        className="pointer-events-none fixed inset-0 z-5"
        style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 60%, rgba(0,0,0,0.32) 100%)' }}
      />

      {/* Label 3D opsional */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-10">
        {showLabels && CAMPUS_ZONES.map((zone) => (
          <button
            key={zone.id}
            ref={(node) => {
              labelNodesRef.current[zone.id] = node;
            }}
            type="button"
            onClick={() => focusZone(zone.id, false)}
            style={{ willChange: 'transform', opacity: 0 }}
            className="absolute top-0 left-0 px-2.5 py-1 rounded-full text-[10px] font-bold bg-black/65 text-white border border-white/20 backdrop-blur-xs shadow-sm cursor-pointer whitespace-nowrap flex items-center gap-1.5 hover:bg-black/85"
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: zone.accentColor }} />
            <span>{zone.shortName}</span>
          </button>
        ))}
      </div>

      {flashPhoto && <div className="pointer-events-none fixed inset-0 z-50 bg-white/80" />}

      {/* LAYAR JUDUL */}
      {phase !== 'play' && <GtaIntro leaving={phase === 'leaving'} onStart={startGame} />}

      {/* ===== HUD RINGAN & BERSIH ===== */}
      {inGame && (
        <div>
          {/* Kanan atas: Jam & progres zona (+ Radar bundar tersusun rapi di bawahnya khusus mobile agar tidak bertumpuk!) */}
          <div className={`fixed z-20 flex flex-col items-end gap-2.5 ${isMobile ? 'top-3 right-3' : 'top-4 right-4'}`}>
            <GtaClock
              clock={clockInfo.clock}
              label={clockInfo.label}
              visited={visited.size}
              total={CAMPUS_ZONES.length}
            />
            {isMobile && !panel && (
              <GtaRadar
                x={live.x}
                z={live.z}
                yaw={live.yaw}
                camYaw={live.camYaw}
                zones={CAMPUS_ZONES}
                size={92}
              />
            )}
          </div>

          {/* Radar bundar (desktop: pojok kiri bawah) */}
          {!isMobile && (
            <div className="fixed bottom-6 left-6 z-20">
              <GtaRadar
                x={live.x}
                z={live.z}
                yaw={live.yaw}
                camYaw={live.camYaw}
                zones={CAMPUS_ZONES}
                size={150}
              />
            </div>
          )}

          {/* Toast nama lokasi */}
          {!selectedZone && !panel && (
            <div className={`fixed z-20 ${isMobile ? 'top-16 left-3 max-w-[56vw]' : 'bottom-10 left-[196px]'}`}>
              <GtaZoneToast toast={zoneToast} />
            </div>
          )}

          {/* Petunjuk kontrol ringkas */}
          {!isMobile && hintVisible && (
            <div className="fixed bottom-6 right-6 z-20">
              <GtaControlsHint />
            </div>
          )}
        </div>
      )}

      {/* 5 TOMBOL IKON KIRI ATAS */}
      {inGame && (
        <div className="fixed top-3 left-3 z-30 flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => togglePanel('menu')}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center backdrop-blur-md border shadow-lg transition active:scale-95 cursor-pointer ${
              showMenu
                ? 'bg-white text-slate-950 border-white'
                : 'bg-black/55 hover:bg-black/75 text-white border-white/15'
            }`}
            title="Menu & Teleport"
          >
            {showMenu ? <X className="w-4 h-4 sm:w-5 sm:h-5" /> : <Menu className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>

          <button
            type="button"
            onClick={() => togglePanel('map')}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center backdrop-blur-md border shadow-lg transition active:scale-95 cursor-pointer ${
              showMinimap
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-black/55 hover:bg-black/75 text-white border-white/15'
            }`}
            title="Peta Besar (M)"
          >
            <MapIcon className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={cycleTime}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center bg-black/55 hover:bg-black/75 text-amber-300 border border-white/15 backdrop-blur-md shadow-lg transition active:scale-95 cursor-pointer"
            title={`Waktu: ${timeMode} (klik untuk ganti)`}
          >
            <TimeIcon className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={cycleCamera}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center bg-black/55 hover:bg-black/75 text-white border border-white/15 backdrop-blur-md shadow-lg transition active:scale-95 cursor-pointer"
            title={`Kamera: ${cameraMode} (klik untuk ganti)`}
          >
            <Video className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => togglePanel('floors')}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center backdrop-blur-md border shadow-lg transition active:scale-95 cursor-pointer ${
              basecampFloor !== 'all' || showFloorDrawer
                ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                : 'bg-black/55 hover:bg-black/75 text-white border-white/15'
            }`}
            title="Cutaway Basecamp 4 Lantai"
          >
            <Layers className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MENU TELEPORT */}
      {inGame && showMenu && (
        <div className="fixed top-16 left-3 z-30 w-64 max-h-[54vh] flex flex-col rounded-2xl bg-black/80 backdrop-blur-xl border border-white/15 shadow-2xl overflow-hidden text-white">
          <div className="p-2.5 border-b border-white/10 flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-amber-300">
              Mu&apos;allimin 3D
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowLabels((v) => !v)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                title="Label 3D"
              >
                {showLabels ? <Eye className="w-3.5 h-3.5 text-amber-300" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleSnapshot}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                title="Ambil Foto"
              >
                <Camera className="w-3.5 h-3.5 text-amber-300" />
              </button>
            </div>
          </div>

          <div className="p-2 overflow-y-auto space-y-1">
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Teleport Cepat
            </div>
            {CAMPUS_ZONES.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => focusZone(z.id, true)}
                className="w-full px-2.5 py-1.5 rounded-xl hover:bg-white/12 text-left text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: z.accentColor }} />
                <span className="truncate">{z.shortName}</span>
                {visited.has(z.id) && <span className="ml-auto text-emerald-300" aria-label="Sudah dikunjungi">✓</span>}
              </button>
            ))}
          </div>

          {onBack && (
            <div className="p-2 border-t border-white/10">
              <GlassButton
                size="sm"
                material="tinted"
                icon={<ArrowLeft className="w-3.5 h-3.5" />}
                iconPosition="start"
                onClick={onBack}
                className="w-full rounded-xl bg-red-600/85 hover:bg-red-600 text-white text-xs font-black"
              >
                Keluar ke Website
              </GlassButton>
            </div>
          )}
        </div>
      )}

      {/* PETA BESAR */}
      {inGame && showMinimap && (
        <div className={isMobile ? "fixed top-24 left-1/2 -translate-x-1/2 z-20" : "fixed top-28 right-3 z-20"}>
          <CampusMinimapSvg
            playerPos={{ x: live.x, z: live.z, yaw: live.yaw }}
            activeZoneId={selectedZoneId}
            onSelectZone={(id) => focusZone(id, true)}
            compact={isMobile}
          />
        </div>
      )}

      {/* CUTAWAY BASECAMP */}
      {inGame && showFloorDrawer && (
        <div className="fixed top-16 left-3 z-20 w-[284px] max-h-[55vh] flex flex-col rounded-2xl bg-black/82 backdrop-blur-xl border border-emerald-500/40 shadow-2xl overflow-hidden text-white">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
            <div className="flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[11px] font-black uppercase tracking-wider">Basecamp 4 Lt</span>
            </div>
            <button
              type="button"
              aria-label="Tutup pilihan lantai"
              onClick={() => setPanel(null)}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="dark p-2 border-b border-white/10 overflow-x-auto no-scrollbar">
            <GlassTabs
              aria-label="Pilih lantai basecamp"
              size="sm"
              value={String(basecampFloor)}
              onValueChange={(val) => {
                const fl = val === 'all' ? 'all' : Number(val);
                setBasecampFloor(fl);
                focusZone('basecamp', false);
              }}
              className="w-full rounded-xl"
              highlightClassName="bg-emerald-600"
              options={['all', 1, 2, 3, 4].map((fl) => ({
                value: String(fl),
                label: fl === 'all' ? 'Atap' : `Lt ${fl}`,
              }))}
            />
          </div>

          {activeFloorData && (
            <div className="p-2.5 overflow-y-auto space-y-2 text-xs">
              {activeFloorData.zones.map((z) => (
                <div key={z.id} className="rounded-xl bg-white/5 p-2">
                  <div className="text-[10px] font-black uppercase text-amber-300 mb-1">
                    {z.wingLabel}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {z.rooms.map((r) => (
                      <span
                        key={r.id}
                        title={`${r.name} — ${r.lbbRole}`}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          r.isBasecampCandidate
                            ? 'bg-emerald-600/85 text-white'
                            : r.isInternational
                            ? 'bg-purple-700/75 text-purple-100'
                            : 'bg-slate-700/80 text-slate-200'
                        }`}
                      >
                        {r.code}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* JOYSTICK MOBILE */}
      {inGame && isMobile && (
        <div className="fixed bottom-5 left-4 z-20">
          <VirtualJoystick
            onMove={(vec) => {
              joystickRef.current = vec;
            }}
            onJump={handleJump}
          />
        </div>
      )}

      {/* KARTU INFO ZONA (klik bangunan) */}
      {inGame && selectedZone && (!isMobile || !panel) && (
        <div className="fixed bottom-32 md:bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,420px)]">
          <div className="rounded-2xl bg-black/82 backdrop-blur-xl border border-white/15 shadow-2xl px-4 py-3 text-white">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: selectedZone.accentColor }}
                />
                <h3 className="text-sm font-black truncate">{selectedZone.name}</h3>
                {selectedZone.category === 'steril' && (
                  <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                )}
              </div>
              <button
                type="button"
                aria-label="Tutup informasi lokasi"
                onClick={() => { setSelectedZoneId(null); camOrbitRef.current.focusOverride = null; }}
                className="p-1 rounded-lg hover:bg-white/15 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-slate-300 mt-1 line-clamp-2 leading-relaxed">
              {selectedZone.description}
            </p>
            <div className="flex items-center justify-end gap-2 mt-2.5">
              {selectedZone.hasFloors && (
                <GlassButton
                  size="sm"
                  material="tinted"
                  onClick={() => {
                    focusZone('basecamp', false);
                    if (basecampFloor === 'all') setBasecampFloor(1);
                  }}
                  className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black"
                >
                  Lantai 1–4
                </GlassButton>
              )}
              <GlassButton
                size="sm"
                material="tinted"
                icon={<Navigation className="w-3 h-3" />}
                iconPosition="start"
                onClick={() => focusZone(selectedZone.id, true)}
                className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black"
              >
                Teleport
              </GlassButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
