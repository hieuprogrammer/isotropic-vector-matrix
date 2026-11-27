import type { Quadray } from '../math/quadray';
import type { Vec3 } from '../math/vec3';

export type IvmPreset =
  | 'vector-equilibrium'
  | 'stella-octangula'
  | 'octad-dual-cube'
  | 'tri-veca-matrix'
  | 'matter-antimatter'
  | 'gyro-bipyramid'
  | 'tetrahedron'
  | 'octahedron'
  | 'octet-truss'
  | 'star-matrix-64';

export type AngleUnit = 'deg' | 'gon';
export type OctadProportionMode = 'balanced' | 'distorted';
export type SpinPreset = 'off' | 'octad-34-21' | 'kathara-33-11';

export type CellKind = 'tetrahedron' | 'octahedron';

export type SliceAxis = 'none' | 'x' | 'y' | 'z' | 'diagonal';

export type BuilderTool =
  | 'inspect'
  | 'toggle-node'
  | 'add-tetrahedron'
  | 'add-octahedron'
  | 'erase-node';

export type ProjectionMode =
  | 'perspective'
  | 'true-isometric'
  | 'dimetric-2-1'
  | 'oblique'
  | 'custom';

export interface IntCoord {
  ix: number;
  iy: number;
  iz: number;
}

export interface IvmNode {
  id: string;
  grid: IntCoord;
  position: Vec3;
  quadray: Quadray;
  isCore?: boolean;
}

export interface IvmStrut {
  id: string;
  aId: string;
  bId: string;
  a: Vec3;
  b: Vec3;
  length: number;
}

export interface IvmCell {
  id: string;
  kind: CellKind;
  nodeIds: readonly string[];
  vertices: readonly Vec3[];
  /** Each face is a triplet of indices into `vertices` wound outward. */
  faces: readonly [number, number, number][];
  centroid: Vec3;
}

export interface IvmStructure {
  nodes: IvmNode[];
  struts: IvmStrut[];
  cells: IvmCell[];
  center: Vec3;
  boundsRadius: number;
}

export interface LayerVisibility {
  spheres: boolean;
  struts: boolean;
  tetrahedra: boolean;
  octahedra: boolean;
  quadrayAxes: boolean;
  cartesianRef: boolean;
  octadDualCube: boolean;
  cubeDiagonals: boolean;
  triVeca: boolean;
  matterAntimatter: boolean;
  bipyramid16Axis: boolean;
  gyroBipyramid: boolean;
  penAxis: boolean;
  sightCones: boolean;
  harmonics36: boolean;
}
