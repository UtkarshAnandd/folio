import * as THREE from 'three';
import type { BookInstance } from './layout';

const LAMPLIGHT = new THREE.Color('#FFD9A0');

export interface Picker {
  /** Applies the latest pointer position; called once per frame. */
  update(): void;
  /** Points at a book from code, e.g. after a search lands on it. -1 clears. */
  focus(index: number): void;
  setEnabled(on: boolean): void;
  setTarget(mesh: THREE.InstancedMesh, books: BookInstance[]): void;
  destroy(): void;
}

interface Options {
  camera: THREE.Camera;
  canvas: HTMLCanvasElement;
  onHover: (index: number) => void;
  onPick: (index: number) => void;
  markDirty: () => void;
}

/** Pointing at a book slides it a little out of the shelf and brightens it; a click (not a drag) picks it. */
export function createPicker({ camera, canvas, onHover, onPick, markDirty }: Options): Picker {
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const m = new THREE.Matrix4();
  const base = new THREE.Color();
  const lit = new THREE.Color();
  let mesh: THREE.InstancedMesh | null = null;
  let books: BookInstance[] = [];
  let hovered = -1;
  let pending: PointerEvent | null = null;
  let down: { x: number; y: number } | null = null;
  let enabled = true;

  const hit = (e: PointerEvent) => {
    if (!mesh || mesh.count === 0) return -1;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(mesh, false)[0]?.instanceId ?? -1;
  };

  const setHover = (i: number) => {
    if (i === hovered || !mesh) return;
    const prev = books[hovered];
    if (prev) {
      mesh.setMatrixAt(hovered, prev.matrix);
      mesh.setColorAt(hovered, base);
    }
    const next = books[i];
    if (next) {
      m.copy(next.matrix);
      m.elements[12] = (m.elements[12] ?? 0) + next.out.x * 0.06;
      m.elements[13] = (m.elements[13] ?? 0) + 0.01 + next.out.y * 0.04;
      m.elements[14] = (m.elements[14] ?? 0) + next.out.z * 0.06;
      mesh.setMatrixAt(i, m);
      mesh.getColorAt(i, base);
      lit.copy(base).lerp(LAMPLIGHT, 0.35).multiplyScalar(1.25);
      mesh.setColorAt(i, lit);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    hovered = next ? i : -1;
    markDirty();
    onHover(hovered);
  };

  const onMove = (e: PointerEvent) => {
    if (enabled && e.pointerType === 'mouse') pending = e;
  };
  const onLeave = () => enabled && setHover(-1);
  const onDown = (e: PointerEvent) => {
    down = { x: e.clientX, y: e.clientY };
  };
  const onUp = (e: PointerEvent) => {
    if (!enabled || !down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 6) return;
    const i = hit(e);
    if (i < 0) return;
    // Touch has no hover: the first tap shows the caption, a second tap on the same book opens it.
    if (e.pointerType !== 'mouse' && i !== hovered) setHover(i);
    else onPick(i);
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);

  return {
    update() {
      if (!pending || !enabled) {
        pending = null;
        return;
      }
      const e = pending;
      pending = null;
      setHover(hit(e));
    },
    focus: (i) => setHover(i),
    setEnabled(on) {
      enabled = on;
      if (!on) setHover(-1);
    },
    setTarget(next, list) {
      hovered = -1;
      mesh = next;
      books = list;
    },
    destroy() {
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
    },
  };
}
