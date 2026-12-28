import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

// Keep the real campus materials/layout. These shared textures add micro-relief
// without external assets or per-object texture allocations.
function microTexture(repeatX, repeatY, seed) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const data = ctx.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const x = i % 128, y = i >> 7;
    const ripple = Math.sin(x * .23 + Math.sin(y * .15) * 2.1) * 22;
    const v = Math.max(0, Math.min(255, 128 + ripple + (seed / 4294967296 - .5) * 74));
    data.data.set([v,v,v,255], i * 4);
  }
  ctx.putImageData(data, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 2;
  return tex;
}

// A restrained, readable grade for navigation; avoid making the real campus
// look wet or changing the actual location merely for cinematic effect.
export function campusGrade(id) {
  return id === 'malam'
    ? { fog: '#17283b', density: .0034, exposure: .83, fill: .09, env: .12, glow: 1.0, volume: .38, sun: .53, hemi: .66, ambient: .035 }
    : id === 'senja'
      ? { fog: '#a8a094', density: .00265, exposure: .94, fill: .21, env: .24, glow: .65, volume: .20, sun: 1.05, hemi: .92, ambient: .045, skyTop: '#576c91', skyHorizon:'#efbb8e', skyGround:'#63514c' }
      : { fog: '#c8dbe4', density: .00185, exposure: .93, fill: .29, env: .32, glow: 0, volume: 0, sun: 1.1, hemi: 1, ambient: .05 };
}

const glowVertex = `
varying vec2 vUV;
void main(){
  vUV = uv;
  vec4 center = modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.);
  center.xy += position.xy * length(instanceMatrix[0].xyz);
  gl_Position = projectionMatrix * center;
}`;
const glowFragment = `
uniform float intensity;
varying vec2 vUV;
void main(){
  float r = length(vUV * 2. - 1.);
  float a = exp(-r*r*6.) * (1. - smoothstep(.55,1.,r)) * intensity;
  gl_FragColor = vec4(vec3(1.,.62,.22), a * .50);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const beamVertex = `
varying float vHeight;
varying vec3 vNormal;
varying vec3 vView;
void main(){
  vHeight = position.y / 5.6 + .5;
  vec4 view = modelViewMatrix * instanceMatrix * vec4(position,1.);
  vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  vView = normalize(-view.xyz);
  gl_Position = projectionMatrix * view;
}`;
const beamFragment = `
uniform float intensity;
varying float vHeight;
varying vec3 vNormal;
varying vec3 vView;
void main(){
  float softEdge = pow(abs(dot(normalize(vNormal),normalize(vView))), 1.7);
  float fade = smoothstep(0.,.24,vHeight)*(1.-smoothstep(.82,1.,vHeight));
  gl_FragColor = vec4(vec3(1.,.70,.38), softEdge*fade*intensity*.18);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function makeInstancedEffect(geometry, vertexShader, fragmentShader, positions, configure) {
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: { intensity: { value: 0 } },
    transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, positions.length);
  const dummy = new THREE.Object3D();
  positions.forEach((point, index) => {
    configure(dummy, point);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.computeBoundingSphere();
  mesh.visible = false;
  return mesh;
}

export function createCampusCinematic(scene, campus) {
  const { waterMesh, roadMat, lampPositions } = campus;
  const asphaltBump = microTexture(28, 7, 27);
  const rippleBump = microTexture(.17, .17, 108);
  const roadOriginal = { bumpMap: roadMat.bumpMap, bumpScale: roadMat.bumpScale, roughness: roadMat.roughness, metalness: roadMat.metalness };
  const waterOriginal = { bumpMap: waterMesh.material.bumpMap, bumpScale: waterMesh.material.bumpScale, roughness: waterMesh.material.roughness };
  Object.assign(roadMat, { bumpMap: asphaltBump, bumpScale: .035, roughness: .73, metalness: .025 });
  Object.assign(waterMesh.material, { bumpMap: rippleBump, bumpScale: .065, roughness: .26 });
  roadMat.needsUpdate = waterMesh.material.needsUpdate = true;

  // Cheap selective bloom and soft volumetric approximations, each in ONE
  // instanced draw call; no full-screen postprocessing or extra light loops.
  const glows = makeInstancedEffect(new THREE.PlaneGeometry(1,1), glowVertex, glowFragment, lampPositions,
    (d,p) => { d.position.set(...p); d.scale.setScalar(2.7); });
  const beams = makeInstancedEffect(new THREE.ConeGeometry(2.25,5.6,12,1,true), beamVertex, beamFragment, lampPositions,
    (d,p) => { d.position.set(p[0],p[1]-2.8,p[2]); d.scale.setScalar(1); });
  scene.add(glows, beams);

  let reflector = null, lastReflection = -Infinity, at = 0;
  let enabled = false;
  function ensureReflection() {
    if (reflector) return reflector;
    // True projected planar reflection on the EXISTING rounded water surface.
    // A small texture is refreshed only near the pond, no mobile render pass.
    const shader = {
      ...Reflector.ReflectorShader,
      uniforms: {
        ...Reflector.ReflectorShader.uniforms,
        time: {value:0},
      },
      fragmentShader: Reflector.ReflectorShader.fragmentShader
        .replace('void main() {', 'uniform float time;\nvoid main() {')
        .replace('vec4 base = texture2DProj( tDiffuse, vUv );',
          'vec2 uv = vUv.xy / vUv.w; uv += vec2(sin(uv.y*75.+time*.6), cos(uv.x*62.+time*.7))*.002; vec4 base = texture2D(tDiffuse, uv);')
        .replace('blendOverlay( base.rgb, color )', 'mix(color, base.rgb, .42)'),
    };
    reflector = new Reflector(waterMesh.geometry.clone(), {
      color: 0x637747, textureWidth: 320, textureHeight: 192,
      clipBias: .002, multisample: 0, shader,
    });
    reflector.name = 'Embung planar reflection';
    reflector.position.copy(waterMesh.position);
    reflector.position.y += .012;
    reflector.quaternion.copy(waterMesh.quaternion);
    reflector.scale.copy(waterMesh.scale);
    waterMesh.parent.add(reflector);
    const originalRender = reflector.onBeforeRender;
    reflector.onBeforeRender = function(r,s,c,...rest) {
      if (!enabled || at-lastReflection < .14) return;
      lastReflection = at;
      const shadowUpdate = r.shadowMap.needsUpdate;
      r.shadowMap.needsUpdate = false;
      try { originalRender.call(this,r,s,c,...rest); }
      finally { r.shadowMap.needsUpdate = shadowUpdate; }
    };
    return reflector;
  }

  const waterCenter = new THREE.Vector3();
  waterMesh.getWorldPosition(waterCenter);
  let glow = 0, volume = 0;
  return {
    update(camera, elapsed, dt, preset, compact, intro) {
      at = elapsed;
      const grade = campusGrade(preset.id);
      const a = Math.min(1, dt * 3);
      glow += (grade.glow-glow)*a;
      volume += ((compact ? 0 : grade.volume)-volume)*a;
      glows.material.uniforms.intensity.value = glow;
      beams.material.uniforms.intensity.value = volume;
      glows.visible = glow > .015;
      beams.visible = volume > .015;
      const shouldReflect = !compact && !intro && camera.position.distanceToSquared(waterCenter) < 62*62;
      enabled = shouldReflect;
      if (shouldReflect) {
        const surface = ensureReflection();
        if (!surface.visible) lastReflection = -Infinity;
        surface.visible = true;
        surface.material.uniforms.time.value = elapsed;
        surface.updateMatrixWorld(true);
      } else if (reflector) {
        reflector.visible = false;
      }
    },
    dispose() {
      for (const mesh of [glows,beams]) {
        scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose();
      }
      if (reflector) {
        reflector.removeFromParent(); reflector.geometry.dispose(); reflector.dispose();
      }
      Object.assign(roadMat, roadOriginal);
      Object.assign(waterMesh.material, waterOriginal);
      asphaltBump.dispose(); rippleBump.dispose();
    },
  };
}
