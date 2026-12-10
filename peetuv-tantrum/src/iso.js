// Izometrická projekce. Světové jednotky = dlaždice, izo jednotky = pixely před zoomem.
export const TILE_W = 54;
export const TILE_H = 27;

export function worldToIso(wx, wy) {
  return { x: (wx - wy) * (TILE_W / 2), y: (wx + wy) * (TILE_H / 2) };
}

export function isoToWorld(ix, iy) {
  const a = ix / (TILE_W / 2);
  const b = iy / (TILE_H / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

// Úhel směru (ve světě) po promítnutí do roviny podlahy roztažené na kruh (scale(1, 0.5)).
export function isoAngle(fx, fy) {
  return Math.atan2((fx + fy) * TILE_W / 2, (fx - fy) * TILE_W / 2);
}

// Poloměr ve světových jednotkách -> poloměr kruhu v rovině scale(1, 0.5)
export const ISO_RADIUS = (TILE_W / 2) * Math.SQRT2;
