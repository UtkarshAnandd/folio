import * as THREE from 'three';
import { createBookTextures, VARIANTS, type BookTextures } from './books';
import {
  CASE_D, CASE_H, DESK, DOOR_W, FLOOR_H, FRONT, GALLERY, HALF, ROWS, SIDE_CASES, SIDE_DEPTH, BAY_W, PIL,
  type BookInstance, type HallLayout,
} from './layout';
import { glowTexture, plaqueTexture, woodTexture } from './textures';

/** Materials and textures that do not depend on the library. Built once per engine. */
export interface Assets {
  oak: THREE.MeshStandardMaterial;
  darkOak: THREE.MeshStandardMaterial;
  caseBack: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  glow: THREE.Texture;
  floorWood: THREE.Texture;
  books: BookTextures;
  bookMaterials: THREE.Material[];
  bookGeometry: THREE.BoxGeometry;
}

function spineMaterial(tex: BookTextures) {
  const m = new THREE.MeshStandardMaterial({ map: tex.spine, normalMap: tex.spineNormal, roughness: 0.55, metalness: 0.04 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aVariant;')
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>\nvMapUv = vec2((uv.x + aVariant) / ${VARIANTS.toFixed(1)}, uv.y);\n#ifdef USE_NORMALMAP\nvNormalMapUv = vMapUv;\n#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv);\nfloat gilt = tx.g;\ndiffuseColor.rgb = vec3(tx.r);')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.70, 0.53, 0.25), gilt * 0.92);')
      .replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.85, gilt);\nroughnessFactor = mix(roughnessFactor, 0.3, gilt);',
      );
  };
  m.customProgramCacheKey = () => 'folio-spine-v2';
  return m;
}

function pagesMaterial(tex: BookTextures) {
  const m = new THREE.MeshStandardMaterial({ map: tex.pages, color: '#9C8F74', roughness: 0.95 });
  // Page edges keep their own colour instead of the book's.
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '');
  };
  m.customProgramCacheKey = () => 'folio-pages-v2';
  return m;
}

export function createAssets(): Assets {
  const books = createBookTextures();
  const leather = new THREE.MeshStandardMaterial({ map: books.grain, roughness: 0.62, metalness: 0.02 });
  const pages = pagesMaterial(books);
  return {
    oak: new THREE.MeshStandardMaterial({ map: woodTexture('#6A4226', 3, [2, 1]), roughness: 0.6 }),
    darkOak: new THREE.MeshStandardMaterial({ map: woodTexture('#3A2313', 5, [2, 1]), roughness: 0.75 }),
    caseBack: new THREE.MeshStandardMaterial({ color: '#1C110A', roughness: 0.95 }),
    brass: new THREE.MeshStandardMaterial({ color: '#C49A48', metalness: 0.8, roughness: 0.35 }),
    glow: glowTexture(),
    floorWood: woodTexture('#2A180D', 9, [6, 6]),
    books,
    // Box faces: +x cover, -x cover, +y top (pages), -y bottom, +z spine, -z fore-edge (pages).
    bookMaterials: [leather, leather, pages, leather, spineMaterial(books), pages],
    bookGeometry: new THREE.BoxGeometry(1, 1, 1),
  };
}

/** An instanced mesh of books sharing one geometry and the leather/spine/pages materials. */
function bookMesh(assets: Assets, list: BookInstance[]) {
  const geometry = assets.bookGeometry.clone();
  geometry.setAttribute('aVariant', new THREE.InstancedBufferAttribute(new Float32Array(list.map((b) => b.variant)), 1));
  const mesh = new THREE.InstancedMesh(geometry, assets.bookMaterials, Math.max(1, list.length));
  mesh.count = list.length;
  const color = new THREE.Color();
  list.forEach((b, i) => {
    mesh.setMatrixAt(i, b.matrix);
    mesh.setColorAt(i, color.set(b.color));
  });
  mesh.computeBoundingSphere();
  return mesh;
}

export interface BuiltHall {
  root: THREE.Group;
  /** The user's books: pickable. Instance i is `real[i]`. */
  realMesh: THREE.InstancedMesh;
  real: BookInstance[];
  dispose(): void;
}

/** Draws the hall for a layout. Everything library-specific lives under `root`. */
export function buildHall(assets: Assets, layout: HallLayout): BuiltHall {
  const root = new THREE.Group();
  const owned: Array<{ dispose(): void }> = [];
  const { oak, darkOak, caseBack, brass, glow } = assets;
  const boxGeo = new Map<string, THREE.BoxGeometry>();

  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = root) => {
    const key = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`;
    let geo = boxGeo.get(key);
    if (!geo) {
      geo = new THREE.BoxGeometry(w, h, d);
      boxGeo.set(key, geo);
      owned.push(geo);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const spriteMaterial = new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  owned.push(spriteMaterial);
  const lamp = (x: number, y: number, z: number, scale = 1.3) => {
    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(scale);
    root.add(sprite);
    box(0.06, 0.18, 0.12, brass, x, y - 0.05, z - 0.08);
  };

  /** Carcass of one bookcase in its own frame: x along the wall, y up, z out of the wall. */
  const carcass = (frame: THREE.Matrix4, width: number, floorY: number) => {
    const g = new THREE.Group();
    g.applyMatrix4(frame);
    root.add(g);
    box(width, CASE_H, 0.04, caseBack, 0, floorY + CASE_H / 2, 0.02, g);
    box(0.08, CASE_H, CASE_D, oak, -width / 2 + 0.04, floorY + CASE_H / 2, CASE_D / 2, g);
    box(0.08, CASE_H, CASE_D, oak, width / 2 - 0.04, floorY + CASE_H / 2, CASE_D / 2, g);
    box(width + 0.1, 0.14, CASE_D + 0.06, darkOak, 0, floorY + CASE_H + 0.07, CASE_D / 2 + 0.02, g);
    const gap = (CASE_H - 0.14) / ROWS;
    for (let i = 0; i < ROWS; i++) box(width - 0.12, 0.04, CASE_D, oak, 0, floorY + 0.12 + i * gap - 0.02, CASE_D / 2, g);
  };

  const sideFrame = (side: number, z: number) =>
    new THREE.Matrix4().compose(new THREE.Vector3(side * HALF, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (-side * Math.PI) / 2), new THREE.Vector3(1, 1, 1));

  for (let f = 0; f < layout.floorCount; f++) {
    const y0 = f * FLOOR_H;
    for (const item of FRONT.items) {
      if (item.type === 'bay') {
        carcass(new THREE.Matrix4().makeTranslation(item.x, 0, 0), item.w, y0);
      } else if (item.type === 'pil') {
        box(item.w, FLOOR_H - 0.3, 0.6, darkOak, item.x, y0 + (FLOOR_H - 0.3) / 2, 0.3);
        box(item.w + 0.08, 0.12, 0.66, oak, item.x, y0 + FLOOR_H - 0.36, 0.33);
        lamp(item.x, y0 + 2.6, 0.75);
      } else {
        // Arched doorway with warm light beyond.
        const shape = new THREE.Shape();
        shape.moveTo(-item.w / 2, 0);
        shape.lineTo(item.w / 2, 0);
        shape.lineTo(item.w / 2, FLOOR_H - 0.3);
        shape.lineTo(-item.w / 2, FLOOR_H - 0.3);
        shape.closePath();
        const hole = new THREE.Path();
        const r = 0.65;
        hole.moveTo(-r, 0);
        hole.lineTo(-r, 2.3);
        hole.absarc(0, 2.3, r, Math.PI, 0, true);
        hole.lineTo(r, 0);
        hole.closePath();
        shape.holes.push(hole);
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false });
        owned.push(geo);
        const frame = new THREE.Mesh(geo, oak);
        frame.position.set(item.x, y0, 0);
        root.add(frame);
        const dark = new THREE.MeshBasicMaterial({ color: '#160d07' });
        owned.push(dark);
        box(1.4, 3.0, 0.05, dark, item.x, y0 + 1.5, -0.6);
        const lightMat = spriteMaterial.clone();
        lightMat.opacity = 0.35;
        owned.push(lightMat);
        const light = new THREE.Sprite(lightMat);
        light.position.set(item.x, y0 + 1.2, -0.45);
        light.scale.set(1.2, 1.6, 1);
        root.add(light);
        lamp(item.x, y0 + 3.4, 0.55, 1.0);
      }
    }
    box(FRONT.width, FLOOR_H - CASE_H - 0.5, 0.1, darkOak, 0, y0 + CASE_H + 0.35 + (FLOOR_H - CASE_H - 0.5) / 2, 0.05);

    for (const side of [-1, 1]) {
      for (const z of SIDE_CASES) {
        carcass(sideFrame(side, z), BAY_W, y0);
        lamp(side * (HALF - 0.75), y0 + 2.6, z + BAY_W / 2 + PIL / 2);
      }
      box(0.3, FLOOR_H, SIDE_DEPTH, darkOak, side * (HALF + 0.15), y0 + FLOOR_H / 2, SIDE_DEPTH / 2);
    }
    if (f > 0) {
      box(FRONT.width, 0.3, GALLERY, darkOak, 0, y0 - 0.15, GALLERY / 2);
      box(FRONT.width + 0.05, 0.34, 0.12, oak, 0, y0 - 0.16, GALLERY + 0.02);
      for (const side of [-1, 1]) box(GALLERY, 0.3, SIDE_DEPTH - GALLERY, darkOak, side * (HALF - GALLERY / 2), y0 - 0.15, GALLERY + (SIDE_DEPTH - GALLERY) / 2);
    }
  }

  // Brass plaques name each subject's bookcase.
  for (const bay of layout.bays) {
    if (!bay.subject) continue;
    const tex = plaqueTexture(bay.subject.name);
    const mat = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.5, roughness: 0.4 });
    const geo = new THREE.PlaneGeometry(1.5, 0.28);
    owned.push(tex, mat, geo);
    const plaque = new THREE.Mesh(geo, mat);
    plaque.position.set(bay.x, bay.floor * FLOOR_H + CASE_H + 0.32, CASE_D + 0.03);
    root.add(plaque);
  }

  // Railings on every gallery edge.
  const balusters: Array<[number, number, number]> = [];
  for (let f = 1; f < layout.floorCount; f++) {
    const y0 = f * FLOOR_H;
    for (let x = -HALF + GALLERY; x <= HALF - GALLERY; x += 0.16) balusters.push([x, y0, GALLERY]);
    for (const side of [-1, 1]) for (let z = GALLERY; z <= SIDE_DEPTH; z += 0.16) balusters.push([side * (HALF - GALLERY), y0, z]);
    box(FRONT.width - 2 * GALLERY + 0.1, 0.08, 0.14, oak, 0, y0 + 0.95, GALLERY);
    for (const side of [-1, 1]) box(0.14, 0.08, SIDE_DEPTH - GALLERY, oak, side * (HALF - GALLERY), y0 + 0.95, GALLERY + (SIDE_DEPTH - GALLERY) / 2);
  }
  if (balusters.length) {
    const geo = new THREE.CylinderGeometry(0.03, 0.04, 0.9, 8);
    owned.push(geo);
    const mesh = new THREE.InstancedMesh(geo, oak, balusters.length);
    balusters.forEach(([x, y, z], i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y + 0.45, z)));
    root.add(mesh);
  }

  // Bookends after the last book on a row.
  if (layout.bookends.length) {
    const geo = new THREE.BoxGeometry(0.02, 0.18, 0.18);
    owned.push(geo);
    const mesh = new THREE.InstancedMesh(geo, brass, layout.bookends.length);
    layout.bookends.forEach((m, i) => mesh.setMatrixAt(i, m));
    root.add(mesh);
  }

  // Ground floor: the reading desk and its green banker's lamp.
  box(2.6, 0.08, 1.2, oak, 0, 0.78, DESK.z);
  for (const [dx, dz] of [[-1.2, -0.5], [1.2, -0.5], [-1.2, 0.5], [1.2, 0.5]] as const) box(0.08, 0.76, 0.08, darkOak, dx, 0.38, DESK.z + dz);
  const lampGreen = new THREE.MeshStandardMaterial({ color: '#24563A', roughness: 0.25, metalness: 0.3, emissive: '#0e2a1a' });
  const shadeGeo = new THREE.CylinderGeometry(0.08, 0.22, 0.14, 24, 1, true, 0, Math.PI);
  owned.push(lampGreen, shadeGeo);
  const shade = new THREE.Mesh(shadeGeo, lampGreen);
  shade.rotation.z = Math.PI / 2;
  shade.position.set(0.6, 1.22, DESK.z - 0.15);
  root.add(shade);
  box(0.03, 0.4, 0.03, brass, 0.6, 1.0, DESK.z - 0.15);
  box(0.26, 0.03, 0.16, brass, 0.6, 0.83, DESK.z - 0.15);
  const deskLight = new THREE.PointLight('#ffd08a', 4, 4, 1.6);
  deskLight.position.set(0.6, 1.1, DESK.z - 0.05);
  root.add(deskLight);
  lamp(0.6, 1.12, DESK.z - 0.02, 0.7);

  // Floor, ceiling and the ceiling lamps.
  const groundGeo = new THREE.PlaneGeometry(60, 60);
  const groundMat = new THREE.MeshStandardMaterial({ map: assets.floorWood, roughness: 0.6, metalness: 0.05 });
  owned.push(groundGeo, groundMat);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);
  const top = layout.floorCount * FLOOR_H;
  box(FRONT.width + 1, 0.3, SIDE_DEPTH + 2, darkOak, 0, top + 0.15, SIDE_DEPTH / 2);
  for (let z = 1.5; z < SIDE_DEPTH; z += 2.2) box(FRONT.width, 0.35, 0.3, oak, 0, top - 0.1, z);
  for (let x = -HALF + 3; x < HALF; x += 4) lamp(x, top - 0.6, 6, 1.8);

  // Books: the hall's own volumes and the user's books, as two instanced meshes.
  const decor = layout.books.filter((b) => !b.bookId);
  const real = layout.books.filter((b) => b.bookId);
  const decorMesh = bookMesh(assets, decor);
  const realMesh = bookMesh(assets, real);
  owned.push(decorMesh.geometry, realMesh.geometry);
  root.add(decorMesh, realMesh);

  // Light: warm and low, like an evening reading room.
  root.add(new THREE.HemisphereLight('#ffe2b8', '#2a160a', 1.3));
  root.add(new THREE.AmbientLight('#ffcf99', 0.7));
  const key = new THREE.DirectionalLight('#ffd2a0', 1.4);
  key.position.set(6, 18, 14);
  root.add(key);
  for (let f = 0; f < layout.floorCount; f++) {
    for (const x of [-DOOR_W, DOOR_W]) {
      const p = new THREE.PointLight('#ffb466', 9, 9, 1.4);
      p.position.set(x, f * FLOOR_H + 2.6, 1.4);
      root.add(p);
    }
  }

  return {
    root,
    realMesh,
    real,
    dispose: () => owned.forEach((o) => o.dispose()),
  };
}
