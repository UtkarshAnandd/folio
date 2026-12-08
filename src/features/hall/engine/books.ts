import * as THREE from 'three';
import { context2d, seeded } from './random';

/**
 * Everything that makes a book look like an old leather-bound book rather than a box:
 * a spine atlas (shading + gilt), a matching normal map (curved spine, raised bands),
 * leather grain for the covers and aged page edges.
 */

export const VARIANTS = 12; // 0-5 narrow spines (bands and ornaments), 6-11 wide spines (title labels)
const CELL_W = 128;
const CELL_H = 640;
const SERIF = "'Literata Variable', Georgia, serif";
const WORDS = ['ESSAYS', 'POEMS', 'HISTORY', 'LETTERS', 'TRAVELS', 'WORKS', 'ANNALS', 'MEMOIRS', 'STUDIES', 'OPTICS', 'DRAMA', 'SERMONS'];
const VOLS = ['VOL. I', 'VOL. II', 'VOL. III', 'VOL. IV', 'VOL. V', 'VOL. VI'];

/** Five raised bands, spaced like a hand-bound book, with a small random drift. */
function bandLayout(rand: () => number): number[] {
  const head = 70 + rand() * 20;
  const tail = CELL_H - 60 - rand() * 20;
  const step = (tail - head) / 5;
  return Array.from({ length: 6 }, (_, i) => head + i * step);
}

function ornament(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  // A small four-petal fleuron with a dot in the middle.
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    g.beginPath();
    g.ellipse(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, r * 0.5, r * 0.22, a, 0, Math.PI * 2);
    g.fill();
  }
  g.beginPath();
  g.arc(cx, cy, r * 0.18, 0, Math.PI * 2);
  g.fill();
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    g.beginPath();
    g.arc(cx + dx * r * 1.25, cy + dy * r * 1.25, r * 0.1, 0, Math.PI * 2);
    g.fill();
  }
}

export interface BookTextures {
  spine: THREE.CanvasTexture;
  spineNormal: THREE.CanvasTexture;
  grain: THREE.CanvasTexture;
  pages: THREE.CanvasTexture;
}

export function createBookTextures(): BookTextures {
  const W = CELL_W * VARIANTS;
  const rand = seeded(23);

  // Three layers: shading (leather tone, grain, wear), gilt mask, height (for the normal map).
  const shade = document.createElement('canvas');
  const gilt = document.createElement('canvas');
  const height = document.createElement('canvas');
  for (const c of [shade, gilt, height]) {
    c.width = W;
    c.height = CELL_H;
  }
  const s = context2d(shade);
  const g = context2d(gilt);
  const h = context2d(height);
  s.fillStyle = '#e6e6e6';
  s.fillRect(0, 0, W, CELL_H);
  h.fillStyle = '#000';
  h.fillRect(0, 0, W, CELL_H);
  g.fillStyle = '#fff';
  g.strokeStyle = '#fff';

  for (let v = 0; v < VARIANTS; v++) {
    const x0 = v * CELL_W;
    const wide = v >= 6;
    const bands = bandLayout(rand);

    // Leather grain: many faint blotches at two scales, plus darker mottling.
    for (let i = 0; i < 1400; i++) {
      const dark = rand() < 0.55;
      s.fillStyle = `rgba(${dark ? '30,30,30' : '255,255,255'},${0.025 + rand() * 0.05})`;
      const r = 0.6 + rand() * 2.2;
      s.beginPath();
      s.ellipse(x0 + rand() * CELL_W, rand() * CELL_H, r, r * (0.5 + rand()), rand() * 3, 0, Math.PI * 2);
      s.fill();
    }
    for (let i = 0; i < 18; i++) {
      s.fillStyle = `rgba(20,20,20,${0.03 + rand() * 0.05})`;
      s.beginPath();
      s.ellipse(x0 + rand() * CELL_W, rand() * CELL_H, 10 + rand() * 30, 20 + rand() * 60, 0, 0, Math.PI * 2);
      s.fill();
    }
    // Rubbed, lighter leather at the head and tail where hands pull the book.
    for (const [y, dir] of [[0, 1], [CELL_H, -1]] as const) {
      const grad = s.createLinearGradient(0, y, 0, y + dir * 46);
      grad.addColorStop(0, 'rgba(255,240,220,0.35)');
      grad.addColorStop(1, 'rgba(255,240,220,0)');
      s.fillStyle = grad;
      s.fillRect(x0, Math.min(y, y + dir * 46), CELL_W, 46);
    }

    // Raised bands: height ridges, with a gilt rule on each side of the ridge.
    for (const by of bands.slice(1, 5)) {
      const ridge = h.createLinearGradient(0, by - 9, 0, by + 9);
      ridge.addColorStop(0, 'rgba(255,255,255,0)');
      ridge.addColorStop(0.5, 'rgba(255,255,255,1)');
      ridge.addColorStop(1, 'rgba(255,255,255,0)');
      h.fillStyle = ridge;
      h.fillRect(x0, by - 9, CELL_W, 18);
      g.fillRect(x0 + 6, by - 12, CELL_W - 12, 2);
      g.fillRect(x0 + 6, by + 10, CELL_W - 12, 2);
    }
    // Head and tail fillets and a dotted roll.
    for (const y of [bands[0]! - 30, bands[5]! + 26]) {
      g.fillRect(x0 + 6, y, CELL_W - 12, 2);
      g.fillRect(x0 + 6, y + 5, CELL_W - 12, 1);
      for (let x = x0 + 10; x < x0 + CELL_W - 10; x += 7) g.fillRect(x, y + 10, 3, 3);
    }

    // Compartments between bands: a title label on wide spines, ornaments elsewhere.
    for (let c = 0; c < 5; c++) {
      const top = bands[c]! + 14;
      const bottom = bands[c + 1]! - 14;
      const cy = (top + bottom) / 2;
      const isTitle = wide && c === 1;
      const isVolume = wide && c === 2 && v % 2 === 0;
      if (isTitle || isVolume) {
        // A darker morocco label with gold lettering.
        s.fillStyle = 'rgba(40,20,15,0.55)';
        s.fillRect(x0 + 8, top + 2, CELL_W - 16, bottom - top - 4);
        g.strokeRect(x0 + 10, top + 4, CELL_W - 20, bottom - top - 8);
        g.font = `600 ${isTitle ? 19 : 17}px ${SERIF}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const word = (isTitle ? WORDS[v % WORDS.length] : VOLS[(v * 5) % VOLS.length]) ?? '';
        g.fillText(word, x0 + CELL_W / 2, cy, CELL_W - 30);
      } else if ((c + v) % 2 === 0) {
        ornament(g, x0 + CELL_W / 2, cy, wide ? 16 : 13);
      }
    }
  }

  // Curved spine: brighter along the crown, falling off toward the joints.
  for (let v = 0; v < VARIANTS; v++) {
    const x0 = v * CELL_W;
    const curve = s.createLinearGradient(x0, 0, x0 + CELL_W, 0);
    curve.addColorStop(0, 'rgba(0,0,0,0.45)');
    curve.addColorStop(0.18, 'rgba(0,0,0,0.08)');
    curve.addColorStop(0.45, 'rgba(255,255,255,0.10)');
    curve.addColorStop(0.82, 'rgba(0,0,0,0.10)');
    curve.addColorStop(1, 'rgba(0,0,0,0.5)');
    s.fillStyle = curve;
    s.fillRect(x0, 0, CELL_W, CELL_H);
  }

  // Merge: R = shading, G = gilt, B unused, A opaque (browsers premultiply canvas alpha).
  const sd = s.getImageData(0, 0, W, CELL_H);
  const gd = g.getImageData(0, 0, W, CELL_H);
  const hd = h.getImageData(0, 0, W, CELL_H);
  for (let i = 0; i < sd.data.length; i += 4) {
    sd.data[i + 1] = gd.data[i + 3] ?? 0;
    sd.data[i + 2] = 0;
    sd.data[i + 3] = 255;
  }
  s.putImageData(sd, 0, 0);

  // Normal map from height: the spine's round profile across each cell plus the band ridges and gilt tooling.
  const normal = document.createElement('canvas');
  normal.width = W;
  normal.height = CELL_H;
  const nctx = context2d(normal);
  const nd = nctx.createImageData(W, CELL_H);
  const heightAt = (x: number, y: number) => {
    const cx = (x % CELL_W) / CELL_W;
    const round = Math.sqrt(Math.max(0, 1 - (2 * cx - 1) ** 2)) * 14;
    const i = (y * W + x) * 4;
    const tooled = (gd.data[i + 3] ?? 0) / 255; // gilt is pressed slightly into the leather
    return round + ((hd.data[i] ?? 0) / 255) * 4 - tooled * 0.6;
  };
  for (let y = 0; y < CELL_H; y++) {
    for (let x = 0; x < W; x++) {
      const xl = x % CELL_W === 0 ? x : x - 1;
      const xr = (x + 1) % CELL_W === 0 ? x : x + 1;
      const dx = heightAt(xr, y) - heightAt(xl, y);
      const dy = heightAt(x, Math.min(CELL_H - 1, y + 1)) - heightAt(x, Math.max(0, y - 1));
      // Canvas y runs down; texture v runs up after flipY.
      let nx = -dx;
      let ny = dy;
      let nz = 2;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * W + x) * 4;
      nd.data[i] = (nx * 0.5 + 0.5) * 255;
      nd.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      nd.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      nd.data[i + 3] = 255;
    }
  }
  nctx.putImageData(nd, 0, 0);

  const spine = new THREE.CanvasTexture(shade);
  spine.colorSpace = THREE.NoColorSpace;
  spine.anisotropy = 8;
  const spineNormal = new THREE.CanvasTexture(normal);
  spineNormal.colorSpace = THREE.NoColorSpace;
  spineNormal.anisotropy = 8;

  return { spine, spineNormal, grain: grainTexture(), pages: pagesTexture() };
}

/** Tileable leather grain for the boards (covers). */
function grainTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = context2d(c);
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(0, 0, 256, 256);
  const rand = seeded(5);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(${rand() < 0.55 ? '20,20,20' : '255,255,255'},${0.03 + rand() * 0.06})`;
    const r = 0.5 + rand() * 1.8;
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Top of the book: aged page edges between the two boards. */
function pagesTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = context2d(c);
  ctx.fillStyle = '#A8966F';
  ctx.fillRect(0, 0, 128, 256);
  const rand = seeded(9);
  // Page lines run along the book's depth.
  for (let x = 14; x < 114; x += 1 + rand() * 2) {
    ctx.fillStyle = `rgba(80,60,30,${0.05 + rand() * 0.12})`;
    ctx.fillRect(x, 0, 1, 256);
  }
  // Dust and age, heavier toward the edges.
  const age = ctx.createLinearGradient(0, 0, 128, 0);
  age.addColorStop(0, 'rgba(60,38,16,0.5)');
  age.addColorStop(0.3, 'rgba(70,45,20,0)');
  age.addColorStop(0.7, 'rgba(70,45,20,0)');
  age.addColorStop(1, 'rgba(60,38,16,0.5)');
  ctx.fillStyle = age;
  ctx.fillRect(0, 0, 128, 256);
  // The two boards on each side of the text block.
  ctx.fillStyle = '#3A2416';
  ctx.fillRect(0, 0, 12, 256);
  ctx.fillRect(116, 0, 12, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
