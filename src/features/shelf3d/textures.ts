import * as THREE from 'three';
import { isDark } from '@/lib/color';
import type { PlacedBook } from './layout';

const ATLAS_WIDTH = 2048;
const CELL_HEIGHT = 512;
const SERIF = "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif";

export interface SpineAtlas {
  texture: THREE.CanvasTexture;
  /** Per book: u, v, width, height in texture space, for the spine face. */
  uvRects: Float32Array;
}

function ellipsize(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(`${text.slice(0, mid)}…`).width <= max) lo = mid;
    else hi = mid - 1;
  }
  return `${text.slice(0, lo).trimEnd()}…`;
}

/**
 * Paints every spine (colour, gilt bands, vertical title) into one texture.
 * Cell width follows each book's real spine proportions so text isn't stretched.
 */
export function buildSpineAtlas(books: PlacedBook[]): SpineAtlas {
  const widths = books.map((b) => Math.round(Math.min(Math.max((b.thickness / b.height) * CELL_HEIGHT, 18), 120)));
  const cells: Array<{ x: number; y: number; w: number }> = [];
  let x = 0;
  let y = 0;
  for (const w of widths) {
    if (x + w > ATLAS_WIDTH) {
      x = 0;
      y += CELL_HEIGHT;
    }
    cells.push({ x, y, w });
    x += w;
  }
  const height = Math.max(y + CELL_HEIGHT, CELL_HEIGHT);

  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const uvRects = new Float32Array(books.length * 4);
  if (!ctx) throw new Error('2D canvas unavailable');

  books.forEach(({ book }, i) => {
    const cell = cells[i];
    if (!cell) return;
    const { x: cx, y: cy, w } = cell;
    const dark = isDark(book.color);
    ctx.fillStyle = book.color;
    ctx.fillRect(cx, cy, w, CELL_HEIGHT);

    // Subtle cloth shading across the spine's curve.
    const shade = ctx.createLinearGradient(cx, 0, cx + w, 0);
    shade.addColorStop(0, 'rgba(0,0,0,0.28)');
    shade.addColorStop(0.35, 'rgba(255,255,255,0.06)');
    shade.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = shade;
    ctx.fillRect(cx, cy, w, CELL_HEIGHT);

    ctx.fillStyle = dark ? 'rgba(214,180,110,0.85)' : 'rgba(40,30,20,0.6)';
    for (const band of [34, 44, CELL_HEIGHT - 48, CELL_HEIGHT - 38]) ctx.fillRect(cx + 2, cy + band, w - 4, 3);

    const fontSize = Math.max(Math.min(w * 0.52, 28), 9);
    ctx.save();
    ctx.translate(cx + w / 2, cy + CELL_HEIGHT / 2);
    ctx.rotate(Math.PI / 2);
    ctx.font = `600 ${fontSize}px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = dark ? '#f1e6d0' : '#1d1813';
    ctx.fillText(ellipsize(ctx, book.title, CELL_HEIGHT - 130), 0, 0);
    ctx.restore();

    // Texture v runs bottom-to-top (flipY), canvas y runs top-to-bottom.
    uvRects.set([cx / ATLAS_WIDTH, 1 - (cy + CELL_HEIGHT) / height, w / ATLAS_WIDTH, CELL_HEIGHT / height], i * 4);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return { texture, uvRects };
}

/** Procedural wood grain so the bookcase needs no image assets. */
export function buildWoodTexture(base: string): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, 128);
    let seed = 7;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 70; i++) {
      const y = rand() * 128;
      ctx.strokeStyle = `rgba(${rand() > 0.5 ? '0,0,0' : '255,230,200'},${0.04 + rand() * 0.08})`;
      ctx.lineWidth = 0.5 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let px = 0; px <= size; px += 32) ctx.lineTo(px, y + Math.sin(px / 60 + i) * 2.5 * rand());
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
