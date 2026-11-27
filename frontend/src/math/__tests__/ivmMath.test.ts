import { describe, expect, it } from 'vitest';
import { generatePreset } from '../../ivm/lattice';
import {
  composeProjectionMatrix,
  DIMETRIC_2_1_ALPHA_DEG,
  DIMETRIC_2_1_BETA_DEG,
  getProjectedBasisVectors,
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
import { distance, equals, length } from '../vec3';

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
