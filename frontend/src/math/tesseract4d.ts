import type { Vec3 } from './vec3';

export interface Vec4 {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface TesseractGeometryData {
  vertices3D: Vec3[];
  innerIndices: number[];
  outerIndices: number[];
  /** Edge pairs [i, j] grouped by inner (0..11), outer (12..23), and 4D w-connectors (24..31). */
  edges: { a: number; b: number; kind: 'inner' | 'outer' | 'w-strut' }[];
}

/** Generates the 16 canonical 4D hypercube vertices (+-0.5, +-0.5, +-0.5, +-0.5). */
export function getTesseractVertices4D(): Vec4[] {
  const verts: Vec4[] = [];
  for (let w = -1; w <= 1; w += 2) {
    for (let z = -1; z <= 1; z += 2) {
      for (let y = -1; y <= 1; y += 2) {
        for (let x = -1; x <= 1; x += 2) {
          verts.push({ x: x * 0.5, y: y * 0.5, z: z * 0.5, w: w * 0.5 });
        }
      }
    }
  }
  return verts;
}

/**
 * Projects a 4D hypercube into 3D space with optional 4D XW/ZW rotation and
 * exact inner-to-outer edge ratio (`innerScale` vs `outerScale`, e.g. 1.0 vs sqrt(2)).
 */
export function buildTesseract3D(
  wAngleDeg: number,
  innerScale: number,
  outerScale: number,
  outerYawDeg: number,
): TesseractGeometryData {
  const verts4 = getTesseractVertices4D();
  const radW = (wAngleDeg * Math.PI) / 180;
  const cosW = Math.cos(radW);
  const sinW = Math.sin(radW);
  const yawRad = (outerYawDeg * Math.PI) / 180;

  const vertices3D: Vec3[] = verts4.map((v) => {
    // Rotate in the 4D XW plane
    const rx = v.x * cosW - v.w * sinW;
    const rw = v.x * sinW + v.w * cosW;

    // Exact 4D perspective factor k / (d - rw) calibrated so:
    //   rw = -0.5 -> innerScale, rw = +0.5 -> outerScale
    let scale = innerScale;
    const diff = outerScale - innerScale;
    if (Math.abs(diff) > 1e-6) {
      const d = (outerScale + innerScale) / (2 * diff);
      const k = innerScale * (d + 0.5);
      const denom = d - rw;
      scale = Math.abs(denom) > 1e-4 ? k / denom : outerScale * 4;
    }

    const t = rw + 0.5;
    const yaw = yawRad * t;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);

    const sx = rx * scale;
    const syVal = v.y * scale;
    const sz = v.z * scale;
    return {
      x: sx * cy + sz * sy,
      y: syVal,
      z: -sx * sy + sz * cy,
    };
  });

  const edges: { a: number; b: number; kind: 'inner' | 'outer' | 'w-strut' }[] = [];
  for (let i = 0; i < 16; i++) {
    for (let bit = 0; bit < 4; bit++) {
      const j = i ^ (1 << bit);
      if (i < j) {
        let kind: 'inner' | 'outer' | 'w-strut' = 'w-strut';
        if (bit < 3) {
          kind = i < 8 && j < 8 ? 'inner' : 'outer';
        }
        edges.push({ a: i, b: j, kind });
      }
    }
  }

  return {
    vertices3D,
    innerIndices: [0, 1, 2, 3, 4, 5, 6, 7],
    outerIndices: [8, 9, 10, 11, 12, 13, 14, 15],
    edges,
  };
}

const CHALDEAN_MAP: Record<string, number> = {
  A: 1, I: 1, J: 1, Q: 1, Y: 1,
  B: 2, K: 2, R: 2,
  C: 3, G: 3, L: 3, S: 3,
  D: 4, M: 4, T: 4,
  E: 5, H: 5, N: 5, X: 5,
  U: 6, V: 6, W: 6,
  O: 7, Z: 7,
  F: 8, P: 8,
};

const PERIODIC_FIRST_8: Record<number, { symbol: string; name: string; mass: number }> = {
  1: { symbol: 'H', name: 'Hydrogen', mass: 1.008 },
  2: { symbol: 'He', name: 'Helium', mass: 4.0026 },
  3: { symbol: 'Li', name: 'Lithium', mass: 6.94 },
  4: { symbol: 'Be', name: 'Beryllium', mass: 9.0122 },
  5: { symbol: 'B', name: 'Boron', mass: 10.81 },
  6: { symbol: 'C', name: 'Carbon', mass: 12.011 },
  7: { symbol: 'N', name: 'Nitrogen', mass: 14.007 },
  8: { symbol: 'O', name: 'Oxygen', mass: 15.999 },
};

export interface AlchemologyLetterEntry {
  char: string;
  chaldean: number;
  symbol: string;
  element: string;
  mass: number;
}

export interface AlchemologyResult {
  entries: AlchemologyLetterEntry[];
  chaldeanSum: number;
  atomicMassTotal: number;
}

/**
 * Evaluates Chaldean phonetic numerology (1..8) paired with the first eight elements
 * of the Periodic Table as described in the Alchemologia framework.
 */
export function evaluateAlchemology(input: string): AlchemologyResult {
  const entries: AlchemologyLetterEntry[] = [];
  let chaldeanSum = 0;
  let atomicMassTotal = 0;

  for (const raw of input.toUpperCase()) {
    let val = CHALDEAN_MAP[raw];
    if (!val && raw >= '1' && raw <= '8') {
      val = Number(raw);
    } else if (!val && raw === '9') {
      val = 1;
    }
    if (!val) continue;
    const elem = PERIODIC_FIRST_8[val];
    chaldeanSum += val;
    atomicMassTotal += elem.mass;
    entries.push({
      char: raw,
      chaldean: val,
      symbol: elem.symbol,
      element: elem.name,
      mass: elem.mass,
    });
  }

  return { entries, chaldeanSum, atomicMassTotal };
}
