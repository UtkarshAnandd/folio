import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { boardY, SHELF, type BookcaseLayout } from './layout';
import { buildWoodTexture } from './textures';

export function Bookcase({ layout }: { layout: BookcaseLayout }) {
  const { wood, back } = useMemo(() => {
    const woodTex = buildWoodTexture('#6a4529');
    const backTex = buildWoodTexture('#3b2617');
    backTex.repeat.set(1, 4);
    return {
      wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78 }),
      back: new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.92 }),
    };
  }, []);

  useEffect(
    () => () => {
      wood.map?.dispose();
      back.map?.dispose();
      wood.dispose();
      back.dispose();
    },
    [wood, back],
  );

  const { height, rows } = layout;
  const outer = SHELF.innerWidth + SHELF.side * 2;
  const boards = [height / 2, ...Array.from({ length: rows }, (_, r) => boardY(height, r))];

  return (
    <group>
      {boards.map((y, i) => (
        <mesh key={i} position={[0, y, 0]} material={wood}>
          <boxGeometry args={[outer, SHELF.board, SHELF.depth]} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (SHELF.innerWidth / 2 + SHELF.side / 2), 0, 0]} material={wood}>
          <boxGeometry args={[SHELF.side, height + SHELF.board, SHELF.depth]} />
        </mesh>
      ))}
      {/* Plinth */}
      <mesh position={[0, -height / 2 - 0.07, 0.01]} material={wood}>
        <boxGeometry args={[outer + 0.04, 0.1, SHELF.depth + 0.02]} />
      </mesh>
      <mesh position={[0, 0, -SHELF.depth / 2]} material={back}>
        <boxGeometry args={[outer, height + SHELF.board, 0.02]} />
      </mesh>
    </group>
  );
}
