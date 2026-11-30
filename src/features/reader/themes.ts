export type ReaderTheme = 'light' | 'sepia' | 'dark';

interface ThemeSpec {
  label: string;
  background: string;
  chrome: 'light' | 'dark';
  /** Applied to the rendered page. */
  pageFilter: string;
  /** `multiply` lets white paper take the page colour while ink stays dark. */
  blend: 'normal' | 'multiply';
  page: string;
}

export const THEMES: Record<ReaderTheme, ThemeSpec> = {
  light: { label: 'Light', background: '#e8e3da', chrome: 'light', pageFilter: 'none', blend: 'normal', page: '#ffffff' },
  sepia: {
    label: 'Sepia',
    background: '#e3d6bd',
    chrome: 'light',
    pageFilter: 'sepia(0.25)',
    blend: 'multiply',
    page: '#f1e5cb',
  },
  // Inverting and rotating hue keeps images recognisable while turning white pages dark.
  dark: { label: 'Dark', background: '#1b1917', chrome: 'dark', pageFilter: 'invert(0.88) hue-rotate(180deg)', blend: 'normal', page: '#1f1d1b' },
};
