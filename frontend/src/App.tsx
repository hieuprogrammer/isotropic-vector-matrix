import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type * as THREE from 'three';
import { ControlSidebar } from './components/ControlSidebar';
import { MatrixHud } from './components/MatrixHud';
import {
  buildStructureFromCoords,
  generatePreset,
  gridKey,
  pickOctahedronExtension,
  pickTetrahedronExtension,
} from './ivm/lattice';
import type {
  BuilderTool,
  IntCoord,
  IvmNode,
  IvmPreset,
  IvmStructure,
  LayerVisibility,
  ProjectionMode,
  SliceAxis,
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
  const [hudVisible, setHudVisible] = useState<boolean>(true);

  const [tool, setTool] = useState<BuilderTool>('inspect');
  const [selection, setSelection] = useState<SelectionInfo | null>(null);
  const [hoveredNode, setHoveredNode] = useState<IvmNode | null>(null);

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
      mode: prev.mode === 'perspective' ? 'custom' : 'custom',
      alphaDeg,
      betaDeg,
    }));
  };

  return (
    <div className="app-shell">
      <ControlSidebar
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
        structure={structure}
        selection={selection}
        hoveredNode={hoveredNode}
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
        <MatrixHud
          projection={projection}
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
    </div>
  );
}

export default App;
