import gsap from 'gsap';
import * as THREE from 'three';
import { context2d } from './random';
import type { BookInstance } from './layout';
import { isReducedMotion, T } from './navigation';

const SERIF = "'Literata Variable', Georgia, serif";

/** The cover shown while a book is taken down: leather, a gilt frame and the title. */
function coverTexture(title: string, color: THREE.Color) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 720;
  const ctx = context2d(c);
  ctx.fillStyle = color.getStyle();
  ctx.fillRect(0, 0, 512, 720);
  const g = ctx.createRadialGradient(256, 300, 60, 256, 360, 520);
  g.addColorStop(0, 'rgba(255,255,255,0.08)');
  g.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 720);
  ctx.strokeStyle = '#C9A253';
  ctx.lineWidth = 6;
  ctx.strokeRect(34, 34, 444, 652);
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, 416, 624);
  ctx.fillStyle = '#E2C27A';
  ctx.font = `600 44px ${SERIF}`;
  ctx.textAlign = 'center';
  const lines: string[] = [];
  let line = '';
  for (const word of title.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > 360 && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  lines.push(line);
  lines.slice(0, 5).forEach((l, i) => ctx.fillText(l, 256, 250 + i * 58, 400));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export interface Opener {
  open(index: number, title: string): Promise<void>;
  close(): Promise<void>;
  isOpen(): boolean;
  /** Puts the book back at once, without animation (e.g. after a reload into the reader). */
  reset(): void;
}

interface Options {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  getMesh: () => { mesh: THREE.InstancedMesh; books: BookInstance[] };
  markDirty: () => void;
}

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);

/** Takes a book down: it slides out, travels to the camera and turns its cover toward you. */
export function createOpener({ scene, camera, getMesh, markDirty }: Options): Opener {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  let current: { index: number; mesh: THREE.Mesh; tl: gsap.core.Timeline; materials: THREE.MeshStandardMaterial[] } | null = null;

  function cleanup() {
    if (!current) return;
    const { index, mesh, materials } = current;
    scene.remove(mesh);
    materials.forEach((m) => {
      m.map?.dispose();
      m.dispose();
    });
    const { mesh: books, books: list } = getMesh();
    const original = list[index];
    if (original) {
      books.setMatrixAt(index, original.matrix);
      books.instanceMatrix.needsUpdate = true;
    }
    current = null;
    markDirty();
  }

  return {
    isOpen: () => current !== null,
    open(index, title) {
      const { mesh: books, books: list } = getMesh();
      const book = list[index];
      if (current || !book) return Promise.resolve();
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const scale = new THREE.Vector3();
      book.matrix.decompose(pos, quat, scale);
      const color = new THREE.Color(book.color);
      const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
      const cover = new THREE.MeshStandardMaterial({ map: coverTexture(title, color), roughness: 0.55 });
      const pages = new THREE.MeshStandardMaterial({ color: '#D9CCAE', roughness: 0.95 });
      const mesh = new THREE.Mesh(geometry, [cover, cloth, pages, cloth, cloth, pages]);
      mesh.position.copy(pos);
      mesh.quaternion.copy(quat);
      mesh.scale.copy(scale);
      scene.add(mesh);
      books.setMatrixAt(index, HIDDEN);
      books.instanceMatrix.needsUpdate = true;

      // It ends in front of the camera with its cover (the +x face) toward you.
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      const pulled = pos.clone().addScaledVector(book.out, 0.24);
      const end = camera.position.clone().addScaledVector(forward, 0.75).add(new THREE.Vector3(0, -0.02, 0));
      const endQuat = camera.quaternion.clone().multiply(TURN);
      const p = { pull: 0, travel: 0 };
      const update = () => {
        mesh.position.copy(pos).lerp(pulled, p.pull).lerp(end, p.travel);
        mesh.quaternion.slerpQuaternions(quat, endQuat, p.travel);
        markDirty();
      };
      return new Promise<void>((resolve) => {
        const tl = gsap.timeline({ paused: true, onUpdate: update, onComplete: () => resolve() });
        tl.to(p, { pull: 1, duration: T(0.28), ease: 'power2.out' }).to(p, { travel: 1, duration: T(0.8), ease: 'power3.inOut' });
        current = { index, mesh, tl, materials: [cloth, cover, pages] };
        if (isReducedMotion()) {
          tl.progress(1);
          update();
          resolve();
        } else tl.play();
      });
    },
    close() {
      if (!current) return Promise.resolve();
      const { tl } = current;
      if (isReducedMotion()) {
        cleanup();
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        tl.eventCallback('onReverseComplete', () => {
          cleanup();
          resolve();
        });
        tl.timeScale(1.5).reverse();
      });
    },
    reset() {
      current?.tl.kill();
      cleanup();
    },
  };
}
