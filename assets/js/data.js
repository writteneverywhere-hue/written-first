/* =========================================================
   Product data shared by the 3D scenes and the shop.
   Thread colours and sock bases come from the client's mockups;
   the size range comes from the packaging (UK 6–11 / EUR 39–46).
   Prices are placeholders.
   ========================================================= */
export const THREADS = {
  'royal-blue':    { name: 'Royal Blue',          hex: '#2342d4' },
  'black':         { name: 'Black',               hex: '#17171a' },
  'emerald':       { name: 'Emerald Green',       hex: '#0b6b47' },   // deep jewel emerald, sampled from the real thread
  'red':           { name: 'Red',                 hex: '#b5162f' },
  'deep-sapphire': { name: 'Deep Sapphire',       hex: '#2236a8' },
  'gun-metallic':  { name: 'Gun Metallic',        hex: '#7a7c82' },
  'classic-white': { name: 'Classic White',       hex: '#f1f1f1' },
  'custom':        { name: 'Custom Colour Match', hex: '#86a397' }
};
/* Site theme: the one accent everything is built around. ?theme=emerald|maroon|green previews the options. */
const THEMES = {
  blue:    { name: 'White + Royal Blue', accent: '#2a48ff', dark: '#1f3fd1', rgb: '42, 72, 255',  thread: 'royal-blue', gem: '#3352ff' },
  emerald: { name: 'White + Emerald',    accent: '#0b6b47', dark: '#07533a', rgb: '11, 107, 71',  thread: 'emerald',    gem: '#12916a' },
  // thread = the sock's default diamond: a real product thread (black where none matches the accent)
  maroon:  { name: 'White + Maroon',     accent: '#7a1f33', dark: '#5d1626', rgb: '122, 31, 51',  thread: 'black',      gem: '#861b33' },
  green:   { name: 'White + Green',      accent: '#3a9a35', dark: '#2d7a29', rgb: '58, 154, 53',  thread: 'black',      gem: '#3fae3a' }
};
export const THEME_NAME = (() => { try { const t = new URLSearchParams(location.search).get('theme'); return THEMES[t] ? t : 'emerald'; } catch (e) { return 'emerald'; } })();   // white + emerald is the brand theme; ?theme= previews the others
export const THEME = THEMES[THEME_NAME];
(() => {   // apply the accent before anything paints
  if (typeof document === 'undefined' || THEME_NAME === 'emerald') return;   // (the stylesheet's defaults are emerald)
  const r = document.documentElement; r.dataset.theme = THEME_NAME;
  r.style.setProperty('--blue', THEME.accent); r.style.setProperty('--blue-d', THEME.dark); r.style.setProperty('--accent-rgb', THEME.rgb);
})();

export const THREAD_ORDER = ['royal-blue', 'emerald', 'red', 'deep-sapphire', 'gun-metallic', 'classic-white', 'black', 'custom'];

export const SOCK_BASES = {
  white: { name: 'White', base: '#f2f2ef', ink: '#121214', sheen: '#ffffff', threads: ['emerald', 'royal-blue', 'black', 'red'] },
  black: { name: 'Black', base: '#1b1b1e', ink: '#f2f2ef', sheen: '#5d5d66', threads: ['classic-white', 'red', 'deep-sapphire', 'gun-metallic', 'custom'] }
};
export const SOCK_SIZE = 'UK 6–11 · EUR 39–46';

// real photos available for each sock combination (the black single-sock mockups other than
// Gun Metallic are the client's mockup with only the diamond recoloured: tools/recolour_black_singles.py)
const SINGLES = new Set(['white/royal-blue', 'white/red', 'white/black', 'white/emerald',
  'black/gun-metallic', 'black/classic-white', 'black/red', 'black/deep-sapphire', 'black/custom']);
export const sockImages = (base, thread) => ({
  flat: `assets/img/socks/flat-${base}-${thread}.webp`,
  full: `assets/img/socks/full-${base}-${thread}.webp`,
  thread: `assets/img/socks/thread-${base}-${thread}.webp`,
  emb: `assets/img/socks/emb-${base}-${thread}.webp`,
  single: SINGLES.has(`${base}/${thread}`) ? `assets/img/socks/single-${base}-${thread}.webp` : null
});
// one close-up photo per thread colour (the clearest one we have)
export const THREAD_PHOTO = {
  'royal-blue': 'white', 'black': 'white', 'emerald': 'white', 'red': 'black',
  'deep-sapphire': 'black', 'gun-metallic': 'black', 'classic-white': 'black', 'custom': 'black'
};
