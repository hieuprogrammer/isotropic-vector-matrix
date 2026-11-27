import type { Vec3 } from './vec3';

export interface TriVecaSphereSpec {
  id: 'D13' | 'D14' | 'D15';
  center: Vec3;
  color: string;
}

export interface TriVecaCoreMeshData {
  /** Flat triangle positions [x,y,z, ...] for the exact 3-sphere intersection solid. */
  positions: number[];
  /** Ridge loop points along z = 0 marking the 2D convex spherical triangle perimeter. */
  ridgeLoop: Vec3[];
  /** Three mutually orthogonal 90-deg axes (unit length) projecting 120 deg apart in XY. */
  orthoAxes: readonly [Vec3, Vec3, Vec3];
}

/**
 * Computes the three upright Tri-Veca sphere centers in the XY plane
 * (Top = D13 Cyan, Bottom-Right = D14 Gold, Bottom-Left = D15 Violet)
 * with pairwise center-to-center distance equal to `sphereR`.
 */
export function getTriVecaSpheres(sphereR: number): TriVecaSphereSpec[] {
  const offsetR = sphereR / Math.sqrt(3);
  return [
    {
      id: 'D13',
      center: { x: 0, y: offsetR, z: 0 },
      color: '#38bdf8',
    },
    {
      id: 'D14',
      center: {
        x: Math.cos(-Math.PI / 6) * offsetR,
        y: Math.sin(-Math.PI / 6) * offsetR,
        z: 0,
      },
      color: '#fbbf24',
    },
    {
      id: 'D15',
      center: {
        x: Math.cos((-5 * Math.PI) / 6) * offsetR,
        y: Math.sin((-5 * Math.PI) / 6) * offsetR,
        z: 0,
      },
      color: '#c084fc',
    },
  ];
}

/**
 * Returns the maximum 2D radius `rho_max(phi)` in the z = 0 plane that lies
 * simultaneously inside all three Tri-Veca disks of radius `sphereR`.
 */
export function triVecaBoundaryRadius(
  phi: number,
  sphereR: number,
  centers: readonly Vec3[],
): number {
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);
  let minRho = Infinity;

  for (const c of centers) {
    const b = c.x * cosP + c.y * sinP;
    const cLenSq = c.x * c.x + c.y * c.y;
    const disc = b * b + sphereR * sphereR - cLenSq;
    const rho = b + Math.sqrt(Math.max(0, disc));
    minRho = Math.min(minRho, rho);
  }
  return Math.max(0, minRho);
}

/**
 * Computes the exact 3D height `z >= 0` of the 3-sphere intersection solid at `(x, y)`.
 */
export function triVecaHeightAt(
  x: number,
  y: number,
  sphereR: number,
  centers: readonly Vec3[],
): number {
  let maxDistSq = 0;
  for (const c of centers) {
    const dx = x - c.x;
    const dy = y - c.y;
    maxDistSq = Math.max(maxDistSq, dx * dx + dy * dy);
  }
  const rem = sphereR * sphereR - maxDistSq;
  return rem > 0 ? Math.sqrt(rem) : 0;
}

/**
 * Builds the exact 3D biconvex tri-lobed solid formed by the intersection of the
 * three Tri-Veca spheres, plus the three 90-degree orthogonal axes aligned so their
 * XY projection splits symmetrically at 120-degree angles (top, down-right, down-left).
 */
export function buildTriVecaIntersectionCore(
  sphereR: number,
  angularSteps = 72,
  radialSteps = 14,
): TriVecaCoreMeshData {
  const specs = getTriVecaSpheres(sphereR);
  const centers = specs.map((s) => s.center);

  const ringGrid: Vec3[][] = [];
  const ridgeLoop: Vec3[] = [];

  for (let rIdx = 0; rIdx <= radialSteps; rIdx++) {
    const u = rIdx / radialSteps;
    const ring: Vec3[] = [];
    for (let aIdx = 0; aIdx <= angularSteps; aIdx++) {
      const phi = (aIdx / angularSteps) * Math.PI * 2;
      const rho = u * triVecaBoundaryRadius(phi, sphereR, centers);
      const x = rho * Math.cos(phi);
      const y = rho * Math.sin(phi);
      const z = rIdx === radialSteps ? 0 : triVecaHeightAt(x, y, sphereR, centers);
      const pt = { x, y, z };
      ring.push(pt);
      if (rIdx === radialSteps) {
        ridgeLoop.push({ x, y, z: 0 });
      }
    }
    ringGrid.push(ring);
  }

  const positions: number[] = [];
  const pushTri = (a: Vec3, b: Vec3, c: Vec3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let rIdx = 0; rIdx < radialSteps; rIdx++) {
    for (let aIdx = 0; aIdx < angularSteps; aIdx++) {
      const p00 = ringGrid[rIdx][aIdx];
      const p10 = ringGrid[rIdx + 1][aIdx];
      const p01 = ringGrid[rIdx][aIdx + 1];
      const p11 = ringGrid[rIdx + 1][aIdx + 1];

      // Upper dome (z >= 0, outward +Z)
      pushTri(p00, p10, p11);
      pushTri(p00, p11, p01);

      // Lower dome (z <= 0, outward -Z)
      const q00 = { x: p00.x, y: p00.y, z: -p00.z };
      const q10 = { x: p10.x, y: p10.y, z: -p10.z };
      const q01 = { x: p01.x, y: p01.y, z: -p01.z };
      const q11 = { x: p11.x, y: p11.y, z: -p11.z };
      pushTri(q00, q11, q10);
      pushTri(q00, q01, q11);
    }
  }

  // Orthonormal 90-degree triad whose (1,1,1) body diagonal points toward +Z
  // and whose 2D XY projections lie at +90 deg (up), -30 deg (down-right), -150 deg (down-left)
  const sq23 = Math.sqrt(2 / 3);
  const sq13 = Math.sqrt(1 / 3);
  const sq12 = Math.sqrt(1 / 2);
  const sq16 = Math.sqrt(1 / 6);

  const orthoAxes: readonly [Vec3, Vec3, Vec3] = [
    { x: 0, y: sq23, z: sq13 },
    { x: sq12, y: -sq16, z: sq13 },
    { x: -sq12, y: -sq16, z: sq13 },
  ];

  return { positions, ridgeLoop, orthoAxes };
}
