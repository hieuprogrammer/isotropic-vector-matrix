import { BookOpen, SlidersHorizontal } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type * as THREE from 'three';
import { ControlSidebar } from './components/ControlSidebar';
import { MatrixHud } from './components/MatrixHud';
import { TutorialModal, type GuidedDemoConfig } from './components/TutorialModal';
import {
  buildStructureFromCoords,
  generatePreset,
  gridKey,
  pickOctahedronExtension,
  pickTetrahedronExtension,
} from './ivm/lattice';
import type {
  AngleUnit,
  BuilderTool,
  IntCoord,
  IvmNode,
  IvmPreset,
  IvmStructure,
  LayerVisibility,
  OctadProportionMode,
  ProjectionMode,
  SliceAxis,
  SpinPreset,
} from './ivm/types';
import {
  getPresetAngles,
  TRUE_ISOMETRIC_ALPHA_DEG,
  TRUE_ISOMETRIC_BETA_DEG,
  type ProjectionParams,
} from './projection/projectionMatrix';
import { IvmViewport, type SelectionInfo } from './render/IvmViewport';

const INITIAL_PRESET: IvmPreset = 'vector-equilibrium';
const INITIAL_FREQUENCY = 1;

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<IvmViewport | null>(null);

  const [preset, setPreset] = useState<IvmPreset>(INITIAL_PRESET);
  const [frequency, setFrequency] = useState<number>(INITIAL_FREQUENCY);
  const [customCoords, setCustomCoords] = useState<IntCoord[] | null>(null);
  const [history, setHistory] = useState<IntCoord[][]>([]);

  const [sphereRadius, setSphereRadius] = useState<number>(0.24);
  const [visibility, setVisibility] = useState<LayerVisibility>({
    spheres: true,
    struts: true,
    tetrahedra: true,
    octahedra: true,
    quadrayAxes: true,
    cartesianRef: false,
    octadDualCube: false,
    cubeDiagonals: false,
    triVeca: false,
    matterAntimatter: false,
    bipyramid16Axis: false,
    gyroBipyramid: false,
    penAxis: false,
    sightCones: false,
    harmonics36: false,
  });

  const [sliceAxis, setSliceAxis] = useState<SliceAxis>('none');
  const [sliceMax, setSliceMax] = useState<number>(2);
  const [sliceSingleLayer, setSliceSingleLayer] = useState<boolean>(false);

  const [projection, setProjection] = useState<ProjectionParams>({
    mode: 'perspective',
    alphaDeg: TRUE_ISOMETRIC_ALPHA_DEG,
    betaDeg: TRUE_ISOMETRIC_BETA_DEG,
    zoom: 1,
    panX: 0,
    panY: 0,
  });
  const [angleUnit, setAngleUnit] = useState<AngleUnit>('deg');
  const [octadMode, setOctadMode] = useState<OctadProportionMode>('balanced');
  const [spinPreset, setSpinPreset] = useState<SpinPreset>('off');
  const [tesseractWAngleDeg, setTesseractWAngleDeg] = useState<number>(0);
  const [penTiltDeg, setPenTiltDeg] = useState<number>(0);
  const [penInverted, setPenInverted] = useState<boolean>(false);
  const [hudVisible, setHudVisible] = useState<boolean>(true);

  const [tool, setTool] = useState<BuilderTool>('inspect');
  const [selection, setSelection] = useState<SelectionInfo | null>(null);
  const [hoveredNode, setHoveredNode] = useState<IvmNode | null>(null);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const structure: IvmStructure = useMemo(() => {
    if (customCoords) {
      return buildStructureFromCoords(customCoords);
    }
    return generatePreset(preset, frequency);
  }, [preset, frequency, customCoords]);

  const sliceBounds = useMemo(() => {
    if (structure.nodes.length === 0 || sliceAxis === 'none') {
      return { min: -2, max: 2 };
    }
    let min = Infinity;
    let max = -Infinity;
    for (const n of structure.nodes) {
      const val =
        sliceAxis === 'x'
          ? n.grid.ix
          : sliceAxis === 'y'
            ? n.grid.iy
            : sliceAxis === 'z'
              ? n.grid.iz
              : n.grid.ix + n.grid.iy + n.grid.iz;
      min = Math.min(min, val);
      max = Math.max(max, val);
    }
    return { min, max };
  }, [structure, sliceAxis]);

  const handleBuilderNodeClick = useCallback(
    (node: IvmNode, hitNormal: THREE.Vector3) => {
      const baseCoords = (customCoords ?? structure.nodes.map((n) => n.grid)).map((c) => ({ ...c }));
      const existingKeys = new Set(baseCoords.map((c) => gridKey(c.ix, c.iy, c.iz)));

      if (tool === 'erase-node') {
        if (baseCoords.length <= 1) return;
        const filtered = baseCoords.filter((c) => gridKey(c.ix, c.iy, c.iz) !== node.id);
        setHistory((h) => [...h, baseCoords]);
        setCustomCoords(filtered);
        setSelection(null);
        return;
      }

      if (tool === 'add-tetrahedron' || tool === 'add-octahedron') {
        const added =
          tool === 'add-tetrahedron'
            ? pickTetrahedronExtension(node.grid, hitNormal, existingKeys)
            : pickOctahedronExtension(node.grid, hitNormal, existingKeys);

        const next = [...baseCoords];
        for (const pt of added) {
          const k = gridKey(pt.ix, pt.iy, pt.iz);
          if (!existingKeys.has(k)) {
            existingKeys.add(k);
            next.push(pt);
          }
        }
        if (next.length !== baseCoords.length) {
          setHistory((h) => [...h, baseCoords]);
          setCustomCoords(next);
        }
      }
    },
    [customCoords, structure.nodes, tool],
  );

  // Keep latest callbacks in refs so the Three.js instance never recreates on re-render
  const builderHandlerRef = useRef(handleBuilderNodeClick);
  useEffect(() => {
    builderHandlerRef.current = handleBuilderNodeClick;
  }, [handleBuilderNodeClick]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const vp = new IvmViewport(el, {
      onSelect: (info) => setSelection(info),
      onHoverNode: (node) => setHoveredNode(node),
      onBuilderNodeClick: (node, normal) => builderHandlerRef.current(node, normal),
      onCameraAnglesChange: (alphaDeg, betaDeg) => {
        setProjection((prev) =>
          prev.mode === 'perspective' ? { ...prev, alphaDeg, betaDeg } : prev,
        );
      },
      onOrthoPanZoom: (panX, panY, zoom) => {
        setProjection((prev) => ({ ...prev, panX, panY, zoom }));
      },
    });

    viewportRef.current = vp;
    return () => {
      vp.dispose();
      viewportRef.current = null;
    };
  }, []);

  const recenterNextRef = useRef<boolean>(true);

  useEffect(() => {
    viewportRef.current?.updateState(
      {
        structure,
        visibility,
        sphereRadius,
        sliceAxis,
        sliceMax,
        sliceSingleLayer,
        projection,
        tool,
        selectedId: selection?.node?.id ?? null,
        autoRotate,
        octadMode,
        spinPreset,
        tesseractWAngleDeg,
        penTiltDeg,
        penInverted,
      },
      recenterNextRef.current,
    );
    recenterNextRef.current = false;
  }, [
    structure,
    visibility,
    sphereRadius,
    sliceAxis,
    sliceMax,
    sliceSingleLayer,
    projection,
    tool,
    selection,
    autoRotate,
    octadMode,
    spinPreset,
    tesseractWAngleDeg,
    penTiltDeg,
    penInverted,
  ]);

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setCustomCoords(prev);
      return h.slice(0, -1);
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo]);

  const handlePresetChange = (nextPreset: IvmPreset) => {
    recenterNextRef.current = true;
    setPreset(nextPreset);
    setCustomCoords(null);
    setHistory([]);
    setSelection(null);
    setSliceAxis('none');
    if (nextPreset === 'octad-dual-cube') {
      setVisibility((v) => ({
        ...v,
        octadDualCube: true,
        cubeDiagonals: true,
        triVeca: false,
        matterAntimatter: false,
        tetrahedra: false,
        octahedra: false,
      }));
    } else if (nextPreset === 'tri-veca-matrix') {
      setVisibility((v) => ({
        ...v,
        triVeca: true,
        matterAntimatter: false,
        octadDualCube: false,
        tetrahedra: false,
        octahedra: false,
      }));
    } else if (nextPreset === 'matter-antimatter') {
      setVisibility((v) => ({
        ...v,
        matterAntimatter: true,
        triVeca: false,
        octadDualCube: false,
        gyroBipyramid: false,
        tetrahedra: false,
        octahedra: false,
      }));
    } else if (nextPreset === 'gyro-bipyramid') {
      setVisibility((v) => ({
        ...v,
        gyroBipyramid: true,
        bipyramid16Axis: true,
        matterAntimatter: false,
        triVeca: false,
        octadDualCube: false,
        tetrahedra: false,
        octahedra: false,
      }));
    }
  };

  const handleFrequencyChange = (freq: number) => {
    recenterNextRef.current = true;
    setFrequency(freq);
    setCustomCoords(null);
    setHistory([]);
    setSelection(null);
  };

  const handleSliceAxisChange = (axis: SliceAxis) => {
    setSliceAxis(axis);
    if (axis !== 'none') {
      let max = -Infinity;
      for (const n of structure.nodes) {
        const val =
          axis === 'x'
            ? n.grid.ix
            : axis === 'y'
              ? n.grid.iy
              : axis === 'z'
                ? n.grid.iz
                : n.grid.ix + n.grid.iy + n.grid.iz;
        max = Math.max(max, val);
      }
      setSliceMax(Number.isFinite(max) ? max : 0);
    }
  };

  const handleProjectionModeChange = (mode: ProjectionMode) => {
    const presetAngles = getPresetAngles(mode);
    setProjection((prev) => ({
      ...prev,
      mode,
      alphaDeg: presetAngles?.alphaDeg ?? prev.alphaDeg,
      betaDeg: presetAngles?.betaDeg ?? prev.betaDeg,
      panX: mode === 'perspective' ? 0 : prev.panX,
      panY: mode === 'perspective' ? 0 : prev.panY,
    }));
  };

  const handleAnglesChange = (alphaDeg: number, betaDeg: number) => {
    setProjection((prev) => ({
      ...prev,
      mode: prev.mode === 'perspective' ? 'custom' : prev.mode === 'oblique' ? 'oblique' : 'custom',
      alphaDeg,
      betaDeg,
    }));
  };

  const handleApplyDemo = (demo: GuidedDemoConfig) => {
    recenterNextRef.current = true;
    if (demo.preset !== undefined) {
      setPreset(demo.preset);
      setCustomCoords(null);
      setHistory([]);
      setSelection(null);
    }
    if (demo.frequency !== undefined) {
      setFrequency(demo.frequency);
    }
    if (demo.sphereRadius !== undefined) {
      setSphereRadius(demo.sphereRadius);
    }
    if (demo.visibility) {
      setVisibility((prev) => ({ ...prev, ...demo.visibility }));
    }
    if (demo.sliceAxis !== undefined) {
      setSliceAxis(demo.sliceAxis);
    }
    if (demo.sliceMax !== undefined) {
      setSliceMax(demo.sliceMax);
    }
    if (demo.sliceSingleLayer !== undefined) {
      setSliceSingleLayer(demo.sliceSingleLayer);
    }
    if (demo.projectionMode !== undefined) {
      handleProjectionModeChange(demo.projectionMode);
    }
    if (demo.octadMode !== undefined) {
      setOctadMode(demo.octadMode);
    }
    if (demo.spinPreset !== undefined) {
      setSpinPreset(demo.spinPreset);
    }
  };

  const learningInsight = useMemo(() => {
    if (sliceAxis === 'diagonal' && sliceSingleLayer) {
      return '2D Triangle Sheet (111 Hex): Slicing diagonally reveals flat equilateral triangle sheets that stack into 3D space.';
    }
    if (visibility.matterAntimatter) {
      return octadMode === 'balanced'
        ? 'Matter / Anti-Matter Synchronized: Amber & Cyan Kalachakra quadrants aligned 45° at Black Sun Zero Point with 157.5° unification spiral.'
        : 'Matter / Anti-Matter Separated: Quadrants split by 26.57° / 30° tilt & 0.9428 compression, blocking Zero-Point synchronization.';
    }
    if (visibility.triVeca) {
      return 'Tri-Veca (6 | 6 | 6): 3 overlapping 3D spheres (center distance = radius), each inside its own cube × 6 directions = 18 vectors.';
    }
    if (visibility.octadDualCube) {
      return octadMode === 'balanced'
        ? 'Octad Dual-Cube (1 : √2 @ 45°): Inner unit cube nested inside √2 outer cube with 22.5°/45°/135° symmetry & √3 space diagonal.'
        : 'Tilted Ratio (0.9428 : √2 @ 26.57°): Compressed inner cube aligned to dimetric angles — switch to 1 : √2 to compare!';
    }
    if (projection.mode === 'true-isometric') {
      return 'True Isometric (45°, 35.26°): All 3 Cartesian axes foreshorten equally (√2/3) and sit 120° apart on screen.';
    }
    if (projection.mode === 'dimetric-2-1') {
      return '2:1 Dimetric (45°, 30°): Classic isometric game angle — edges step 2 pixels across for every 1 pixel up.';
    }
    if (projection.mode === 'oblique') {
      return 'Oblique Cabinet (45°): The front XY plane stays completely flat (1:1) while Z depth shears up-right at 45°.';
    }
    if (sphereRadius >= 0.48) {
      return 'Close-Packed Spheres (R = 0.50): Spheres kiss at exact distance 1.00 — just like stacked oranges or cannonballs.';
    }
    if (preset === 'vector-equilibrium') {
      return 'Vector Equilibrium: 1 central sphere balanced by 12 equidistant neighbors (all struts = 1.00).';
    }
    if (preset === 'star-matrix-64') {
      return '64-Tetrahedron Matrix: 64 equal-edge regular tetrahedra clustered symmetrically around the central equilibrium.';
    }
    return 'Explore in 3D: Amber = Tetrahedra (4 faces) · Cyan = Octahedra (8 faces) · Click any sphere to inspect.';
  }, [
    sliceAxis,
    sliceSingleLayer,
    visibility.octadDualCube,
    visibility.triVeca,
    visibility.matterAntimatter,
    octadMode,
    projection.mode,
    sphereRadius,
    preset,
  ]);

  return (
    <div className="app-shell">
      {mobileMenuOpen && (
        <div
          className="mobile-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <ControlSidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        preset={preset}
        frequency={frequency}
        sphereRadius={sphereRadius}
        visibility={visibility}
        sliceAxis={sliceAxis}
        sliceMax={sliceMax}
        sliceBounds={sliceBounds}
        sliceSingleLayer={sliceSingleLayer}
        projection={projection}
        tool={tool}
        canUndo={history.length > 0}
        autoRotate={autoRotate}
        angleUnit={angleUnit}
        octadMode={octadMode}
        spinPreset={spinPreset}
        tesseractWAngleDeg={tesseractWAngleDeg}
        penTiltDeg={penTiltDeg}
        penInverted={penInverted}
        structure={structure}
        selection={selection}
        hoveredNode={hoveredNode}
        onOpenTutorial={() => setTutorialOpen(true)}
        onToggleAutoRotate={() => setAutoRotate((r) => !r)}
        onAngleUnitChange={setAngleUnit}
        onOctadModeChange={setOctadMode}
        onSpinPresetChange={setSpinPreset}
        onTesseractWAngleChange={setTesseractWAngleDeg}
        onPenTiltChange={setPenTiltDeg}
        onPenInvertToggle={() => setPenInverted((p) => !p)}
        onPresetChange={handlePresetChange}
        onFrequencyChange={handleFrequencyChange}
        onSphereRadiusChange={setSphereRadius}
        onVisibilityChange={(key) =>
          setVisibility((v) => ({ ...v, [key]: !v[key] }))
        }
        onSliceAxisChange={handleSliceAxisChange}
        onSliceMaxChange={setSliceMax}
        onSliceSingleLayerChange={setSliceSingleLayer}
        onProjectionModeChange={handleProjectionModeChange}
        onAnglesChange={handleAnglesChange}
        onZoomChange={(zoom) => setProjection((p) => ({ ...p, zoom }))}
        onResetProjection={() =>
          setProjection((p) => ({ ...p, panX: 0, panY: 0, zoom: 1 }))
        }
        onToolChange={setTool}
        onUndo={handleUndo}
        onResetBuilder={() => {
          recenterNextRef.current = true;
          setCustomCoords(null);
          setHistory([]);
          setSelection(null);
        }}
        onResetCamera={() => viewportRef.current?.resetCamera()}
      />

      <main className="viewport-area">
        <div ref={containerRef} className="canvas-host" />

        <div className="viewport-top-left">
          <div className="top-left-actions">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
            >
              <SlidersHorizontal size={14} />
              <span>Controls</span>
            </button>
            <button
              type="button"
              className="newbie-pill-btn"
              onClick={() => setTutorialOpen(true)}
            >
              <BookOpen size={14} />
              <span>Beginner Guide</span>
            </button>
          </div>
          <div className="insight-banner">{learningInsight}</div>
        </div>

        <MatrixHud
          projection={projection}
          angleUnit={angleUnit}
          visible={hudVisible}
          onToggle={() => setHudVisible((v) => !v)}
        />
        <div className="viewport-footer">
          <span>
            {projection.mode === 'perspective'
              ? 'Drag to orbit · Scroll to zoom · Right-drag to pan'
              : 'Orthographic Matrix Mode · Drag to pan · Scroll to zoom · Click nodes to inspect/build'}
          </span>
          {customCoords && <span className="modified-badge">Custom Edited Matrix</span>}
        </div>
      </main>

      <TutorialModal
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        onApplyDemo={handleApplyDemo}
      />
    </div>
  );
}

export default App;
