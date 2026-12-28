import * as THREE from 'three';

// Deterministic offline assets: no downloads or new runtime dependencies.
export function seededRandom(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// The sky dome is procedural, so use an HDR lighting probe of that same sky,
// rather than the previous indoor RoomEnvironment. This is synthetic HDR IBL,
// not a photograph. Each preset is generated only once, on demand.
export function createOutdoorLighting(renderer, grade) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const cache = new Map();
  function get(preset) {
    if (cache.has(preset.id)) return cache.get(preset.id).texture;
    const w = 256, h = 128, pixels = new Float32Array(w*h*4);
    const g = grade(preset.id);
    const top = new THREE.Color(g.skyTop || preset.skyTop);
    const horizon = new THREE.Color(g.skyHorizon || preset.skyHorizon);
    const ground = new THREE.Color(g.skyGround || preset.skyGround);
    const sun = new THREE.Color(preset.sunColor);
    const dir = new THREE.Vector3(...preset.sunPos).normalize();
    const c = new THREE.Color();
    for (let y=0; y<h; y++) {
      const lat = ((y+.5)/h-.5)*Math.PI;
      const yy = Math.sin(lat), r = Math.cos(lat);
      for (let x=0; x<w; x++) {
        const theta = ((x+.5)/w-.5)*Math.PI*2;
        const dx = r*Math.cos(theta), dz = r*Math.sin(theta);
        const dot = Math.max(0,dx*dir.x+yy*dir.y+dz*dir.z);
        if (yy >= 0) c.copy(horizon).lerp(top, Math.pow(yy,.65));
        else c.copy(horizon).lerp(ground, Math.min(1,-yy*3.2)).multiplyScalar(.58);
        const glow = yy > 0 ? Math.pow(dot,24)*.65+Math.pow(dot,350)*4.0 : 0;
        const strength = preset.id === 'malam' ? .48 : 1;
        c.multiplyScalar(strength);
        const i = (y*w+x)*4;
        pixels[i] = c.r + sun.r*glow*strength;
        pixels[i+1] = c.g + sun.g*glow*strength;
        pixels[i+2] = c.b + sun.b*glow*strength;
        pixels[i+3] = 1;
      }
    }
    const tex = new THREE.DataTexture(pixels,w,h,THREE.RGBAFormat,THREE.FloatType);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.LinearSRGBColorSpace;
    tex.needsUpdate = true;
    const target = pmrem.fromEquirectangular(tex);
    tex.dispose();
    cache.set(preset.id,target);
    return target.texture;
  }
  return { get, dispose() { for (const target of cache.values()) target.dispose(); pmrem.dispose(); } };
}

// R stores a combined contact-height field used by AO and bump; G stores
// roughness. One packed texture avoids allocating three maps per material.
export function applySurfaceDetail(scene) {
  const cache = new Map(), unique = new Set();
  scene.traverse(obj => {
    const mat = obj.material;
    if (!obj.isMesh || Array.isArray(mat) || !mat?.isMeshStandardMaterial || !mat.map || unique.has(mat)) return;
    unique.add(mat);
    const type = mat.map.userData.campusSurface;
    if (!type || mat.bumpMap) return;
    const base = mat.map;
    if (!cache.has(base)) {
      const image = base.image;
      if (!image?.getContext) return;
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d');
      const color = image.getContext('2d').getImageData(0,0,image.width,image.height);
      const out = ctx.createImageData(canvas.width,canvas.height);
      const rand = seededRandom(1803);
      const w = canvas.width, h = canvas.height;
      for (let i=0; i<w*h; i++) {
        const j=i*4, x=i%w, y=Math.floor(i/w);
        const red=color.data[j], green=color.data[j+1], blue=color.data[j+2];
        const lum = (red*.21+green*.72+blue*.07)/255;
        const noise = (rand()-.5)*.12;
        let ao=1, rough=.9, relief=.65;
        if(type === 'roof') {
          const row = Math.floor(y/16), xx = ((x+(row%2)*10)%20)/20;
          const yy = (y%16)/16;
          const seam = Math.min(xx,1-xx) < .065 || yy < .09;
          ao=seam?.60:.89+.10*Math.sin(xx*Math.PI);
          relief=seam?.28:.46+.34*Math.sin(xx*Math.PI)+yy*.12;
          rough=.78+noise;
        } else if(type === 'paving') {
          const off = Math.floor(y/16)%2===0?0:16;
          const xx=((x+off)%32), yy=y%16;
          const seam=xx<2||xx>30||yy<2||yy>14;
          ao=seam?.62:.96; relief=seam?.29:.65+noise;
          rough=.9+noise*.5;
        } else if(type === 'facade') {
          const glass = blue > red*1.2 && green < 135 && blue < 165;
          ao=lum<.23?.68:.98; rough=glass?.25:.82+noise;
          relief=lum<.23?.35:.67+noise*.4;
        } else {
          ao=.68+lum*.31; rough=.84+noise; relief=.3+lum*.6;
        }
        out.data[j]=(ao*.72+relief*.28)*255;
        out.data[j+1]=rough*255;
        out.data[j+2]=relief*255;
        out.data[j+3]=255;
      }
      ctx.putImageData(out,0,0);
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS=base.wrapS; tex.wrapT=base.wrapT;
      tex.repeat.copy(base.repeat); tex.offset.copy(base.offset);
      tex.rotation=base.rotation; tex.center.copy(base.center);
      tex.anisotropy=Math.min(base.anisotropy,4);
      cache.set(base,tex);
    }
    const detail=cache.get(base);
    mat.aoMap=detail; mat.aoMapIntensity=type==='facade'?.5:.62;
    mat.roughnessMap=detail; mat.roughness=1;
    mat.bumpMap=detail; mat.bumpScale=type==='roof'?.12:type==='paving'?.045:type==='facade'?.038:.065;
    mat.needsUpdate=true;
  });
  return { count:cache.size, dispose() { for(const texture of cache.values()) texture.dispose(); } };
}

// Irregular canopy with a solid inner shell and sparse, folded leaves at its
// silhouette. The geometry is shared by every tree; no per-leaf draw calls.
export function makeCanopyGeometry(detail=2, leafCount=76) {
  const random = seededRandom(2937);
  const core = new THREE.IcosahedronGeometry(0.78,detail);
  const p = core.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const s=1+.13*Math.sin(x*9+y*6)*Math.cos(z*8-x*3)+.08*Math.sin(y*17-z*9);
    p.setXYZ(i,x*s,y*s,z*s);
  }
  core.computeVertexNormals();
  const pos=Array.from(p.array), colors=[];
  for(let i=0;i<p.count;i++) {
    const s=.77+.19*(p.getY(i)+.8)/1.6;
    colors.push(s,s,s);
  }
  const v=new THREE.Vector3(), tangent=new THREE.Vector3(), bitangent=new THREE.Vector3();
  const helper=new THREE.Vector3(0,1,0);
  const push=(a,b,c,tint)=>{ for(const q of [a,b,c]) {pos.push(q.x,q.y,q.z);colors.push(tint,tint*.99,tint*.91);} };
  for(let i=0;i<leafCount;i++) {
    const y=1-2*(i+.5)/leafCount, phi=i*2.399963;
    v.set(Math.sqrt(1-y*y)*Math.cos(phi),y,Math.sqrt(1-y*y)*Math.sin(phi));
    tangent.crossVectors(helper,v).normalize();
    bitangent.crossVectors(v,tangent).normalize();
    const center=v.clone().multiplyScalar(.81+random()*.12);
    const length=.09+random()*.15, width=.045+random()*.07;
    const a=center.clone().addScaledVector(tangent,-length);
    const b=center.clone().addScaledVector(bitangent,width);
    const c=center.clone().addScaledVector(tangent,length).addScaledVector(v,.04);
    const d=center.clone().addScaledVector(bitangent,-width);
    const mid=center.clone().addScaledVector(v,.075);
    const tint=.78+random()*.22;
    push(a,b,mid,tint);push(b,c,mid,tint);
    push(c,d,mid,tint*.92);push(d,a,mid,tint*.92);
  }
  core.dispose();
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  // Smooth the inner foliage mass, retaining folded leaf normals.
  const normals=geometry.attributes.normal;
  for(let i=0;i<p.count;i++) {
    v.set(p.getX(i),p.getY(i),p.getZ(i)).normalize();
    normals.setXYZ(i,v.x,v.y,v.z);
  }
  geometry.computeBoundingSphere();
  return geometry;
}

export function makeLeafMaterial(color,roughness=.86) {
  const material=new THREE.MeshStandardMaterial({color,roughness,vertexColors:true,side:THREE.DoubleSide});
  // Approximate thin-leaf backlighting, not costly volumetric SSS. Apply
  // to the actual sun-facing leaf surfaces, not a full-screen glow.
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      float leafBack = pow(max(0.0, dot(-normal, directionalLights[0].direction)), 1.6);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[0].color * leafBack * vec3(.21,.31,.09);
      #endif
    `);
  };
  material.customProgramCacheKey=()=> 'campus-leaf-backlight-v1';
  return material;
}

export function makePalmFrondGeometry() {
  const pos=[], rgb=[];
  const push=(a,b,c,s)=>{for(const v of [a,b,c]) {pos.push(...v);rgb.push(s,s,s*.91);}};
  const point=t=>[2.6*t, .56*Math.sin(t*Math.PI)-.67*t*t, 0];
  for(let i=0;i<17;i++) {
    const t=(i+.4)/18, root=point(t), tip=point(Math.min(1,t+.18));
    const width=.39*Math.sin(Math.PI*t)**.65;
    for(const sign of [-1,1]) {
      const edge=[root[0]+.22, root[1]-.08, sign*width];
      const end=[tip[0]+.13,tip[1]-.17,sign*width*.72];
      const next=point(Math.min(1,t+.065));
      push(root,edge,next,.81+ .17*t);
      push(edge,end,next,.9);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.computeVertexNormals();
  return geo;
}

// Thin bent blades, cluster remains one instanced draw call in the existing wind pass.
export function makeGrassTuftGeometry() {
  const rand=seededRandom(87), pos=[];
  for(let i=0;i<7;i++) {
    const a=rand()*Math.PI*2, sx=Math.cos(a), sz=Math.sin(a);
    const h=.18+rand()*.19,w=.018+rand()*.021,bend=.07+rand()*.14;
    const x=(rand()-.5)*.18,z=(rand()-.5)*.18;
    const baseL=[x-sz*w,0,z+sx*w],baseR=[x+sz*w,0,z-sx*w];
    const midL=[x+sx*bend*.35-sz*w*.65,h*.56,z+sz*bend*.35+sx*w*.65];
    const midR=[x+sx*bend*.35+sz*w*.65,h*.56,z+sz*bend*.35-sx*w*.65];
    const tip=[x+sx*bend,h,z+sz*bend];
    pos.push(...baseL,...baseR,...midL,...baseR,...midR,...midL,...midL,...midR,...tip);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.computeVertexNormals();
  return g;
}

// A neutral, seamless mineral aggregate for existing plain concrete. The
// existing material tint stays authoritative, rather than inventing paving.
export function createConcreteGrain() {
  const w=128,rand=seededRandom(129),canvas=document.createElement('canvas');
  canvas.width=canvas.height=w;
  const ctx=canvas.getContext('2d'),data=ctx.createImageData(w,w);
  for(let y=0;y<w;y++) for(let x=0;x<w;x++) {
    const blend=Math.sin(Math.PI*2*x/w)*Math.cos(Math.PI*4*y/w);
    const v=220+blend*10+(rand()-.5)*27;
    const i=(y*w+x)*4;
    data.data.set([v,v,v,255],i);
  }
  ctx.putImageData(data,0,0);
  const tex=new THREE.CanvasTexture(canvas);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.repeat.set(12,12);tex.colorSpace=THREE.SRGBColorSpace;
  tex.userData.campusSurface='concrete';
  return tex;
}
