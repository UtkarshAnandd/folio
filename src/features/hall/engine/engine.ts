import gsap from 'gsap';
import * as THREE from 'three';
import { DESK, layoutHall, STOPS, type HallData, type HallLayout } from './layout';
import { createNavigation, SHELF_ZOOM, type ViewState, type Zoom } from './navigation';
import { createOpener } from './opening';
import { createPicker } from './picking';
import { buildHall, createAssets, type BuiltHall } from './scene';

export type { ViewState, Zoom } from './navigation';
export { ZOOMS } from './navigation';
export type { HallData } from './layout';

export interface HoverInfo {
  bookId: string;
  floor: number;
  stop: number | null;
  row: number;
}

interface Events {
  view: ViewState;
  hover: HoverInfo | null;
  pick: string;
}
type Handler<K extends keyof Events> = (value: Events[K]) => void;

export interface HallEngine {
  /** Rebuilds the hall when the library changed. Cheap to call with unchanged data. */
  setLibrary(data: HallData, titles: Map<string, string>): void;
  layout(): HallLayout;
  /** Flies to a book and points at it. Resolves false if the book is not in the hall. */
  flyToBook(bookId: string): Promise<boolean>;
  flyToSubject(floor: number, stop: number): Promise<void>;
  flyToDesk(): Promise<void>;
  /** Takes the book down. Resolves when it faces the camera. */
  open(bookId: string): Promise<boolean>;
  /** Plays the opening in reverse and puts the book back. */
  closeBook(): Promise<void>;
  isOpen(): boolean;
  goFloor(floor: number): void;
  setZoom(zoom: number): void;
  setInputEnabled(on: boolean): void;
  on<K extends keyof Events>(event: K, handler: Handler<K>): () => void;
  dispose(): void;
}

export function createHallEngine(canvas: HTMLCanvasElement, data: HallData, titles: Map<string, string>): HallEngine {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#120c08');
  scene.fog = new THREE.Fog('#120c08', 16, 42);
  const camera = new THREE.PerspectiveCamera(52, 1, 0.05, 120);

  const listeners: { [K in keyof Events]: Set<Handler<K>> } = { view: new Set(), hover: new Set(), pick: new Set() };
  const emit = <K extends keyof Events>(event: K, value: Events[K]) => listeners[event].forEach((h) => h(value));

  // Draw only when something changed: the hall is still most of the time.
  let dirty = true;
  const markDirty = () => {
    dirty = true;
  };
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    markDirty();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const assets = createAssets();
  let layout = layoutHall(data);
  let hall: BuiltHall = buildHall(assets, layout);
  scene.add(hall.root);
  let signature = JSON.stringify(data);
  let bookTitles = titles;

  const indexOf = (bookId: string) => hall.real.findIndex((b) => b.bookId === bookId);

  const nav = createNavigation({
    camera,
    target: canvas,
    floorCount: layout.floorCount,
    onChange: (state) => emit('view', state),
    onMove: markDirty,
  });
  const picker = createPicker({
    camera,
    canvas,
    markDirty,
    onHover: (i) => {
      const b = hall.real[i];
      canvas.style.cursor = b ? 'pointer' : '';
      emit('hover', b?.bookId ? { bookId: b.bookId, floor: b.floor, stop: b.stop, row: b.row } : null);
    },
    onPick: (i) => {
      const id = hall.real[i]?.bookId;
      if (id) emit('pick', id);
    },
  });
  picker.setTarget(hall.realMesh, hall.real);
  const opener = createOpener({ scene, camera, markDirty, getMesh: () => ({ mesh: hall.realMesh, books: hall.real }) });

  const tick = () => {
    picker.update();
    if (!dirty) return;
    dirty = false;
    renderer.render(scene, camera);
  };
  gsap.ticker.add(tick);
  resize();

  const wait = (tween: gsap.core.Animation | null) =>
    new Promise<void>((resolve) => {
      if (!tween) return resolve();
      tween.eventCallback('onComplete', () => resolve());
    });

  /** Where the camera should go to see a book. */
  const targetFor = (i: number) => {
    const b = hall.real[i];
    if (!b) return null;
    const e = b.matrix.elements;
    if (b.stop === null) return { floor: 0, stop: 0, zoom: 1 as Zoom, point: { x: DESK.x, y: DESK.y } };
    return { floor: b.floor, stop: b.stop, zoom: SHELF_ZOOM, point: { x: e[12] ?? STOPS[b.stop] ?? 0, y: e[13] ?? 0 } };
  };

  return {
    setLibrary(next, nextTitles) {
      bookTitles = nextTitles;
      const sig = JSON.stringify(next);
      if (sig === signature) return;
      signature = sig;
      if (opener.isOpen()) opener.reset();
      scene.remove(hall.root);
      hall.dispose();
      layout = layoutHall(next);
      hall = buildHall(assets, layout);
      scene.add(hall.root);
      picker.setTarget(hall.realMesh, hall.real);
      nav.setFloorCount(layout.floorCount);
      markDirty();
    },
    layout: () => layout,
    async flyToBook(bookId) {
      const i = indexOf(bookId);
      const t = targetFor(i);
      if (!t) return false;
      picker.focus(-1);
      await wait(nav.flyTo(t));
      picker.focus(i);
      return true;
    },
    async flyToSubject(floor, stop) {
      picker.focus(-1);
      await wait(nav.flyTo({ floor, stop, zoom: 1 }));
    },
    async flyToDesk() {
      picker.focus(-1);
      await wait(nav.flyTo({ floor: 0, stop: 0, zoom: 1, point: { x: DESK.x, y: DESK.y } }));
    },
    async open(bookId) {
      const i = indexOf(bookId);
      if (i < 0 || opener.isOpen()) return false;
      nav.lock(true);
      picker.setEnabled(false);
      await opener.open(i, bookTitles.get(bookId) ?? '');
      return true;
    },
    async closeBook() {
      await opener.close();
      nav.lock(false);
      picker.setEnabled(true);
    },
    isOpen: () => opener.isOpen(),
    goFloor: (floor) => void nav.goFloor(floor),
    setZoom: (zoom) => void nav.setZoom(zoom),
    setInputEnabled(on) {
      nav.lock(!on);
      picker.setEnabled(on);
    },
    on(event, handler) {
      listeners[event].add(handler);
      if (event === 'view') (handler as Handler<'view'>)(nav.state());
      return () => listeners[event].delete(handler);
    },
    dispose() {
      gsap.ticker.remove(tick);
      observer.disconnect();
      nav.destroy();
      picker.destroy();
      opener.reset();
      hall.dispose();
      renderer.dispose();
    },
  };
}
