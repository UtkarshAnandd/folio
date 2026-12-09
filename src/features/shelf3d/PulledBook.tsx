import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { loadBlobUrl } from '@/features/library/useCoverUrl';
import type { PlacedBook } from './layout';
import { createPagesMaterial } from './materials';
import type { SpineAtlas } from './textures';

interface Props {
  placed: PlacedBook;
  atlas: SpineAtlas;
  startOffset: number;
  startLift: number;
  onDone: () => void;
}

const DURATION = 0.8;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** The chosen book leaves the shelf, turns to show its cover and comes toward the reader. */
export function PulledBook({ placed, atlas, startOffset, startLift, onDone }: Props) {
  const ref = useRef<THREE.Mesh>(null);
  const { camera, invalidate } = useThree();
  const elapsed = useRef(0);
  const finished = useRef(false);
  const [cover, setCover] = useState<THREE.Texture>();

  useEffect(() => {
    let alive = true;
    let texture: THREE.Texture | undefined;
    const key = placed.book.coverKey;
    if (key) {
      void loadBlobUrl(key).then((url) => {
        if (!alive || !url) return;
        texture = new THREE.TextureLoader().load(url, () => invalidate());
        texture.colorSpace = THREE.SRGBColorSpace;
        setCover(texture);
      });
    }
    return () => {
      alive = false;
      texture?.dispose();
    };
  }, [placed.book.coverKey, invalidate]);

  const materials = useMemo(() => {
    const color = new THREE.Color(placed.book.color);
    const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.82 });
    const front = cover ? new THREE.MeshStandardMaterial({ map: cover, roughness: 0.6 }) : cloth;
    const spineMap = atlas.texture.clone();
    const i = placed.index * 4;
    spineMap.offset.set(atlas.uvRects[i] ?? 0, atlas.uvRects[i + 1] ?? 0);
    spineMap.repeat.set(atlas.uvRects[i + 2] ?? 1, atlas.uvRects[i + 3] ?? 1);
    spineMap.needsUpdate = true;
    const spine = new THREE.MeshStandardMaterial({ map: spineMap, roughness: 0.7 });
    const pages = createPagesMaterial();
    return [front, cloth, pages, cloth, spine, pages];
  }, [placed, atlas, cover]);

  useEffect(() => () => new Set(materials).forEach((m) => m.dispose()), [materials]);

  const from = useMemo(
    () => new THREE.Vector3(placed.x, placed.y + startLift, placed.z + startOffset),
    [placed, startOffset, startLift],
  );
  const to = useMemo(() => {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    return camera.position.clone().add(dir.multiplyScalar(1.5));
  }, [camera]);

  useFrame((_, delta) => {
    const mesh = ref.current;
    if (!mesh) return;
    // On-demand rendering means the first delta can span seconds of idle time; clamp it.
    elapsed.current = Math.min(elapsed.current + Math.min(delta, 1 / 30), DURATION);
    const t = ease(elapsed.current / DURATION);
    // Slide straight out first, then travel and turn.
    const out = Math.min(t * 3, 1);
    mesh.position.set(from.x, from.y, from.z + out * placed.depth * 0.9).lerp(to, Math.max(0, (t - 0.2) / 0.8));
    mesh.rotation.set(0, -Math.PI / 2 * t, 0);
    const s = 1 + 0.35 * t;
    mesh.scale.set(placed.thickness * s, placed.height * s, placed.depth * s);
    if (elapsed.current < DURATION) invalidate();
    else if (!finished.current) {
      finished.current = true;
      onDone();
    }
  });

  return (
    <mesh ref={ref} material={materials}>
      <boxGeometry args={[1, 1, 1]} />
    </mesh>
  );
}
