import gsap from 'gsap';
import { Observer } from 'gsap/Observer';
import type { PerspectiveCamera } from 'three';
import { prefersReducedMotion } from '@/lib/capabilities';
import { FLOOR_H, GALLERY, STOPS } from './layout';

gsap.registerPlugin(Observer);

const reduced = prefersReducedMotion();
/** Durations collapse to almost nothing when the user asks for reduced motion. */
export const T = (seconds: number) => (reduced ? 0.01 : seconds);
export const isReducedMotion = () => reduced;

export const ZOOMS = [
  { dist: 13, eye: 2.0, spread: 0.35, label: 'Floor' },
  { dist: 6.8, eye: 1.75, spread: 0.6, label: 'Bookcase' },
  // Standing on the gallery, in front of the case.
  { dist: -0.6, eye: 1.5, spread: 1, label: 'Shelf' },
] as const;
export type Zoom = 0 | 1 | 2;
export const SHELF_ZOOM: Zoom = 2;

/** How far past the end of a floor you keep scrolling to change level. */
const OVERSCROLL = 420;
const MIN_X = Math.min(...STOPS);
const MAX_X = Math.max(...STOPS);
/** Floors are walked in alternate directions, like stairs, so you keep scrolling the same way. */
export const directionOf = (floor: number) => (floor % 2 === 0 ? 1 : -1);

export interface ViewState {
  floor: number;
  /** Index into STOPS of the bookcase you are in front of. */
  stop: number;
  zoom: Zoom;
  /** Walking direction on this floor: 1 = left to right. */
  dir: 1 | -1;
  /** Signed scroll past the end of the floor; positive climbs. */
  over: number;
  /** 0–1 share of the climb (or descent) already scrolled. */
  overFraction: number;
  locked: boolean;
}

export interface Navigation {
  state(): ViewState;
  goFloor(floor: number): gsap.core.Timeline | null;
  goStop(stop: number): gsap.core.Tween;
  setZoom(zoom: number): gsap.core.Tween | null;
  flyTo(target: { floor: number; stop: number; zoom: Zoom; point?: { x: number; y: number } }): gsap.core.Tween;
  setFloorCount(count: number): void;
  lock(on: boolean): void;
  walks(): number;
  destroy(): void;
}

interface Options {
  camera: PerspectiveCamera;
  target: HTMLElement;
  floorCount: number;
  onChange: (state: ViewState) => void;
  onMove: () => void;
}

export function createNavigation({ camera, target: element, floorCount: initialFloors, onChange, onMove }: Options): Navigation {
  let floorCount = initialFloors;
  const s = { floor: 0, x: MIN_X, zoom: 1 as Zoom, over: 0, locked: false, focusY: null as number | null };
  const rig = { x: MIN_X, y: 0, z: 0, lookX: MIN_X, lookY: 0 };

  const target = () => {
    const z = ZOOMS[s.zoom];
    // At shelf zoom a found book can sit high or low: aim at its row instead of eye level.
    const aimY = s.zoom === SHELF_ZOOM && s.focusY !== null ? s.focusY : null;
    return {
      x: s.x * z.spread,
      y: aimY ?? s.floor * FLOOR_H + z.eye,
      z: GALLERY + z.dist,
      lookX: s.x,
      lookY: aimY ?? s.floor * FLOOR_H + 1.55,
    };
  };
  const apply = () => {
    camera.position.set(rig.x, rig.y, rig.z);
    camera.lookAt(rig.lookX, rig.lookY, 0);
    onMove();
  };
  const glide = (duration: number, ease = 'power3.out') =>
    gsap.to(rig, { ...target(), duration: T(duration), ease, overwrite: 'auto', onUpdate: apply });

  const nearestIndex = () => {
    let best = 0;
    STOPS.forEach((x, i) => {
      if (Math.abs(x - s.x) < Math.abs((STOPS[best] ?? 0) - s.x)) best = i;
    });
    return best;
  };
  let lastMove = 0;
  /** The bookcase you were heading toward, so a short scroll always lands on the next one. */
  const stopAhead = () => {
    if (lastMove === 0) return STOPS[nearestIndex()] ?? MIN_X;
    const ahead = STOPS.filter((x) => (lastMove > 0 ? x >= s.x - 0.05 : x <= s.x + 0.05));
    if (ahead.length === 0) return STOPS[nearestIndex()] ?? MIN_X;
    return ahead.reduce((a, b) => (Math.abs(b - s.x) < Math.abs(a - s.x) ? b : a));
  };
  const state = (): ViewState => ({
    floor: s.floor,
    stop: nearestIndex(),
    zoom: s.zoom,
    dir: directionOf(s.floor),
    over: s.over,
    overFraction: Math.min(Math.abs(s.over) / OVERSCROLL, 1),
    locked: s.locked,
  });
  const emit = () => onChange(state());

  let landingUntil = 0;
  let walks = 0;

  function goFloor(next: number) {
    if (next < 0 || next >= floorCount || next === s.floor) return null;
    s.focusY = null;
    landingUntil = performance.now() + (reduced ? 400 : 1300); // swallow the rest of a fast flick
    s.floor = next;
    s.over = 0;
    const t = target();
    const tl = gsap.timeline({ onUpdate: apply });
    tl.to(rig, { y: t.y, lookY: t.lookY, x: t.x, lookX: t.lookX, duration: T(1.2), ease: 'power3.inOut' }, 0)
      .to(rig, { z: t.z + (reduced ? 0 : 2.5), duration: T(0.6), ease: 'power2.out' }, 0)
      .to(rig, { z: t.z, duration: T(0.6), ease: 'power2.in' }, T(0.6));
    emit();
    return tl;
  }

  function goStop(index: number) {
    const i = Math.max(0, Math.min(STOPS.length - 1, index));
    s.x = STOPS[i] ?? MIN_X;
    s.over = 0;
    emit();
    return glide(0.6);
  }

  function setZoom(next: number) {
    const z = Math.max(0, Math.min(ZOOMS.length - 1, next)) as Zoom;
    if (z === s.zoom) return null;
    s.focusY = null;
    s.zoom = z;
    emit();
    return glide(0.7, 'power3.inOut');
  }

  function flyTo({ floor, stop, zoom, point }: { floor: number; stop: number; zoom: Zoom; point?: { x: number; y: number } }) {
    s.floor = Math.max(0, Math.min(floorCount - 1, floor));
    s.x = point ? point.x : (STOPS[Math.max(0, Math.min(STOPS.length - 1, stop))] ?? MIN_X);
    s.focusY = point ? point.y : null;
    s.zoom = zoom;
    s.over = 0;
    emit();
    return gsap.to(rig, { ...target(), duration: T(1.4), ease: 'power3.inOut', overwrite: 'auto', onUpdate: apply });
  }

  function walk(forward: number) {
    if (s.locked || performance.now() < landingUntil) return;
    s.focusY = null;
    const dir = directionOf(s.floor);
    const next = s.x + forward * 0.012 * dir;
    const atEnd = dir > 0 ? next > MAX_X : next < MIN_X;
    const atStart = dir > 0 ? next < MIN_X : next > MAX_X;
    if (atEnd && forward > 0) {
      s.x = dir > 0 ? MAX_X : MIN_X;
      if (s.floor < floorCount - 1) {
        s.over += forward;
        if (s.over > OVERSCROLL) goFloor(s.floor + 1);
      }
    } else if (atStart && forward < 0) {
      s.x = dir > 0 ? MIN_X : MAX_X;
      if (s.floor > 0) {
        s.over += forward;
        if (s.over < -OVERSCROLL) goFloor(s.floor - 1);
      }
    } else {
      lastMove = Math.sign(next - s.x);
      s.x = next;
      if (s.over !== 0 && Math.sign(forward) !== Math.sign(s.over)) s.over = 0;
    }
    glide(0.7);
    emit();
    walks++;
  }

  let pinch = 0;
  let decay: gsap.core.Tween | undefined;
  const observer = Observer.create({
    target: element,
    type: 'wheel,touch,pointer',
    preventDefault: true,
    tolerance: 2,
    dragMinimum: 6,
    onChange(self) {
      if (s.locked) return;
      decay?.kill();
      const e = self.event as WheelEvent | PointerEvent | TouchEvent;
      if (e.type === 'wheel' && (e as WheelEvent).ctrlKey) {
        // Trackpad pinch arrives as ctrl + wheel.
        pinch += self.deltaY;
        if (Math.abs(pinch) > 40) {
          setZoom(s.zoom + (pinch < 0 ? 1 : -1));
          pinch = 0;
        }
        return;
      }
      const dir = directionOf(s.floor);
      const forward =
        e.type === 'wheel'
          ? self.deltaY + Math.abs(self.deltaX) * Math.sign(self.deltaX) * dir
          : -self.deltaY - self.deltaX * dir;
      walk(forward);
    },
    onStop() {
      if (s.locked) return;
      pinch = 0;
      s.x = stopAhead();
      lastMove = 0;
      glide(0.5, 'power2.inOut');
      if (s.over !== 0) {
        const left = { v: s.over };
        decay = gsap.to(left, {
          v: 0,
          duration: T(1.6),
          delay: 0.4,
          ease: 'power1.in',
          onUpdate: () => {
            s.over = left.v;
            emit();
          },
        });
      }
      emit();
    },
    onStopDelay: 0.18,
  });

  function onKey(e: KeyboardEvent) {
    if (s.locked || e.metaKey || e.altKey || e.ctrlKey) return;
    const t = e.target;
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
    const i = nearestIndex();
    if (e.key === 'ArrowRight') goStop(i + 1);
    else if (e.key === 'ArrowLeft') goStop(i - 1);
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') goFloor(s.floor + 1);
    else if (e.key === 'ArrowDown' || e.key === 'PageDown') goFloor(s.floor - 1);
    else if (e.key === '+' || e.key === '=') setZoom(s.zoom + 1);
    else if (e.key === '-') setZoom(s.zoom - 1);
    else return;
    e.preventDefault();
  }
  window.addEventListener('keydown', onKey);

  Object.assign(rig, target());
  apply();
  emit();

  return {
    state,
    goFloor,
    goStop,
    setZoom,
    flyTo,
    setFloorCount(count) {
      floorCount = Math.max(1, count);
      if (s.floor >= floorCount) goFloor(floorCount - 1);
    },
    lock(on) {
      s.locked = on;
      emit();
    },
    walks: () => walks,
    destroy() {
      observer.kill();
      decay?.kill();
      gsap.killTweensOf(rig);
      window.removeEventListener('keydown', onKey);
    },
  };
}
