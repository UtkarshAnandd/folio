/** Cloth and leather tones that read as real book spines under warm light. */
export const SPINE_PALETTE = [
  '#5C1E18', // oxblood
  '#3F2619', // snuff
  '#6E3E24', // tan
  '#253A2C', // bottle green
  '#4A4428', // olive
  '#7A3324', // red brown
  '#232B3B', // faded navy
  '#54321E', // chestnut
  '#8C5E33', // light tan
  '#2F4537', // moss
  '#6F5732', // mustard
  '#2A2521', // near black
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
