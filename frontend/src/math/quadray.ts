import type { Vec3 } from './vec3';

/**
 * Quadray coordinates (a, b, c, d) in Buckminster Fuller's 4-axis tetrahedral frame.
 * Every point in 3D space has a unique normalized representation where all four
 * components are >= 0 and at least one component equals 0.
 */
export interface Quadray {
  a: number;
  b: number;
  c: number;
  d: number;
}

const INV_2SQRT2 = 1 / (2 * Math.SQRT2);
const INV_SQRT2 = 1 / Math.SQRT2;

/**
 * Four tetrahedral basis rays pointing from the origin to the vertices of a
 * regular tetrahedron such that every FCC/IVM nearest-neighbor vector
 * (permutations of (2, 1, 1, 0)) has exact Euclidean length 1.0.
 */
export const QUADRAY_BASIS: readonly [Vec3, Vec3, Vec3, Vec3] = [
  { x: INV_2SQRT2, y: INV_2SQRT2, z: INV_2SQRT2 },
  { x: INV_2SQRT2, y: -INV_2SQRT2, z: -INV_2SQRT2 },
  { x: -INV_2SQRT2, y: INV_2SQRT2, z: -INV_2SQRT2 },
  { x: -INV_2SQRT2, y: -INV_2SQRT2, z: INV_2SQRT2 },
];

/** Creates a normalized Quadray coordinate. */
export function quadray(a: number, b: number, c: number, d: number): Quadray {
  return normalizeQuadray({ a, b, c, d });
}

/** Subtracts the minimum component so all four components are >= 0 and >=1 is 0. */
export function normalizeQuadray(q: Quadray): Quadray {
  const m = Math.min(q.a, q.b, q.c, q.d);
  return {
    a: cleanZero(q.a - m),
    b: cleanZero(q.b - m),
    c: cleanZero(q.c - m),
    d: cleanZero(q.d - m),
  };
}

/** Converts Quadray (a, b, c, d) coordinates to 3D Cartesian (x, y, z) coordinates. */
export function quadrayToCartesian(q: Quadray): Vec3 {
  return {
    x: (q.a + q.b - q.c - q.d) * INV_2SQRT2,
    y: (q.a - q.b + q.c - q.d) * INV_2SQRT2,
    z: (q.a - q.b - q.c + q.d) * INV_2SQRT2,
  };
}

/** Converts 3D Cartesian (x, y, z) coordinates to normalized Quadray (a, b, c, d). */
export function cartesianToQuadray(v: Vec3): Quadray {
  const ua = (v.x + v.y + v.z) * INV_SQRT2;
  const ub = (v.x - v.y - v.z) * INV_SQRT2;
  const uc = (-v.x + v.y - v.z) * INV_SQRT2;
  const ud = (-v.x - v.y + v.z) * INV_SQRT2;
  return normalizeQuadray({ a: ua, b: ub, c: uc, d: ud });
}

/**
 * Returns the 12 unit-length IVM neighbor offsets in Quadray coordinates
 * (all permutations of (2, 1, 1, 0)).
 */
export const QUADRAY_NEIGHBORS: readonly Quadray[] = [
  { a: 2, b: 1, c: 1, d: 0 },
  { a: 2, b: 1, c: 0, d: 1 },
  { a: 2, b: 0, c: 1, d: 1 },
  { a: 1, b: 2, c: 1, d: 0 },
  { a: 1, b: 2, c: 0, d: 1 },
  { a: 0, b: 2, c: 1, d: 1 },
  { a: 1, b: 1, c: 2, d: 0 },
  { a: 1, b: 0, c: 2, d: 1 },
  { a: 0, b: 1, c: 2, d: 1 },
  { a: 1, b: 1, c: 0, d: 2 },
  { a: 1, b: 0, c: 1, d: 2 },
  { a: 0, b: 1, c: 1, d: 2 },
];

/** Formats a Quadray coordinate as a concise string, snapping near-integers. */
export function formatQuadray(q: Quadray): string {
  const fmt = (n: number) => {
    const rounded = Math.round(n);
    return Math.abs(n - rounded) < 1e-6 ? String(rounded) : n.toFixed(2);
  };
  return `(${fmt(q.a)}, ${fmt(q.b)}, ${fmt(q.c)}, ${fmt(q.d)})`;
}

function cleanZero(n: number): number {
  return Math.abs(n) < 1e-12 ? 0 : n;
}
