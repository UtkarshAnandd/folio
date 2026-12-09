import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { BookcaseLayout } from './layout';
import { createClothMaterial, createPagesMaterial, createSpineMaterial } from './materials';
import type { SpineAtlas } from './textures';

interface Props {
  layout: BookcaseLayout;
  atlas: SpineAtlas;
  focused?: number;
  hidden?: number;
  onHover: (index: number | undefined) => void;
  onSelect: (index: number) => void;
}

/** How far a focused book slides out of the shelf, and how much it lifts. */
export const PULL = 0.12;
export const LIFT = 0.03;
const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const scale = new THREE.Vector3();

/** Every book in the case is one instance of one box: a handful of draw calls for hundreds of books. */
export function Books({ layout, atlas, focused, hidden, onHover, onSelect }: Props) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  const count = layout.books.length;
  // Per-book pull-out distance, animated outside React's render cycle.
  const offsets = useRef(new Float32Array(0));
  const offsetsFor = (n: number) => {
    if (offsets.current.length !== n) offsets.current = new Float32Array(n);
    return offsets.current;
  };

  const geometry = useMemo(() => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    const colors = new Float32Array(count * 3);
    const color = new THREE.Color();
    layout.books.forEach((p, i) => color.set(p.book.color).toArray(colors, i * 3));
    g.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
    g.setAttribute('aUvRect', new THREE.InstancedBufferAttribute(atlas.uvRects, 4));
    return g;
  }, [layout, atlas, count]);

  // Box faces: +x, -x (covers), +y (top edge), -y (bottom), +z (spine, facing out), -z (fore-edge).
  const materials = useMemo(() => {
    const cloth = createClothMaterial();
    const pages = createPagesMaterial();
    return [cloth, cloth, pages, cloth, createSpineMaterial(atlas.texture), pages];
  }, [atlas]);

  useEffect(
    () => () => {
      geometry.dispose();
      new Set(materials).forEach((m) => m.dispose());
    },
    [geometry, materials],
  );

  const write = (i: number) => {
    const p = layout.books[i];
    const m = mesh.current;
    if (!p || !m) return;
    const pull = offsetsFor(count)[i] ?? 0;
    position.set(p.x, p.y + (pull / PULL) * LIFT, p.z + pull);
    scale.set(p.thickness, p.height, p.depth);
    if (i === hidden) scale.setScalar(0);
    matrix.compose(position, quaternion, scale);
    m.setMatrixAt(i, matrix);
  };

  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    for (let i = 0; i < count; i++) write(i);
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, hidden, count, invalidate]);

  // Ease the focused book out of the shelf and the previous one back in.
  useFrame((_, delta) => {
    const m = mesh.current;
    if (!m) return;
    const k = 1 - Math.exp(-delta * 14);
    const values = offsetsFor(count);
    const changed: number[] = [];
    for (let i = 0; i < count; i++) {
      const target = i === focused ? PULL : 0;
      const current = values[i] ?? 0;
      if (current === target) continue;
      values[i] = Math.abs(target - current) < 0.0005 ? target : current + (target - current) * k;
      changed.push(i);
    }
    changed.forEach(write);
    if (changed.length > 0) {
      m.instanceMatrix.needsUpdate = true;
      invalidate();
    }
  });

  const instanceOf = (e: ThreeEvent<PointerEvent | MouseEvent>) => e.instanceId;

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, materials, count]}
      onPointerMove={(e) => {
        e.stopPropagation();
        onHover(instanceOf(e));
      }}
      onPointerOut={() => onHover(undefined)}
      onClick={(e) => {
        e.stopPropagation();
        const i = instanceOf(e);
        if (i !== undefined) onSelect(i);
      }}
    />
  );
}
