import * as THREE from 'three';

export const personDetailDistance = compact => compact ? 18 : 28;

function uploadVisible(attribute, count) {
  attribute.clearUpdateRanges();
  if (count < attribute.count) attribute.addUpdateRange(0, count * attribute.itemSize);
  attribute.needsUpdate = true;
}

// Keep the animation pivots in the scene, but draw matching parts together.
export function batchCampus(scene, parts, contactGeometry) {
  const groups = new Map();
  const primitives = new Map();
  const pivots = new Map();
  const cube = new THREE.BoxGeometry();
  const matrix = new THREE.Matrix4();
  const headPose = new THREE.Matrix4();
  const glance = new THREE.Euler();
  const sphere = new THREE.Sphere();
  const frustum = new THREE.Frustum();
  const body = new Set([...Object.values(parts), contactGeometry]);
  const farShapes = new Map([
    [parts.torso, new THREE.CylinderGeometry(0.24, 0.2, 0.68, 6).scale(1,1,0.68).translate(0,0.36,0)],
    [parts.head, new THREE.IcosahedronGeometry(0.19, 0)],
    [parts.legCapsule, new THREE.CylinderGeometry(0.096, 0.08, 0.76, 5)],
    [parts.armCapsule, new THREE.CylinderGeometry(0.085, 0.067, 0.56, 5)],
    [parts.capCrown, new THREE.CylinderGeometry(0.19, 0.19, 0.12, 6)],
    [parts.hijabHood, new THREE.IcosahedronGeometry(0.205, 0)],
  ]);

  function collect(mesh, geometry, scale, level) {
    const mat = mesh.material;
    const plain = mat.isMeshStandardMaterial && !mat.isMeshPhysicalMaterial &&
      !mat.map && !mat.normalMap && !mat.emissiveMap && !mat.roughnessMap &&
      !mat.bumpMap && !mat.alphaMap && !mat.vertexColors && !mat.transparent &&
      !mat.emissive.getHex() && !mat.polygonOffset && !mat.wireframe;
    const materialKey = level === 'far' ? 'uniform' : plain
      ? [mat.roughness, mat.metalness, mat.side, mat.flatShading].join('/')
      : mat.uuid;
    const key = [geometry.id, materialKey, mesh.castShadow, mesh.receiveShadow, level].join(':');
    if (!groups.has(key)) groups.set(key, { geometry, mat, plain, level, entries: [] });
    const group = groups.get(key);
    if ((level === 'near' || level === 'far') && !mesh.children.length) {
      if (!pivots.has(mesh.parent)) pivots.set(mesh.parent, {near: [], far: []});
      pivots.get(mesh.parent)[level].push({mesh, group});
    } else {
      group.entries.push({mesh, scale, parent: mesh.parent});
    }
    group.capacity = (group.capacity || 0) + 1;
  }

  scene.traverse(mesh => {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || Array.isArray(mesh.material)) return;
    const geo = mesh.geometry;
    if (body.has(geo)) {
      // Only pivots animate. Compose local body parts on demand instead of
      // revisiting thousands of tiny meshes in every render and shadow pass.
      collect(mesh, geo, null, 'near');
      if (farShapes.has(geo)) collect(mesh, farShapes.get(geo), null, 'far');
      return;
    }
    if (mesh.material.isShaderMaterial) return;
    if (geo.userData.campusLod) {
      collect(mesh, geo, null, 'foliageNear');
      collect(mesh, geo.userData.campusLod, null, 'foliageFar');
      return;
    }
    const p = geo.parameters;
    if (geo.isBufferGeometry && geo.type === 'BoxGeometry' && geo.attributes.position.count === 24 &&
        p.width > 0 && p.height > 0 && p.depth > 0) {
      // Preserve boxes whose vertices were transformed after construction.
      const size = new THREE.Vector3(p.width, p.height, p.depth);
      const a = geo.attributes.position.array;
      const b = cube.attributes.position.array;
      if (a.every((value,i) => value === Math.fround(b[i] * size.getComponent(i % 3)))) {
        collect(mesh, cube, size, 'world');
        return;
      }
    }
    // Primitive constructors often allocate identical geometry in loops.
    // Ignore modified buffers and keep separate materials for textured props.
    if (['CylinderGeometry','SphereGeometry','ConeGeometry','PlaneGeometry','CircleGeometry'].includes(geo.type)
        && geo.attributes.position.version === 0) {
      const key = geo.type + JSON.stringify(p);
      if (!primitives.has(key)) primitives.set(key, geo);
      collect(mesh, primitives.get(key), null, 'world');
    } else {
      collect(mesh, geo, null, 'world');
    }
  });

  // Cull the whole character together so hands and hats never switch LOD separately.
  const actors = new Map();
  for (const [pivot, parts] of pivots) {
    let root = pivot;
    while (root && !root.userData.role) root = root.parent;
    root ??= pivot;
    if (!actors.has(root)) actors.set(root, []);
    actors.get(root).push({ pivot, ...parts });
    for (const {mesh} of parts.near) {
      mesh.updateMatrix();
      mesh.removeFromParent();
    }
  }
  const batches = [];
  const smallProps = [];
  for (const group of groups.values()) {
    const {geometry, mat, plain, level, entries} = group;
    if (level === 'world' && entries.length < 4) {
      for (const {mesh} of entries) {
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
        if (mesh.geometry.boundingSphere.radius < 1.5) smallProps.push(mesh);
      }
      continue;
    }
    const material = level === 'far' ? new THREE.MeshLambertMaterial() : plain ? mat.clone() : mat;
    if (plain) material.color.setHex(0xffffff);
    const batch = new THREE.InstancedMesh(geometry, material, group.capacity);
    batch.castShadow = entries[0]?.mesh.castShadow ?? false;
    batch.receiveShadow = entries[0]?.mesh.receiveShadow ?? false;
    batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    for (const {mesh} of entries) mesh.layers.set(1);
    scene.add(batch);
    group.batch = batch;
    batches.push(group);
  }
  // Renderer would otherwise traverse the whole hierarchy again after packing.
  scene.matrixWorldAutoUpdate = false;
  return {
    update(camera, compact, time = 0, shadowsEnabled = true) {
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const detailSq = personDetailDistance(compact) ** 2;
      const foliageSq = (compact ? 24 : 48) ** 2;
      const minRadiusSq = compact ? 0.000016 : 0.000004;
      for (const mesh of smallProps) {
        sphere.copy(mesh.geometry.boundingSphere).applyMatrix4(mesh.matrixWorld);
        mesh.layers.set(sphere.radius ** 2 < sphere.center.distanceToSquared(camera.position) * minRadiusSq ? 1 : 0);
      }
      for (const {batch} of batches) batch.count = 0;
      for (const [root, joints] of actors) {
        sphere.center.setFromMatrixPosition(root.matrixWorld);
        if (root.userData.role) sphere.center.y += 1;
        sphere.radius = 2;
        if (!frustum.intersectsSphere(sphere)) continue;
        let node = root;
        while (node && node.visible) node = node.parent;
        if (node) continue;
        const close = sphere.center.distanceToSquared(camera.position) <= detailSq;
        for (const {pivot, near, far} of joints) {
          const pieces = close ? near : far;
          if (!pieces.length || !pivot.visible) continue;
          let pose = pivot.matrixWorld;
          const phase = pivot.userData.lookPhase;
          if (close && phase !== undefined) {
            glance.set(0.065 * Math.sin(time * 2.1 + phase), 0.28 * Math.sin(time * 0.86 + phase), 0);
            pose = headPose.makeRotationFromEuler(glance).premultiply(pivot.matrixWorld);
          }
          for (const {mesh, group} of pieces) {
            if (!mesh.visible) continue;
            const batch = group.batch;
            const index = batch.count++;
            batch.setMatrixAt(index, matrix.multiplyMatrices(pose, mesh.matrix));
            if (group.plain) batch.setColorAt(index, mesh.material.color);
          }
        }
      }
      for (const {batch, entries, geometry, plain, level} of batches) {
        let n = batch.count;
        const cull = !shadowsEnabled || !batch.castShadow;
        for (const {mesh, scale, parent} of entries) {
          if (!mesh.visible) continue;
          const world = mesh.matrixWorld;
          const transform = scale ? matrix.copy(world).scale(scale) : world;
          sphere.copy(geometry.boundingSphere).applyMatrix4(transform);
          if (cull && !frustum.intersectsSphere(sphere)) continue;
          const d2 = sphere.center.distanceToSquared(camera.position);
          if (level === 'world' && sphere.radius ** 2 < d2 * minRadiusSq) continue;
          if (level === 'foliageNear' && d2 > foliageSq || level === 'foliageFar' && d2 <= foliageSq) continue;
          if (level === 'near' && d2 > detailSq || level === 'far' && d2 <= detailSq) continue;
          let node = parent;
          while (node && node.visible) node = node.parent;
          if (node) continue;
          batch.setMatrixAt(n, transform);
          if (plain) batch.setColorAt(n, mesh.material.color);
          n++;
        }
        batch.count = n;
        batch.visible = n > 0;
        if (n) {
          uploadVisible(batch.instanceMatrix, n);
          if (plain) uploadVisible(batch.instanceColor, n);
        }
      }
    },
    dispose() {
      for (const {batch, plain} of batches) {
        batch.dispose();
        if (plain) batch.material.dispose();
      }
      cube.dispose();
      for (const geo of farShapes.values()) geo.dispose();
    },
  };
}
