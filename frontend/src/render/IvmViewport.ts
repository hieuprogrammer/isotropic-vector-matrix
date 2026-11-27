import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  BuilderTool,
  IvmCell,
  IvmNode,
  IvmStructure,
  LayerVisibility,
  SliceAxis,
} from '../ivm/types';
import { QUADRAY_BASIS } from '../math/quadray';
import type { ProjectionParams } from '../projection/projectionMatrix';

export interface SelectionInfo {
  kind: 'node' | 'cell';
  node?: IvmNode;
  cell?: IvmCell;
  degree?: number;
}

export interface ViewportCallbacks {
  onSelect: (info: SelectionInfo | null) => void;
  onHoverNode: (node: IvmNode | null) => void;
  onBuilderNodeClick: (node: IvmNode, hitNormal: THREE.Vector3) => void;
  onCameraAnglesChange: (alphaDeg: number, betaDeg: number) => void;
  onOrthoPanZoom: (panX: number, panY: number, zoom: number) => void;
}

export interface ViewportRenderState {
  structure: IvmStructure;
  visibility: LayerVisibility;
  sphereRadius: number;
  sliceAxis: SliceAxis;
  sliceMax: number;
  sliceSingleLayer: boolean;
  projection: ProjectionParams;
  tool: BuilderTool;
  selectedId: string | null;
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * Imperative Three.js rendering engine for the Isotropic Vector Matrix.
 * Supports smooth 3D Perspective orbiting, exact Orthographic Isometric/Dimetric
 * matrix views, instanced CCP spheres & struts, space-filling cells, and raycast picking.
 */
export class IvmViewport {
  private container: HTMLElement;
  private callbacks: ViewportCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private perspectiveCam: THREE.PerspectiveCamera;
  private orthoCam: THREE.OrthographicCamera;
  private activeCam: THREE.Camera;
  private controls: OrbitControls;

  private rootGroup = new THREE.Group();
  private spheresMesh: THREE.InstancedMesh | null = null;
  private strutsMesh: THREE.InstancedMesh | null = null;
  private tetGroup = new THREE.Group();
  private octGroup = new THREE.Group();
  private quadrayGroup = new THREE.Group();
  private cartesianGroup = new THREE.Group();
  private highlightMesh: THREE.Mesh;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private lastDragPos = { x: 0, y: 0 };
  private isOrthoDragging = false;

  private visibleNodes: IvmNode[] = [];
  private cellMeshMap = new Map<THREE.Object3D, IvmCell>();
  private state: ViewportRenderState | null = null;
  private rafId = 0;
  private disposed = false;
  private suppressControlEmit = false;

  constructor(container: HTMLElement, callbacks: ViewportCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#090d16');

    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    this.perspectiveCam = new THREE.PerspectiveCamera(44, w / h, 0.05, 200);
    this.perspectiveCam.position.set(5.5, 4.4, 5.5);

    const aspect = w / h;
    const frustum = 4.5;
    this.orthoCam = new THREE.OrthographicCamera(
      -frustum * aspect,
      frustum * aspect,
      frustum,
      -frustum,
      -100,
      200,
    );
    this.activeCam = this.perspectiveCam;

    this.controls = new OrbitControls(this.perspectiveCam, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.addEventListener('change', this.handleControlsChange);

    // Three-point studio lighting so close-packed spheres and tetra/octa faces read cleanly
    this.scene.add(new THREE.AmbientLight('#b8c7e0', 0.65));
    const keyLight = new THREE.DirectionalLight('#ffffff', 1.35);
    keyLight.position.set(8, 12, 9);
    this.scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#60a5fa', 0.55);
    rimLight.position.set(-9, -4, -8);
    this.scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight('#fbbf24', 0.35);
    fillLight.position.set(4, -8, 6);
    this.scene.add(fillLight);

    this.scene.add(this.rootGroup);
    this.rootGroup.add(this.tetGroup, this.octGroup, this.quadrayGroup, this.cartesianGroup);

    const hlGeo = new THREE.SphereGeometry(0.24, 24, 24);
    const hlMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      wireframe: true,
      transparent: true,
      opacity: 0.85,
    });
    this.highlightMesh = new THREE.Mesh(hlGeo, hlMat);
    this.highlightMesh.visible = false;
    this.rootGroup.add(this.highlightMesh);

    this.buildStaticReferenceAxes();

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: false });

    this.handleResize();
    this.animate();
  }

  /** Rebuilds scene geometry and updates projection parameters cleanly. */
  public updateState(next: ViewportRenderState, recenter = false): void {
    const prevStructure = this.state?.structure;
    const prevSlice = `${this.state?.sliceAxis}:${this.state?.sliceMax}:${this.state?.sliceSingleLayer}`;
    const prevRadius = this.state?.sphereRadius;
    const nextSlice = `${next.sliceAxis}:${next.sliceMax}:${next.sliceSingleLayer}`;
    this.state = next;

    if (
      prevStructure !== next.structure ||
      prevSlice !== nextSlice ||
      prevRadius !== next.sphereRadius
    ) {
      this.rebuildGeometry(next);
    }

    this.tetGroup.visible = next.visibility.tetrahedra;
    this.octGroup.visible = next.visibility.octahedra;
    if (this.spheresMesh) this.spheresMesh.visible = next.visibility.spheres;
    if (this.strutsMesh) this.strutsMesh.visible = next.visibility.struts;
    this.quadrayGroup.visible = next.visibility.quadrayAxes;
    this.cartesianGroup.visible = next.visibility.cartesianRef;

    this.updateSelectionHighlight(next);

    if (recenter) {
      const c = next.structure.center;
      this.controls.target.set(c.x, c.y, c.z);
      const dist = Math.max(4.5, next.structure.boundsRadius * 2.4);
      this.perspectiveCam.position.set(c.x + dist * 0.72, c.y + dist * 0.56, c.z + dist * 0.72);
    }

    this.applyProjection(next);
  }

  /** Fits the active camera nicely to the current structure bounds. */
  public resetCamera(): void {
    if (!this.state) return;
    this.updateState(this.state, true);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.controls.removeEventListener('change', this.handleControlsChange);
    this.controls.dispose();
    this.clearDynamicMeshes();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private applyProjection(state: ViewportRenderState): void {
    const { projection, structure } = state;
    const isPerspective = projection.mode === 'perspective';

    if (isPerspective) {
      this.activeCam = this.perspectiveCam;
      this.controls.enabled = true;
      this.controls.update();
      return;
    }

    this.activeCam = this.orthoCam;
    this.controls.enabled = false;

    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    const aspect = w / h;
    const baseHalfHeight = Math.max(2.6, structure.boundsRadius * 1.15) / Math.max(0.2, projection.zoom);

    this.orthoCam.left = -baseHalfHeight * aspect;
    this.orthoCam.right = baseHalfHeight * aspect;
    this.orthoCam.top = baseHalfHeight;
    this.orthoCam.bottom = -baseHalfHeight;
    this.orthoCam.updateProjectionMatrix();

    // Place orthographic camera using exact inverse of R_x(alpha) * R_y(beta)
    // so the Three.js view matrix matches Stack Overflow #44498366 identically.
    const alpha = projection.alphaDeg * DEG_TO_RAD;
    const beta = projection.betaDeg * DEG_TO_RAD;
    const rot = new THREE.Matrix4()
      .makeRotationY(-beta)
      .multiply(new THREE.Matrix4().makeRotationX(-alpha));

    const eyeDir = new THREE.Vector3(0, 0, 1).applyMatrix4(rot).normalize();
    const upDir = new THREE.Vector3(0, 1, 0).applyMatrix4(rot).normalize();
    const rightDir = new THREE.Vector3(1, 0, 0).applyMatrix4(rot).normalize();

    const c = structure.center;
    const target = new THREE.Vector3(c.x, c.y, c.z)
      .addScaledVector(rightDir, -projection.panX)
      .addScaledVector(upDir, -projection.panY);

    const dist = Math.max(15, structure.boundsRadius * 4);
    this.orthoCam.position.copy(target).addScaledVector(eyeDir, dist);
    this.orthoCam.up.copy(upDir);
    this.orthoCam.lookAt(target);
  }

  private handleControlsChange = (): void => {
    if (this.suppressControlEmit || !this.state) return;
    if (this.state.projection.mode !== 'perspective') return;

    const offset = this.perspectiveCam.position.clone().sub(this.controls.target);
    const r = offset.length();
    if (r < 1e-6) return;
    const alphaDeg = Math.asin(THREE.MathUtils.clamp(offset.y / r, -1, 1)) * RAD_TO_DEG;
    const betaDeg = Math.atan2(-offset.x, offset.z) * RAD_TO_DEG;
    this.callbacks.onCameraAnglesChange(alphaDeg, betaDeg);
  };

  private rebuildGeometry(state: ViewportRenderState): void {
    this.clearDynamicMeshes();
    const { structure, sliceAxis, sliceMax, sliceSingleLayer, sphereRadius } = state;

    const passesSlice = (ix: number, iy: number, iz: number): boolean => {
      if (sliceAxis === 'none') return true;
      const val =
        sliceAxis === 'x'
          ? ix
          : sliceAxis === 'y'
            ? iy
            : sliceAxis === 'z'
              ? iz
              : ix + iy + iz;
      return sliceSingleLayer ? val === sliceMax : val <= sliceMax;
    };

    const visibleNodes = structure.nodes.filter((n) =>
      passesSlice(n.grid.ix, n.grid.iy, n.grid.iz),
    );
    this.visibleNodes = visibleNodes;
    const visibleNodeIds = new Set(visibleNodes.map((n) => n.id));

    // 1. Instanced close-packed spheres
    if (visibleNodes.length > 0) {
      const geo = new THREE.SphereGeometry(sphereRadius, 28, 20);
      const mat = new THREE.MeshStandardMaterial({
        roughness: 0.25,
        metalness: 0.2,
      });
      const mesh = new THREE.InstancedMesh(geo, mat, visibleNodes.length);
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();

      visibleNodes.forEach((node, idx) => {
        dummy.position.set(node.position.x, node.position.y, node.position.z);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);

        if (node.isCore) {
          color.set('#f59e0b');
        } else {
          // Subtle layer tint along (1,1,1) diagonal
          const layer = node.grid.ix + node.grid.iy + node.grid.iz;
          const hue = ((layer * 0.09) % 1 + 1) % 1;
          color.setHSL(0.54 + hue * 0.14, 0.72, 0.62);
        }
        mesh.setColorAt(idx, color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.spheresMesh = mesh;
      this.rootGroup.add(mesh);
    }

    // 2. Instanced isotropic unit struts
    const visibleStruts = structure.struts.filter(
      (s) => visibleNodeIds.has(s.aId) && visibleNodeIds.has(s.bId),
    );
    if (visibleStruts.length > 0) {
      const strutGeo = new THREE.CylinderGeometry(0.024, 0.024, 1, 10);
      const strutMat = new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        roughness: 0.35,
        metalness: 0.45,
      });
      const mesh = new THREE.InstancedMesh(strutGeo, strutMat, visibleStruts.length);
      const up = new THREE.Vector3(0, 1, 0);
      const dir = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const mat4 = new THREE.Matrix4();
      const mid = new THREE.Vector3();
      const scaleVec = new THREE.Vector3(1, 1, 1);

      visibleStruts.forEach((s, idx) => {
        dir.set(s.b.x - s.a.x, s.b.y - s.a.y, s.b.z - s.a.z);
        const len = dir.length();
        dir.normalize();
        quat.setFromUnitVectors(up, dir);
        mid.set((s.a.x + s.b.x) * 0.5, (s.a.y + s.b.y) * 0.5, (s.a.z + s.b.z) * 0.5);
        scaleVec.set(1, len, 1);
        mat4.compose(mid, quat, scaleVec);
        mesh.setMatrixAt(idx, mat4);
      });
      mesh.instanceMatrix.needsUpdate = true;
      this.strutsMesh = mesh;
      this.rootGroup.add(mesh);
    }

    // 3. Space-filling Tetrahedra and Octahedra cells
    const visibleCells = structure.cells.filter((cell) =>
      cell.nodeIds.every((id) => visibleNodeIds.has(id)),
    );
    const tetCells = visibleCells.filter((c) => c.kind === 'tetrahedron');
    const octCells = visibleCells.filter((c) => c.kind === 'octahedron');

    this.buildCellGroup(tetCells, this.tetGroup, '#f59e0b', '#fbbf24', 0.34);
    this.buildCellGroup(octCells, this.octGroup, '#06b6d4', '#22d3ee', 0.24);
  }

  private buildCellGroup(
    cells: IvmCell[],
    group: THREE.Group,
    fillHex: string,
    edgeHex: string,
    opacity: number,
  ): void {
    if (cells.length === 0) return;

    const fillMat = new THREE.MeshStandardMaterial({
      color: fillHex,
      transparent: true,
      opacity,
      roughness: 0.35,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: edgeHex,
      transparent: true,
      opacity: 0.55,
    });

    for (const cell of cells) {
      const positions: number[] = [];
      for (const [a, b, c] of cell.faces) {
        const va = cell.vertices[a];
        const vb = cell.vertices[b];
        const vc = cell.vertices[c];
        positions.push(va.x, va.y, va.z, vb.x, vb.y, vb.z, vc.x, vc.y, vc.z);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, fillMat);
      this.cellMeshMap.set(mesh, cell);
      group.add(mesh);

      const edges = new THREE.EdgesGeometry(geo, 12);
      group.add(new THREE.LineSegments(edges, edgeMat));
    }
  }

  private buildStaticReferenceAxes(): void {
    // 1. Quadray 4 tetrahedral axes (A, B, C, D)
    const qColors = ['#fbbf24', '#c084fc', '#2dd4bf', '#fb7185'];
    QUADRAY_BASIS.forEach((vec, idx) => {
      const dir = new THREE.Vector3(vec.x, vec.y, vec.z).normalize();
      const arrow = new THREE.ArrowHelper(
        dir,
        new THREE.Vector3(0, 0, 0),
        2.2,
        qColors[idx],
        0.22,
        0.1,
      );
      this.quadrayGroup.add(arrow);
    });

    // 2. Cartesian reference grid + unit projection cube (SO #44498366 reference)
    const grid = new THREE.GridHelper(6, 12, '#334155', '#1e293b');
    grid.position.y = -0.002;
    this.cartesianGroup.add(grid);

    const box = new THREE.BoxGeometry(1 / Math.SQRT2, 1 / Math.SQRT2, 1 / Math.SQRT2);
    const boxEdges = new THREE.EdgesGeometry(box);
    const boxWire = new THREE.LineSegments(
      boxEdges,
      new THREE.LineBasicMaterial({ color: '#64748b', transparent: true, opacity: 0.7 }),
    );
    boxWire.position.set(0.5 / Math.SQRT2, 0.5 / Math.SQRT2, 0.5 / Math.SQRT2);
    this.cartesianGroup.add(boxWire);

    const axes = new THREE.AxesHelper(2.0);
    this.cartesianGroup.add(axes);
  }

  private updateSelectionHighlight(state: ViewportRenderState): void {
    if (!state.selectedId) {
      this.highlightMesh.visible = false;
      return;
    }
    const found = this.visibleNodes.find((n) => n.id === state.selectedId);
    if (!found) {
      this.highlightMesh.visible = false;
      return;
    }
    this.highlightMesh.position.set(found.position.x, found.position.y, found.position.z);
    const s = Math.max(0.18, state.sphereRadius * 1.15) / 0.24;
    this.highlightMesh.scale.setScalar(s);
    this.highlightMesh.visible = true;
  }

  private clearDynamicMeshes(): void {
    if (this.spheresMesh) {
      this.rootGroup.remove(this.spheresMesh);
      this.spheresMesh.geometry.dispose();
      (this.spheresMesh.material as THREE.Material).dispose();
      this.spheresMesh = null;
    }
    if (this.strutsMesh) {
      this.rootGroup.remove(this.strutsMesh);
      this.strutsMesh.geometry.dispose();
      (this.strutsMesh.material as THREE.Material).dispose();
      this.strutsMesh = null;
    }
    this.disposeGroupChildren(this.tetGroup);
    this.disposeGroupChildren(this.octGroup);
    this.cellMeshMap.clear();
  }

  private disposeGroupChildren(group: THREE.Group): void {
    const seenMat = new Set<THREE.Material>();
    for (const child of [...group.children]) {
      group.remove(child);
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (!seenMat.has(m)) {
            seenMat.add(m);
            m.dispose();
          }
        }
      }
    }
  }

  private handlePointerDown = (ev: PointerEvent): void => {
    this.pointerDownPos = { x: ev.clientX, y: ev.clientY };
    this.lastDragPos = { x: ev.clientX, y: ev.clientY };
    if (this.state && this.state.projection.mode !== 'perspective') {
      this.isOrthoDragging = true;
    }
  };

  private handlePointerMove = (ev: PointerEvent): void => {
    if (this.isOrthoDragging && this.state && this.state.projection.mode !== 'perspective') {
      const dx = ev.clientX - this.lastDragPos.x;
      const dy = ev.clientY - this.lastDragPos.y;
      this.lastDragPos = { x: ev.clientX, y: ev.clientY };
      const h = Math.max(this.container.clientHeight, 1);
      const worldPerPx = (this.orthoCam.top - this.orthoCam.bottom) / h;
      this.callbacks.onOrthoPanZoom(
        this.state.projection.panX + dx * worldPerPx,
        this.state.projection.panY - dy * worldPerPx,
        this.state.projection.zoom,
      );
      return;
    }

    if (!this.state || !this.spheresMesh || !this.spheresMesh.visible) {
      this.callbacks.onHoverNode(null);
      return;
    }
    this.updatePointerNdc(ev);
    this.raycaster.setFromCamera(this.pointer, this.activeCam);
    const hits = this.raycaster.intersectObject(this.spheresMesh, false);
    if (hits.length > 0 && hits[0].instanceId !== undefined) {
      const node = this.visibleNodes[hits[0].instanceId] ?? null;
      this.callbacks.onHoverNode(node);
      this.renderer.domElement.style.cursor = 'pointer';
    } else {
      this.callbacks.onHoverNode(null);
      this.renderer.domElement.style.cursor =
        this.state.projection.mode === 'perspective' ? 'grab' : 'crosshair';
    }
  };

  private handlePointerUp = (ev: PointerEvent): void => {
    this.isOrthoDragging = false;
    const moved = Math.hypot(ev.clientX - this.pointerDownPos.x, ev.clientY - this.pointerDownPos.y);
    if (moved > 5 || !this.state) return;

    this.updatePointerNdc(ev);
    this.raycaster.setFromCamera(this.pointer, this.activeCam);

    // 1. Check sphere/node hit first
    if (this.spheresMesh && this.spheresMesh.visible) {
      const hits = this.raycaster.intersectObject(this.spheresMesh, false);
      if (hits.length > 0 && hits[0].instanceId !== undefined) {
        const node = this.visibleNodes[hits[0].instanceId];
        if (node) {
          if (this.state.tool === 'inspect') {
            const degree = this.state.structure.struts.filter(
              (s) => s.aId === node.id || s.bId === node.id,
            ).length;
            this.callbacks.onSelect({ kind: 'node', node, degree });
          } else {
            const outward = hits[0].point
              .clone()
              .sub(new THREE.Vector3(node.position.x, node.position.y, node.position.z))
              .normalize();
            this.callbacks.onBuilderNodeClick(node, outward);
          }
          return;
        }
      }
    }

    // 2. Otherwise check tetrahedra / octahedra cell faces in inspect mode
    if (this.state.tool === 'inspect') {
      const cellTargets: THREE.Object3D[] = [];
      if (this.tetGroup.visible) cellTargets.push(...this.tetGroup.children);
      if (this.octGroup.visible) cellTargets.push(...this.octGroup.children);
      const cellHits = this.raycaster.intersectObjects(
        cellTargets.filter((o) => o instanceof THREE.Mesh),
        false,
      );
      if (cellHits.length > 0) {
        const cell = this.cellMeshMap.get(cellHits[0].object);
        if (cell) {
          this.callbacks.onSelect({ kind: 'cell', cell });
          return;
        }
      }
      this.callbacks.onSelect(null);
    }
  };

  private updatePointerNdc(ev: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handleWheel = (ev: WheelEvent): void => {
    if (!this.state || this.state.projection.mode === 'perspective') return;
    ev.preventDefault();
    const factor = ev.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = THREE.MathUtils.clamp(this.state.projection.zoom * factor, 0.35, 3.5);
    this.callbacks.onOrthoPanZoom(
      this.state.projection.panX,
      this.state.projection.panY,
      nextZoom,
    );
  };

  private handleResize = (): void => {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.renderer.setSize(w, h);
    this.perspectiveCam.aspect = w / h;
    this.perspectiveCam.updateProjectionMatrix();
    if (this.state) this.applyProjection(this.state);
  };

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);
    if (this.activeCam === this.perspectiveCam) {
      this.controls.update();
    }
    this.renderer.render(this.scene, this.activeCam);
  };
}
