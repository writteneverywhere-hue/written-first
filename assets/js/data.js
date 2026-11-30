/* =========================================================
   Product data shared by the 3D scenes and the shop.
   Thread colours and sock bases come from the client's mockups;
   the size range comes from the packaging (UK 6–11 / EUR 39–46).
   Prices are placeholders.
   ========================================================= */
export const THREADS = {
  'royal-blue':    { name: 'Royal Blue',          hex: '#2342d4' },
  'black':         { name: 'Black',               hex: '#17171a' },
  'emerald':       { name: 'Emerald Green',       hex: '#1d7a45' },
  'red':           { name: 'Red',                 hex: '#b5162f' },
  'deep-sapphire': { name: 'Deep Sapphire',       hex: '#2236a8' },
  'gun-metallic':  { name: 'Gun Metallic',        hex: '#7a7c82' },
  'classic-white': { name: 'Classic White',       hex: '#f1f1f1' },
  'custom':        { name: 'Custom Colour Match', hex: '#86a397' }
};
export const THREAD_ORDER = ['royal-blue', 'emerald', 'red', 'deep-sapphire', 'gun-metallic', 'classic-white', 'black', 'custom'];

export const SOCK_BASES = {
  white: { name: 'White', base: '#f2f2ef', ink: '#121214', sheen: '#ffffff', threads: ['royal-blue', 'black', 'emerald', 'red'] },
  black: { name: 'Black', base: '#1b1b1e', ink: '#f2f2ef', sheen: '#5d5d66', threads: ['classic-white', 'red', 'deep-sapphire', 'gun-metallic', 'custom'] }
};
export const SOCK_SIZE = 'UK 6–11 · EUR 39–46';

// real photos available for each sock combination
const SINGLES = new Set(['white/royal-blue', 'white/red', 'white/black', 'white/emerald', 'black/gun-metallic']);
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
