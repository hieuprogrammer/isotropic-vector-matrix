import { describe, expect, it } from 'vitest';
import { generatePreset } from '../../ivm/lattice';
import {
  composeProjectionMatrix,
  degToGon,
  DIMETRIC_2_1_ALPHA_DEG,
  DIMETRIC_2_1_BETA_DEG,
  getProjectedBasisVectors,
  gonToDeg,
  OCTAD_INNER_DISTORTED,
  OCTAD_OUTER_SQRT2,
  projectPoint,
  TRUE_ISOMETRIC_ALPHA_DEG,
  TRUE_ISOMETRIC_BETA_DEG,
  unprojectToHorizontalPlane,
} from '../../projection/projectionMatrix';
import { invert, multiply } from '../mat4';
import {
  cartesianToQuadray,
  QUADRAY_NEIGHBORS,
  quadray,
  quadrayToCartesian,
} from '../quadray';
import { buildTesseract3D, evaluateAlchemology } from '../tesseract4d';
import {
  buildTriVecaIntersectionCore,
  getTriVecaSpheres,
} from '../triVeca';
import { add, cross, distance, dot, equals, length, scale, sub } from '../vec3';

describe('Quadray <-> Cartesian mathematics', () => {
  it('maps all 12 (2,1,1,0) permutations to exact unit length 1.0', () => {
    expect(QUADRAY_NEIGHBORS).toHaveLength(12);
    for (const q of QUADRAY_NEIGHBORS) {
      const cart = quadrayToCartesian(q);
      expect(length(cart)).toBeCloseTo(1.0, 10);
    }
  });

  it('normalizes (a+k, b+k, c+k, d+k) identically and round-trips Cartesian <-> Quadray', () => {
    const q1 = quadray(3, 2, 2, 1);
    const q2 = quadray(2, 1, 1, 0);
    expect(q1).toEqual(q2);

    const samples = [
      { x: 0, y: 0, z: 0 },
      { x: Math.SQRT1_2, y: Math.SQRT1_2, z: 0 },
      { x: -Math.SQRT2, y: 0, z: Math.SQRT1_2 },
      { x: 1.25, y: -0.75, z: 2.5 },
    ];
    for (const p of samples) {
      const q = cartesianToQuadray(p);
      expect(Math.min(q.a, q.b, q.c, q.d)).toBe(0);
      const back = quadrayToCartesian(q);
      expect(equals(p, back, 1e-10)).toBe(true);
    }
  });
});

describe('Isotropic Vector Matrix (FCC / Octet Truss) topology', () => {
  it('builds a Vector Equilibrium with 13 nodes, 36 unit struts, and 8 tetrahedra', () => {
    const ve = generatePreset('vector-equilibrium', 1);
    expect(ve.nodes).toHaveLength(13);
    expect(ve.struts).toHaveLength(36);
    const tets = ve.cells.filter((c) => c.kind === 'tetrahedron');
    expect(tets).toHaveLength(8);
    for (const s of ve.struts) {
      expect(s.length).toBeCloseTo(1.0, 10);
    }
  });

  it('builds Stella Octangula with 1 central octahedron and 8 surrounding tetrahedra', () => {
    const stella = generatePreset('stella-octangula', 1);
    const tets = stella.cells.filter((c) => c.kind === 'tetrahedron');
    const octs = stella.cells.filter((c) => c.kind === 'octahedron');
    expect(octs).toHaveLength(1);
    expect(tets).toHaveLength(8);
  });

  it('builds the 64-Tetrahedron star matrix with exactly 64 regular tetrahedra', () => {
    const m64 = generatePreset('star-matrix-64', 1);
    const tets = m64.cells.filter((c) => c.kind === 'tetrahedron');
    expect(tets).toHaveLength(64);
    for (const s of m64.struts) {
      expect(s.length).toBeCloseTo(1.0, 10);
    }
  });

  it('gives every cell uniform edge length 1.0', () => {
    const truss = generatePreset('octet-truss', 2);
    expect(truss.cells.length).toBeGreaterThan(0);
    for (const cell of truss.cells) {
      if (cell.kind === 'tetrahedron') {
        for (let i = 0; i < 4; i++) {
          for (let j = i + 1; j < 4; j++) {
            expect(distance(cell.vertices[i], cell.vertices[j])).toBeCloseTo(1.0, 10);
          }
        }
      }
    }
  });
});

describe('Isometric & Dimetric Projection Matrix (Stack Overflow #44498366)', () => {
  it('achieves equal foreshortening sqrt(2/3) and 120-deg axis spacing in True Isometric', () => {
    const { cartesian } = getProjectedBasisVectors(
      TRUE_ISOMETRIC_ALPHA_DEG,
      TRUE_ISOMETRIC_BETA_DEG,
    );
    const expectedLen = Math.sqrt(2 / 3);
    for (const axis of cartesian) {
      expect(Math.hypot(axis.v.x, axis.v.y)).toBeCloseTo(expectedLen, 6);
    }
    // +Y points straight up; +X and -Z sit at 120 deg from +Y
    expect(cartesian[1].v.x).toBeCloseTo(0, 6);
    expect(cartesian[1].v.y).toBeCloseTo(expectedLen, 6);
    const dotXY = cartesian[0].v.x * cartesian[1].v.x + cartesian[0].v.y * cartesian[1].v.y;
    const cosAngle = dotXY / (expectedLen * expectedLen);
    expect(cosAngle).toBeCloseTo(Math.cos((60 * Math.PI) / 180), 6);
  });

  it('produces exact 2:1 pixel slope on X and Z axes in 2:1 Dimetric mode', () => {
    const { cartesian } = getProjectedBasisVectors(
      DIMETRIC_2_1_ALPHA_DEG,
      DIMETRIC_2_1_BETA_DEG,
    );
    const xSlope = Math.abs(cartesian[0].v.y / cartesian[0].v.x);
    const zSlope = Math.abs(cartesian[2].v.y / cartesian[2].v.x);
    expect(xSlope).toBeCloseTo(0.5, 6);
    expect(zSlope).toBeCloseTo(0.5, 6);
  });

  it('keeps XY face un-distorted and projects receding -Z at 45 deg half-scale in Oblique Cabinet mode', () => {
    const m = composeProjectionMatrix({
      mode: 'oblique',
      alphaDeg: 0,
      betaDeg: 0,
      zoom: 1,
      panX: 0,
      panY: 0,
    });
    const front = projectPoint(m, { x: 1, y: 1, z: 0 });
    expect(front.x).toBeCloseTo(1, 8);
    expect(front.y).toBeCloseTo(1, 8);

    const back = projectPoint(m, { x: 0, y: 0, z: -1 });
    expect(back.x).toBeCloseTo(0.5 * Math.SQRT1_2, 8);
    expect(back.y).toBeCloseTo(0.5 * Math.SQRT1_2, 8);
  });

  it('converts degrees <-> gradians accurately and validates Octad 1:sqrt(2) ratios', () => {
    expect(degToGon(90)).toBeCloseTo(100, 10);
    expect(degToGon(45)).toBeCloseTo(50, 10);
    expect(degToGon(30)).toBeCloseTo(33.333333, 5);
    expect(gonToDeg(34)).toBeCloseTo(30.6, 10);
    expect(gonToDeg(21)).toBeCloseTo(18.9, 10);
    expect(OCTAD_OUTER_SQRT2).toBeCloseTo(Math.SQRT2, 10);
    expect(OCTAD_INNER_DISTORTED).toBeCloseTo(0.942809, 5);
  });

  it('generates Tri-Veca and Matter/Anti-Matter core lattice presets cleanly', () => {
    const tri = generatePreset('tri-veca-matrix', 1);
    const ma = generatePreset('matter-antimatter', 1);
    expect(tri.nodes.length).toBeGreaterThanOrEqual(13);
    expect(ma.nodes.length).toBeGreaterThanOrEqual(13);
    for (const s of ma.struts) {
      expect(s.length).toBeCloseTo(1.0, 10);
    }
  });

  it('builds a 4D Tesseract with 16 vertices, 32 edges, and 1:sqrt(2) scaling', () => {
    const t = buildTesseract3D(0, 1.0, Math.SQRT2, 45);
    expect(t.vertices3D).toHaveLength(16);
    expect(t.edges).toHaveLength(32);
    const inner = t.edges.filter((e) => e.kind === 'inner');
    const outer = t.edges.filter((e) => e.kind === 'outer');
    const wStruts = t.edges.filter((e) => e.kind === 'w-strut');
    expect(inner).toHaveLength(12);
    expect(outer).toHaveLength(12);
    expect(wStruts).toHaveLength(8);
    for (const e of inner) {
      expect(distance(t.vertices3D[e.a], t.vertices3D[e.b])).toBeCloseTo(1.0, 10);
    }
    for (const e of outer) {
      expect(distance(t.vertices3D[e.a], t.vertices3D[e.b])).toBeCloseTo(Math.SQRT2, 10);
    }
  });

  it('computes Chaldean + Periodic atomic mass breakdown cleanly', () => {
    const res = evaluateAlchemology('ASU');
    expect(res.chaldeanSum).toBe(10);
    expect(res.atomicMassTotal).toBeCloseTo(1.008 + 6.94 + 12.011, 5);
  });

  it('produces exact equilateral edges a = R*sqrt(2) on the 45-deg gyroelongated band', () => {
    const r = 0.72;
    const hBand = r * Math.pow(2, 0.25);
    const a = r * Math.SQRT2;
    const p0 = { x: r, y: hBand, z: 0 };
    const p1 = { x: r * Math.SQRT1_2, y: 0, z: r * Math.SQRT1_2 };
    const p2 = { x: 0, y: hBand, z: r };
    expect(distance(p0, p1)).toBeCloseTo(a, 10);
    expect(distance(p2, p1)).toBeCloseTo(a, 10);
    expect(distance(p0, p2)).toBeCloseTo(a, 10);
  });

  it('verifies all IVM presets have exact unit edges, integer Quadrays, and outward face normals', () => {
    const cases: Array<Parameters<typeof generatePreset>> = [
      ['vector-equilibrium', 1],
      ['stella-octangula', 1],
      ['tetrahedron', 1],
      ['tetrahedron', 2],
      ['tetrahedron', 3],
      ['octahedron', 1],
      ['octahedron', 2],
      ['octet-truss', 2],
      ['star-matrix-64', 1],
    ];

    for (const [preset, freq] of cases) {
      const s = generatePreset(preset, freq);
      for (const n of s.nodes) {
        expect(Math.min(n.quadray.a, n.quadray.b, n.quadray.c, n.quadray.d)).toBe(0);
        for (const comp of [n.quadray.a, n.quadray.b, n.quadray.c, n.quadray.d]) {
          expect(Math.abs(comp - Math.round(comp))).toBeLessThan(1e-9);
        }
      }
      for (const st of s.struts) {
        expect(st.length).toBeCloseTo(1.0, 10);
      }
      for (const cell of s.cells) {
        for (const [ia, ib, ic] of cell.faces) {
          const va = cell.vertices[ia];
          const vb = cell.vertices[ib];
          const vc = cell.vertices[ic];
          expect(distance(va, vb)).toBeCloseTo(1.0, 10);
          expect(distance(vb, vc)).toBeCloseTo(1.0, 10);
          expect(distance(vc, va)).toBeCloseTo(1.0, 10);
          const n = cross(sub(vb, va), sub(vc, va));
          const fc = scale(add(add(va, vb), vc), 1 / 3);
          expect(dot(n, sub(fc, cell.centroid))).toBeGreaterThan(0);
        }
      }
    }

    // Exact tetrahedral sphere numbers: F1=4, F2=10, F3=20, F4=35
    expect(generatePreset('tetrahedron', 1).nodes).toHaveLength(4);
    expect(generatePreset('tetrahedron', 2).nodes).toHaveLength(10);
    expect(generatePreset('tetrahedron', 3).nodes).toHaveLength(20);
    expect(generatePreset('tetrahedron', 4).nodes).toHaveLength(35);
    // Exact octahedral sphere numbers: F1=6, F2=19
    expect(generatePreset('octahedron', 1).nodes).toHaveLength(6);
    expect(generatePreset('octahedron', 2).nodes).toHaveLength(19);
  });

  it('verifies Tri-Veca 3-sphere center spacing equals sphereR, exact core intersection, and 90-deg triad', () => {
    const sphereR = 0.84;
    const spheres = getTriVecaSpheres(sphereR);
    expect(distance(spheres[0].center, spheres[1].center)).toBeCloseTo(sphereR, 10);
    expect(distance(spheres[1].center, spheres[2].center)).toBeCloseTo(sphereR, 10);
    expect(distance(spheres[2].center, spheres[0].center)).toBeCloseTo(sphereR, 10);

    const core = buildTriVecaIntersectionCore(sphereR);
    expect(core.positions.length).toBeGreaterThan(0);
    // Every ridge point must lie inside/on all 3 spheres (<= sphereR) and on >=1 sphere surface (== sphereR)
    for (const p of core.ridgeLoop) {
      const dists = spheres.map((s) => distance(p, s.center));
      for (const d of dists) {
        expect(d).toBeLessThanOrEqual(sphereR + 1e-9);
      }
      expect(Math.max(...dists)).toBeCloseTo(sphereR, 7);
    }
    // The 3 axes inside the green core must be mutually orthogonal (90.00 deg each -> 270 deg total)
    const [a0, a1, a2] = core.orthoAxes;
    expect(length(a0)).toBeCloseTo(1.0, 10);
    expect(length(a1)).toBeCloseTo(1.0, 10);
    expect(length(a2)).toBeCloseTo(1.0, 10);
    expect(dot(a0, a1)).toBeCloseTo(0, 10);
    expect(dot(a1, a2)).toBeCloseTo(0, 10);
    expect(dot(a2, a0)).toBeCloseTo(0, 10);

    const pent = [0, 1, 2, 3, 4].map((i) => {
      const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      return { x: Math.cos(a), y: 0, z: Math.sin(a) };
    });
    const e1 = sub(pent[0], pent[1]);
    const e2 = sub(pent[2], pent[1]);
    const interiorDeg = (Math.acos(dot(e1, e2) / (length(e1) * length(e2))) * 180) / Math.PI;
    expect(interiorDeg).toBeCloseTo(108, 8);

    const s1 = sub(pent[2], pent[0]);
    const s2 = sub(pent[3], pent[0]);
    const starTipDeg = (Math.acos(dot(s1, s2) / (length(s1) * length(s2))) * 180) / Math.PI;
    expect(starTipDeg).toBeCloseTo(36, 8);
  });

  it('inverts the 4x4 projection matrix and unprojects back onto y = planeY', () => {
    const m = composeProjectionMatrix({
      mode: 'true-isometric',
      alphaDeg: TRUE_ISOMETRIC_ALPHA_DEG,
      betaDeg: TRUE_ISOMETRIC_BETA_DEG,
      zoom: 1.5,
      panX: 0.4,
      panY: -0.25,
    });
    const inv = invert(m);
    expect(inv).not.toBeNull();
    const prod = multiply(m, inv!);
    expect(prod[0]).toBeCloseTo(1, 10);
    expect(prod[5]).toBeCloseTo(1, 10);
    expect(prod[10]).toBeCloseTo(1, 10);
    expect(prod[15]).toBeCloseTo(1, 10);

    const worldPt = { x: 2.1, y: 0, z: -1.4 };
    const projected = projectPoint(m, worldPt);
    const recovered = unprojectToHorizontalPlane(m, projected.x, projected.y, 0);
    expect(recovered).not.toBeNull();
    expect(equals(worldPt, recovered!, 1e-8)).toBe(true);
  });
});
