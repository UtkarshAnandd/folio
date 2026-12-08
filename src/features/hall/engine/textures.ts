import * as THREE from 'three';
import { context2d, seeded } from './random';

const SERIF = "'Literata Variable', Georgia, serif";

/** Wood grain, generated so the page needs no image files. */
export function woodTexture(base: string, seed = 3, repeat: [number, number] = [1, 1]) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = context2d(canvas);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 256);
  const rand = seeded(seed);
  for (let i = 0; i < 90; i++) {
    const y = rand() * 256;
    ctx.strokeStyle = `rgba(${rand() > 0.55 ? '0,0,0' : '255,220,170'},${0.04 + rand() * 0.09})`;
    ctx.lineWidth = 0.6 + rand() * 2.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 24) ctx.lineTo(x, y + Math.sin(x / 70 + i) * 3 * rand());
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  return t;
}

/** Soft warm glow used for wall lamps (drawn additively, no extra lights). */
export function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = context2d(canvas);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,225,160,1)');
  g.addColorStop(0.2, 'rgba(255,190,110,0.55)');
  g.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A brass plaque with the subject's name. */
export function plaqueTexture(text: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = context2d(canvas);
  const g = ctx.createLinearGradient(0, 0, 0, 96);
  g.addColorStop(0, '#E2C27A');
  g.addColorStop(0.5, '#C49A48');
  g.addColorStop(1, '#8E6A2A');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = 'rgba(60,40,10,0.6)';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 84);
  ctx.fillStyle = '#2A1E0C';
  ctx.font = `600 44px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 50, 470);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
