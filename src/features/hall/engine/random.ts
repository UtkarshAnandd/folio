/** Deterministic pseudo-random numbers, so the hall looks the same on every visit. */
export function seeded(seed: number): () => number {
  let s = Math.max(1, Math.floor(Math.abs(seed)) % 2147483646);
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** A stable numeric seed from a string id. */
export function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) % 2147483646 || 1;
}

export function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  return ctx;
}
