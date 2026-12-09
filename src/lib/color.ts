/** Cloth and leather tones that read as real book spines under warm light. */
export const SPINE_PALETTE = [
  '#7a2e2e', // oxblood
  '#2f4a3a', // bottle green
  '#253a5e', // navy
  '#8a5a2b', // tan leather
  '#4b3b5c', // plum
  '#a0522d', // sienna
  '#3d5560', // slate teal
  '#6b6b3a', // olive
  '#1f2d2b', // near black green
  '#9c7a3c', // mustard
  '#5a3825', // chocolate
  '#36454f', // charcoal
] as const;

/** Deterministic spine colour for a book id (a hex digest). */
export function spineColorFor(id: string): string {
  const n = Number.parseInt(id.slice(0, 8), 16);
  const index = Number.isNaN(n) ? 0 : n % SPINE_PALETTE.length;
  return SPINE_PALETTE[index] ?? SPINE_PALETTE[0];
}

/** Relative luminance check used to pick light or dark spine text. */
export function isDark(hex: string): boolean {
  const v = hex.replace('#', '');
  const r = Number.parseInt(v.slice(0, 2), 16);
  const g = Number.parseInt(v.slice(2, 4), 16);
  const b = Number.parseInt(v.slice(4, 6), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 140;
}
