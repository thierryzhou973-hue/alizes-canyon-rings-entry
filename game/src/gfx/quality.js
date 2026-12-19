// Shared quality tier for the renderers: 2 = high, 1 = medium, 0 = low.
// main.js owns the adaptive controller (dynamic resolution + tier changes);
// gfx modules only read Q.tier to skip optional, expensive detail.
export const Q = { tier: 2 };

export function setTier(t) {
  Q.tier = t < 0 ? 0 : t > 2 ? 2 : t;
}