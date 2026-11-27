import { cartesianToQuadray } from '../math/quadray';
import { add, distance, scale, sub } from '../math/vec3';
import type { Vec3 } from '../math/vec3';
import type { IntCoord, IvmCell, IvmNode, IvmPreset, IvmStrut, IvmStructure } from './types';

const INV_SQRT2 = 1 / Math.SQRT2;

/**
 * The 12 isotropic nearest-neighbor offsets in scaled integer FCC coordinates
 * where every node satisfies `(ix + iy + iz) % 2 === 0` and unit edge = 1.0.
 */
export const FCC_INT_OFFSETS: readonly IntCoord[] = [
  { ix: 1, iy: 1, iz: 0 },
  { ix: 1, iy: -1, iz: 0 },
  { ix: -1, iy: 1, iz: 0 },
  { ix: -1, iy: -1, iz: 0 },
  { ix: 1, iy: 0, iz: 1 },
  { ix: 1, iy: 0, iz: -1 },
  { ix: -1, iy: 0, iz: 1 },
  { ix: -1, iy: 0, iz: -1 },
  { ix: 0, iy: 1, iz: 1 },
  { ix: 0, iy: 1, iz: -1 },
  { ix: 0, iy: -1, iz: 1 },
  { ix: 0, iy: -1, iz: -1 },
];

/** Canonical string key for an integer FCC grid point. */
export function gridKey(ix: number, iy: number, iz: number): string {
  return `${ix},${iy},${iz}`;
}

/** Parses a gridKey back into integer coordinates. */
export function parseGridKey(key: string): IntCoord {
  const [ix, iy, iz] = key.split(',').map(Number);
  return { ix, iy, iz };
}

/** Returns true if `(ix, iy, iz)` is a valid even-parity FCC lattice point. */
export function isEvenFcc(ix: number, iy: number, iz: number): boolean {
  return (((ix + iy + iz) % 2) + 2) % 2 === 0;
}

/** Converts integer FCC grid coordinates to Cartesian 3D with unit edge = 1.0. */
export function fccToCartesian(ix: number, iy: number, iz: number): Vec3 {
  return { x: ix * INV_SQRT2, y: iy * INV_SQRT2, z: iz * INV_SQRT2 };
}

/** Builds an IvmNode from an integer FCC coordinate. */
export function createNode(ix: number, iy: number, iz: number, isCore = false): IvmNode {
  const position = fccToCartesian(ix, iy, iz);
  return {
    id: gridKey(ix, iy, iz),
    grid: { ix, iy, iz },
    position,
    quadray: cartesianToQuadray(position),
    isCore,
  };
}

/**
 * Generates an IVM preset structure at the requested frequency (1..6).
 */
export function generatePreset(preset: IvmPreset, frequency: number): IvmStructure {
  const freq = Math.max(1, Math.min(6, Math.round(frequency)));
  const coords = new Map<string, IntCoord>();
  const coreKeys = new Set<string>();

  const put = (ix: number, iy: number, iz: number, isCore = false) => {
    if (!isEvenFcc(ix, iy, iz)) return;
    const k = gridKey(ix, iy, iz);
    coords.set(k, { ix, iy, iz });
    if (isCore) coreKeys.add(k);
  };

  switch (preset) {
    case 'vector-equilibrium': {
      put(0, 0, 0, true);
      for (const d of FCC_INT_OFFSETS) {
        put(d.ix, d.iy, d.iz);
      }
      // For frequency > 1, add concentric cuboctahedral shells
      for (let r = 2; r <= freq; r++) {
        for (let ix = -2 * r; ix <= 2 * r; ix++) {
          for (let iy = -2 * r; iy <= 2 * r; iy++) {
            for (let iz = -2 * r; iz <= 2 * r; iz++) {
              if (!isEvenFcc(ix, iy, iz)) continue;
              const l1 = Math.abs(ix) + Math.abs(iy) + Math.abs(iz);
              const linf = Math.max(Math.abs(ix), Math.abs(iy), Math.abs(iz));
              if (l1 <= 2 * r && linf <= r) {
                put(ix, iy, iz, ix === 0 && iy === 0 && iz === 0);
              }
            }
          }
        }
      }
      break;
    }

    case 'stella-octangula': {
      // Central octahedron around odd-parity point (1, 0, 0) plus all 8 adjacent tetrahedra
      const cx = 1, cy = 0, cz = 0;
      for (let x = cx - 1; x <= cx + 1; x++) {
        for (let y = cy - 1; y <= cy + 1; y++) {
          for (let z = cz - 1; z <= cz + 1; z++) {
            put(x, y, z, Math.abs(x - cx) + Math.abs(y - cy) + Math.abs(z - cz) === 1);
          }
        }
      }
      break;
    }

    case 'octad-dual-cube':
    case 'tri-veca-matrix':
    case 'matter-antimatter':
    case 'gyro-bipyramid': {
      // Centered cubic IVM core in [-1, 1]^3 (13 core Vector Equilibrium spheres +
      // 8 outer cube corners) paired with Octad, Tri-Veca 6|6|6, or Matter/Anti-Matter overlays
      for (let ix = -1; ix <= 1; ix++) {
        for (let iy = -1; iy <= 1; iy++) {
          for (let iz = -1; iz <= 1; iz++) {
            put(ix, iy, iz, ix === 0 && iy === 0 && iz === 0);
          }
        }
      }
      break;
    }

    case 'tetrahedron': {
      for (let ix = 0; ix <= freq; ix++) {
        for (let iy = 0; iy <= freq; iy++) {
          for (let iz = 0; iz <= freq; iz++) {
            if (!isEvenFcc(ix, iy, iz)) continue;
            if (
              ix + iy + iz <= 2 * freq &&
              iy + iz >= ix &&
              ix + iz >= iy &&
              ix + iy >= iz
            ) {
              put(ix, iy, iz, ix === 0 && iy === 0 && iz === 0);
            }
          }
        }
      }
      break;
    }

    case 'octahedron': {
      // Frequency 1 -> centered at (1,0,0); Frequency N -> L1 ball around center
      const ox = freq % 2 === 1 ? 1 : 0;
      for (let ix = ox - freq; ix <= ox + freq; ix++) {
        for (let iy = -freq; iy <= freq; iy++) {
          for (let iz = -freq; iz <= freq; iz++) {
            if (!isEvenFcc(ix, iy, iz)) continue;
            if (Math.abs(ix - ox) + Math.abs(iy) + Math.abs(iz) <= freq) {
              put(ix, iy, iz, ix === 0 && iy === 0 && iz === 0);
            }
          }
        }
      }
      break;
    }

    case 'star-matrix-64': {
      // Exactly 64 unit cubes in [-2, 2]^3 -> 64 space-filling regular tetrahedra
      // clustered symmetrically around the central Vector Equilibrium at (0,0,0).
      for (let ix = -2; ix <= 2; ix++) {
        for (let iy = -2; iy <= 2; iy++) {
          for (let iz = -2; iz <= 2; iz++) {
            put(ix, iy, iz, ix === 0 && iy === 0 && iz === 0);
          }
        }
      }
      break;
    }

    case 'octet-truss': {
      const half = freq;
      for (let ix = -half; ix <= half; ix++) {
        for (let iy = -half; iy <= half; iy++) {
          for (let iz = -half; iz <= half; iz++) {
            put(ix, iy, iz, ix === 0 && iy === 0 && iz === 0);
          }
        }
      }
      break;
    }
  }

  return buildStructureFromCoords([...coords.values()], coreKeys);
}

/**
 * Given a set of FCC integer coordinates, reconstructs all nodes, 12-way isotropic
 * unit struts, and complete regular tetrahedra & octahedra cells whose vertices all
 * exist in the active node set.
 */
export function buildStructureFromCoords(
  coords: readonly IntCoord[],
  coreKeys: ReadonlySet<string> = new Set(['0,0,0']),
): IvmStructure {
  const nodeMap = new Map<string, IvmNode>();
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (const c of coords) {
    if (!isEvenFcc(c.ix, c.iy, c.iz)) continue;
    const key = gridKey(c.ix, c.iy, c.iz);
    if (nodeMap.has(key)) continue;
    const node = createNode(c.ix, c.iy, c.iz, coreKeys.has(key));
    nodeMap.set(key, node);
    minX = Math.min(minX, node.position.x);
    minY = Math.min(minY, node.position.y);
    minZ = Math.min(minZ, node.position.z);
    maxX = Math.max(maxX, node.position.x);
    maxY = Math.max(maxY, node.position.y);
    maxZ = Math.max(maxZ, node.position.z);
  }

  const nodes = [...nodeMap.values()];
  const struts: IvmStrut[] = [];
  const seenStruts = new Set<string>();

  for (const node of nodes) {
    for (const off of FCC_INT_OFFSETS) {
      const nbKey = gridKey(node.grid.ix + off.ix, node.grid.iy + off.iy, node.grid.iz + off.iz);
      const nb = nodeMap.get(nbKey);
      if (!nb) continue;
      const strutId = node.id < nb.id ? `${node.id}|${nb.id}` : `${nb.id}|${node.id}`;
      if (seenStruts.has(strutId)) continue;
      seenStruts.add(strutId);
      struts.push({
        id: strutId,
        aId: node.id,
        bId: nb.id,
        a: node.position,
        b: nb.position,
        length: distance(node.position, nb.position),
      });
    }
  }

  const cells: IvmCell[] = [];
  const seenCubes = new Set<string>();
  const seenOctaCenters = new Set<string>();

  // 1. Discover regular tetrahedra inside every integer unit cube [cx, cx+1]^3
  for (const node of nodes) {
    const { ix, iy, iz } = node.grid;
    for (let dx = -1; dx <= 0; dx++) {
      for (let dy = -1; dy <= 0; dy++) {
        for (let dz = -1; dz <= 0; dz++) {
          const cx = ix + dx;
          const cy = iy + dy;
          const cz = iz + dz;
          const cubeKey = gridKey(cx, cy, cz);
          if (seenCubes.has(cubeKey)) continue;
          seenCubes.add(cubeKey);

          const tetCoords: IntCoord[] = isEvenFcc(cx, cy, cz)
            ? [
                { ix: cx, iy: cy, iz: cz },
                { ix: cx + 1, iy: cy + 1, iz: cz },
                { ix: cx + 1, iy: cy, iz: cz + 1 },
                { ix: cx, iy: cy + 1, iz: cz + 1 },
              ]
            : [
                { ix: cx + 1, iy: cy, iz: cz },
                { ix: cx, iy: cy + 1, iz: cz },
                { ix: cx, iy: cy, iz: cz + 1 },
                { ix: cx + 1, iy: cy + 1, iz: cz + 1 },
              ];

          const tetNodes = tetCoords.map((p) => nodeMap.get(gridKey(p.ix, p.iy, p.iz)));
          if (tetNodes.every((n): n is IvmNode => Boolean(n))) {
            cells.push(makeTetrahedronCell(`tet:${cubeKey}`, tetNodes));
          }
        }
      }
    }

    // 2. Discover regular octahedra around every adjacent odd-parity center
    const oddNeighbors: IntCoord[] = [
      { ix: ix + 1, iy, iz },
      { ix: ix - 1, iy, iz },
      { ix, iy: iy + 1, iz },
      { ix, iy: iy - 1, iz },
      { ix, iy, iz: iz + 1 },
      { ix, iy, iz: iz - 1 },
    ];
    for (const oc of oddNeighbors) {
      const octKey = gridKey(oc.ix, oc.iy, oc.iz);
      if (seenOctaCenters.has(octKey)) continue;
      seenOctaCenters.add(octKey);

      // Ordered: [+X, -X, +Y, -Y, +Z, -Z]
      const octCoords: IntCoord[] = [
        { ix: oc.ix + 1, iy: oc.iy, iz: oc.iz },
        { ix: oc.ix - 1, iy: oc.iy, iz: oc.iz },
        { ix: oc.ix, iy: oc.iy + 1, iz: oc.iz },
        { ix: oc.ix, iy: oc.iy - 1, iz: oc.iz },
        { ix: oc.ix, iy: oc.iy, iz: oc.iz + 1 },
        { ix: oc.ix, iy: oc.iy, iz: oc.iz - 1 },
      ];
      const octNodes = octCoords.map((p) => nodeMap.get(gridKey(p.ix, p.iy, p.iz)));
      if (octNodes.every((n): n is IvmNode => Boolean(n))) {
        cells.push(makeOctahedronCell(`oct:${octKey}`, octNodes));
      }
    }
  }

  const center: Vec3 =
    nodes.length === 0
      ? { x: 0, y: 0, z: 0 }
      : {
          x: (minX + maxX) * 0.5,
          y: (minY + maxY) * 0.5,
          z: (minZ + maxZ) * 0.5,
        };

  let boundsRadius = 1;
  for (const n of nodes) {
    boundsRadius = Math.max(boundsRadius, distance(n.position, center) + 0.5);
  }

  return { nodes, struts, cells, center, boundsRadius };
}

/**
 * Returns the 4 vertices of a new tetrahedron anchored at `anchor` extending outward
 * along the rough direction `outwardDir` (used by the interactive cell builder).
 */
export function pickTetrahedronExtension(
  anchor: IntCoord,
  outwardDir: Vec3,
  existingKeys: ReadonlySet<string>,
): IntCoord[] {
  let bestScore = -Infinity;
  let bestTet: IntCoord[] = [];

  for (let dx = -1; dx <= 0; dx++) {
    for (let dy = -1; dy <= 0; dy++) {
      for (let dz = -1; dz <= 0; dz++) {
        const cx = anchor.ix + dx;
        const cy = anchor.iy + dy;
        const cz = anchor.iz + dz;
        const tetCoords: IntCoord[] = isEvenFcc(cx, cy, cz)
          ? [
              { ix: cx, iy: cy, iz: cz },
              { ix: cx + 1, iy: cy + 1, iz: cz },
              { ix: cx + 1, iy: cy, iz: cz + 1 },
              { ix: cx, iy: cy + 1, iz: cz + 1 },
            ]
          : [
              { ix: cx + 1, iy: cy, iz: cz },
              { ix: cx, iy: cy + 1, iz: cz },
              { ix: cx, iy: cy, iz: cz + 1 },
              { ix: cx + 1, iy: cy + 1, iz: cz + 1 },
            ];

        const centroid = scale(
          tetCoords.reduce((acc, p) => add(acc, fccToCartesian(p.ix, p.iy, p.iz)), { x: 0, y: 0, z: 0 }),
          0.25,
        );
        const anchorPos = fccToCartesian(anchor.ix, anchor.iy, anchor.iz);
        const dir = sub(centroid, anchorPos);
        const align = dir.x * outwardDir.x + dir.y * outwardDir.y + dir.z * outwardDir.z;
        const missingCount = tetCoords.filter((p) => !existingKeys.has(gridKey(p.ix, p.iy, p.iz))).length;
        // Prefer cells that extend outward and add new geometry
        const score = align * 2 + (missingCount > 0 ? 1 : -2);
        if (score > bestScore) {
          bestScore = score;
          bestTet = tetCoords;
        }
      }
    }
  }

  return bestTet;
}

/**
 * Returns the 6 vertices of a regular octahedron adjacent to `anchor` extending
 * toward `outwardDir`.
 */
export function pickOctahedronExtension(
  anchor: IntCoord,
  outwardDir: Vec3,
  existingKeys: ReadonlySet<string>,
): IntCoord[] {
  const candidates: IntCoord[] = [
    { ix: anchor.ix + 1, iy: anchor.iy, iz: anchor.iz },
    { ix: anchor.ix - 1, iy: anchor.iy, iz: anchor.iz },
    { ix: anchor.ix, iy: anchor.iy + 1, iz: anchor.iz },
    { ix: anchor.ix, iy: anchor.iy - 1, iz: anchor.iz },
    { ix: anchor.ix, iy: anchor.iy, iz: anchor.iz + 1 },
    { ix: anchor.ix, iy: anchor.iy, iz: anchor.iz - 1 },
  ];

  let bestScore = -Infinity;
  let bestOct: IntCoord[] = [];
  const anchorPos = fccToCartesian(anchor.ix, anchor.iy, anchor.iz);

  for (const oc of candidates) {
    const octCoords: IntCoord[] = [
      { ix: oc.ix + 1, iy: oc.iy, iz: oc.iz },
      { ix: oc.ix - 1, iy: oc.iy, iz: oc.iz },
      { ix: oc.ix, iy: oc.iy + 1, iz: oc.iz },
      { ix: oc.ix, iy: oc.iy - 1, iz: oc.iz },
      { ix: oc.ix, iy: oc.iy, iz: oc.iz + 1 },
      { ix: oc.ix, iy: oc.iy, iz: oc.iz - 1 },
    ];
    const centerPos = fccToCartesian(oc.ix, oc.iy, oc.iz);
    const dir = sub(centerPos, anchorPos);
    const align = dir.x * outwardDir.x + dir.y * outwardDir.y + dir.z * outwardDir.z;
    const missingCount = octCoords.filter((p) => !existingKeys.has(gridKey(p.ix, p.iy, p.iz))).length;
    const score = align * 2 + (missingCount > 0 ? 1 : -2);
    if (score > bestScore) {
      bestScore = score;
      bestOct = octCoords;
    }
  }

  return bestOct;
}

function makeTetrahedronCell(id: string, nodes: IvmNode[]): IvmCell {
  const vertices = nodes.map((n) => n.position);
  const centroid = scale(
    vertices.reduce((acc, v) => add(acc, v), { x: 0, y: 0, z: 0 }),
    0.25,
  );
  const rawFaces: [number, number, number][] = [
    [0, 1, 2],
    [0, 1, 3],
    [0, 2, 3],
    [1, 2, 3],
  ];
  return {
    id,
    kind: 'tetrahedron',
    nodeIds: nodes.map((n) => n.id),
    vertices,
    faces: orientFacesOutward(vertices, centroid, rawFaces),
    centroid,
  };
}

function makeOctahedronCell(id: string, nodes: IvmNode[]): IvmCell {
  // Ordered [+X(0), -X(1), +Y(2), -Y(3), +Z(4), -Z(5)]
  const vertices = nodes.map((n) => n.position);
  const centroid = scale(
    vertices.reduce((acc, v) => add(acc, v), { x: 0, y: 0, z: 0 }),
    1 / 6,
  );
  const rawFaces: [number, number, number][] = [
    [0, 2, 4],
    [0, 4, 3],
    [0, 3, 5],
    [0, 5, 2],
    [1, 4, 2],
    [1, 3, 4],
    [1, 5, 3],
    [1, 2, 5],
  ];
  return {
    id,
    kind: 'octahedron',
    nodeIds: nodes.map((n) => n.id),
    vertices,
    faces: orientFacesOutward(vertices, centroid, rawFaces),
    centroid,
  };
}

function orientFacesOutward(
  vertices: readonly Vec3[],
  centroid: Vec3,
  faces: readonly [number, number, number][],
): [number, number, number][] {
  return faces.map(([a, b, c]) => {
    const va = vertices[a];
    const vb = vertices[b];
    const vc = vertices[c];
    const ab = sub(vb, va);
    const ac = sub(vc, va);
    const nx = ab.y * ac.z - ab.z * ac.y;
    const ny = ab.z * ac.x - ab.x * ac.z;
    const nz = ab.x * ac.y - ab.y * ac.x;
    const faceCenter = scale(add(add(va, vb), vc), 1 / 3);
    const out = sub(faceCenter, centroid);
    const dotVal = nx * out.x + ny * out.y + nz * out.z;
    return dotVal >= 0 ? [a, b, c] : [a, c, b];
  });
}
