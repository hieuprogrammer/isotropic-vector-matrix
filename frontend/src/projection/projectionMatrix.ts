import type { ProjectionMode } from '../ivm/types';
import {
  invert,
  multiply,
  rotationX,
  rotationY,
  scaling,
  transformDirection,
  transformPoint,
  translation,
} from '../math/mat4';
import type { Mat4 } from '../math/mat4';
import { QUADRAY_BASIS } from '../math/quadray';
import type { Vec2, Vec3 } from '../math/vec3';

export interface ProjectionParams {
  mode: ProjectionMode;
  /** Pitch angle around horizontal X axis in degrees (alpha in SO #44498366). */
  alphaDeg: number;
  /** Yaw angle around vertical Y axis in degrees (beta in SO #44498366). */
  betaDeg: number;
  zoom: number;
  panX: number;
  panY: number;
}

/** Exact true isometric pitch: arcsin(1 / sqrt(3)) ~= 35.26438968 deg. */
export const TRUE_ISOMETRIC_ALPHA_DEG = (Math.asin(1 / Math.sqrt(3)) * 180) / Math.PI;
export const TRUE_ISOMETRIC_BETA_DEG = 45;

/**
 * Classic 2:1 dimetric game isometric pitch: sin(alpha) = 0.5 -> alpha = 30 deg,
 * which yields an exact 2:1 screen slope (screen angle arctan(0.5) ~= 26.565 deg).
 */
export const DIMETRIC_2_1_ALPHA_DEG = 30;
export const DIMETRIC_2_1_BETA_DEG = 45;

const DEG_TO_RAD = Math.PI / 180;

/** Returns canonical angles for a named projection mode, or null for free/custom. */
export function getPresetAngles(
  mode: ProjectionMode,
): { alphaDeg: number; betaDeg: number } | null {
  switch (mode) {
    case 'true-isometric':
      return { alphaDeg: TRUE_ISOMETRIC_ALPHA_DEG, betaDeg: TRUE_ISOMETRIC_BETA_DEG };
    case 'dimetric-2-1':
      return { alphaDeg: DIMETRIC_2_1_ALPHA_DEG, betaDeg: DIMETRIC_2_1_BETA_DEG };
    default:
      return null;
  }
}

/**
 * Composes the 4x4 orthographic view-projection matrix following Stack Overflow #44498366:
 *   M = Scale(zoom) * Translate(panX, panY, 0) * Rx(alpha) * Ry(beta)
 *
 * Rotating first around Y (yaw beta) and then around X (pitch alpha) transforms
 * world coordinates into view/screen space where X is right, Y is up, and Z is depth.
 */
export function composeProjectionMatrix(params: ProjectionParams): Mat4 {
  const rx = rotationX(params.alphaDeg * DEG_TO_RAD);
  const ry = rotationY(params.betaDeg * DEG_TO_RAD);
  const rot = multiply(rx, ry);
  const pan = translation(params.panX, params.panY, 0);
  const zoom = scaling(params.zoom, params.zoom, 1);
  return multiply(zoom, multiply(pan, rot));
}

/** Projects a 3D world point through the composed matrix into (x, y, depth). */
export function projectPoint(matrix: Mat4, worldPos: Vec3): Vec3 {
  return transformPoint(matrix, worldPos);
}

/**
 * Unprojects a 2D projected point `(projX, projY)` back onto the horizontal world
 * plane `y = planeY` using the exact inverse matrix `M^-1` (ray along view-Z).
 */
export function unprojectToHorizontalPlane(
  matrix: Mat4,
  projX: number,
  projY: number,
  planeY = 0,
): Vec3 | null {
  const inv = invert(matrix);
  if (!inv) return null;

  const p0 = transformPoint(inv, { x: projX, y: projY, z: 0 });
  const p1 = transformPoint(inv, { x: projX, y: projY, z: 1 });
  const dy = p1.y - p0.y;
  if (Math.abs(dy) < 1e-9) return null;

  const t = (planeY - p0.y) / dy;
  return {
    x: p0.x + (p1.x - p0.x) * t,
    y: planeY,
    z: p0.z + (p1.z - p0.z) * t,
  };
}

export interface ProjectedBasis {
  label: string;
  color: string;
  v: Vec2;
  depth: number;
}

/**
 * Computes the 2D projected directions of the Cartesian unit axes (X, Y, Z)
 * and the four Quadray tetrahedral axes (A, B, C, D) for the 2D Matrix HUD.
 */
export function getProjectedBasisVectors(
  alphaDeg: number,
  betaDeg: number,
): { cartesian: ProjectedBasis[]; quadray: ProjectedBasis[] } {
  const rot = multiply(rotationX(alphaDeg * DEG_TO_RAD), rotationY(betaDeg * DEG_TO_RAD));

  const projectDir = (dir: Vec3) => {
    const t = transformDirection(rot, dir);
    return { v: { x: t.x, y: t.y }, depth: t.z };
  };

  const cartesian: ProjectedBasis[] = [
    { label: 'X', color: '#f87171', ...projectDir({ x: 1, y: 0, z: 0 }) },
    { label: 'Y', color: '#4ade80', ...projectDir({ x: 0, y: 1, z: 0 }) },
    { label: 'Z', color: '#60a5fa', ...projectDir({ x: 0, y: 0, z: 1 }) },
  ];

  // Normalize Quadray basis lengths visually to 1.0 for clear HUD vector comparison
  const qLabels = ['A', 'B', 'C', 'D'];
  const qColors = ['#fbbf24', '#c084fc', '#2dd4bf', '#fb7185'];
  const quadray: ProjectedBasis[] = QUADRAY_BASIS.map((vec, i) => {
    const len = Math.hypot(vec.x, vec.y, vec.z);
    const unit = { x: vec.x / len, y: vec.y / len, z: vec.z / len };
    return { label: qLabels[i], color: qColors[i], ...projectDir(unit) };
  });

  return { cartesian, quadray };
}
