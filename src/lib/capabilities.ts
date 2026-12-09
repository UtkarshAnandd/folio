let webgl: boolean | undefined;

export function supportsWebGL(): boolean {
  if (webgl !== undefined) return webgl;
  try {
    const canvas = document.createElement('canvas');
    webgl = Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    webgl = false;
  }
  return webgl;
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** localStorage can throw (private mode, disabled storage); preferences are a convenience only. */
export const prefs = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(`folio:${key}`);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(`folio:${key}`, value);
    } catch {
      /* ignore */
    }
  },
};
