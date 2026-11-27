import {
  Box,
  Compass,
  Eye,
  Grid3X3,
  Layers,
  MousePointerClick,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
  Undo2,
} from 'lucide-react';
import type {
  BuilderTool,
  IvmNode,
  IvmPreset,
  IvmStructure,
  LayerVisibility,
  ProjectionMode,
  SliceAxis,
} from '../ivm/types';
import { formatQuadray } from '../math/quadray';
import type { ProjectionParams } from '../projection/projectionMatrix';
import type { SelectionInfo } from '../render/IvmViewport';

interface ControlSidebarProps {
  preset: IvmPreset;
  frequency: number;
  sphereRadius: number;
  visibility: LayerVisibility;
  sliceAxis: SliceAxis;
  sliceMax: number;
  sliceBounds: { min: number; max: number };
  sliceSingleLayer: boolean;
  projection: ProjectionParams;
  tool: BuilderTool;
  canUndo: boolean;
  structure: IvmStructure;
  selection: SelectionInfo | null;
  hoveredNode: IvmNode | null;
  onPresetChange: (preset: IvmPreset) => void;
  onFrequencyChange: (freq: number) => void;
  onSphereRadiusChange: (r: number) => void;
  onVisibilityChange: (key: keyof LayerVisibility) => void;
  onSliceAxisChange: (axis: SliceAxis) => void;
  onSliceMaxChange: (val: number) => void;
  onSliceSingleLayerChange: (single: boolean) => void;
  onProjectionModeChange: (mode: ProjectionMode) => void;
  onAnglesChange: (alphaDeg: number, betaDeg: number) => void;
  onZoomChange: (zoom: number) => void;
  onResetProjection: () => void;
  onToolChange: (tool: BuilderTool) => void;
  onUndo: () => void;
  onResetBuilder: () => void;
  onResetCamera: () => void;
}

const PRESET_OPTIONS: { id: IvmPreset; label: string; desc: string }[] = [
  { id: 'vector-equilibrium', label: 'Vector Equilibrium', desc: '12-around-1 cuboctahedron' },
  { id: 'stella-octangula', label: 'Stella Octangula', desc: '1 octahedron + 8 tetrahedra' },
  { id: 'star-matrix-64', label: '64-Tetrahedron Matrix', desc: '8×8 symmetric star lattice' },
  { id: 'tetrahedron', label: 'Tetrahedral Pyramid', desc: 'Frequency-N regular tetrahedron' },
  { id: 'octahedron', label: 'Octahedral Cluster', desc: 'Frequency-N regular octahedron' },
  { id: 'octet-truss', label: 'Full Octet Truss', desc: 'Space-filling cubic IVM grid' },
];

export function ControlSidebar(props: ControlSidebarProps) {
  const {
    preset,
    frequency,
    sphereRadius,
    visibility,
    sliceAxis,
    sliceMax,
    sliceBounds,
    sliceSingleLayer,
    projection,
    tool,
    canUndo,
    structure,
    selection,
    hoveredNode,
  } = props;

  const tetCount = structure.cells.filter((c) => c.kind === 'tetrahedron').length;
  const octCount = structure.cells.filter((c) => c.kind === 'octahedron').length;
  const activeInspectNode = hoveredNode ?? selection?.node ?? null;

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-badge">IVM</div>
        <div>
          <h1>Isotropic Vector Matrix</h1>
          <p>Synergetics Lattice &amp; Projection Engine</p>
        </div>
      </div>

      {/* Live Metrics Strip */}
      <div className="stats-strip">
        <div className="stat-box">
          <span className="stat-val">{structure.nodes.length}</span>
          <span className="stat-lbl">Spheres</span>
        </div>
        <div className="stat-box">
          <span className="stat-val">{structure.struts.length}</span>
          <span className="stat-lbl">Struts</span>
        </div>
        <div className="stat-box">
          <span className="stat-val">{tetCount}</span>
          <span className="stat-lbl">Tetra</span>
        </div>
        <div className="stat-box">
          <span className="stat-val">{octCount}</span>
          <span className="stat-lbl">Octa</span>
        </div>
      </div>

      {/* 1. IVM Geometry Presets */}
      <section className="panel">
        <div className="panel-title">
          <Grid3X3 size={14} />
          <span>IVM Lattice Presets</span>
        </div>
        <div className="preset-grid">
          {PRESET_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`preset-btn ${preset === opt.id ? 'active' : ''}`}
              onClick={() => props.onPresetChange(opt.id)}
              title={opt.desc}
            >
              <span className="preset-name">{opt.label}</span>
              <span className="preset-desc">{opt.desc}</span>
            </button>
          ))}
        </div>

        <div className="slider-row">
          <label>
            <span>Frequency / Scale</span>
            <strong>F{frequency}</strong>
          </label>
          <input
            type="range"
            min={1}
            max={4}
            step={1}
            value={frequency}
            onChange={(e) => props.onFrequencyChange(Number(e.target.value))}
          />
        </div>

        <div className="slider-row">
          <label>
            <span>Sphere Packing Radius</span>
            <strong>{sphereRadius.toFixed(2)}</strong>
          </label>
          <input
            type="range"
            min={0.08}
            max={0.5}
            step={0.02}
            value={sphereRadius}
            onChange={(e) => props.onSphereRadiusChange(Number(e.target.value))}
          />
          <div className="slider-hints">
            <span>Vertex Dot</span>
            <span>Tangent CCP (0.50)</span>
          </div>
        </div>
      </section>

      {/* 2. Layer Visibility */}
      <section className="panel">
        <div className="panel-title">
          <Eye size={14} />
          <span>Geometry Layers</span>
        </div>
        <div className="toggle-grid">
          {(
            [
              ['spheres', 'CCP Spheres'],
              ['struts', 'Octet Struts'],
              ['tetrahedra', 'Tetrahedra'],
              ['octahedra', 'Octahedra'],
              ['quadrayAxes', 'Quadray Axes'],
              ['cartesianRef', 'Cartesian Box'],
            ] as [keyof LayerVisibility, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`chip-toggle ${visibility[key] ? 'on' : ''}`}
              onClick={() => props.onVisibilityChange(key)}
            >
              <span className={`dot dot-${key}`} />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* 3. Projection Matrix Engine (SO #44498366) */}
      <section className="panel">
        <div className="panel-title-row">
          <div className="panel-title">
            <Compass size={14} />
            <span>Projection Matrix</span>
          </div>
          <button
            type="button"
            className="mini-btn"
            onClick={props.onResetCamera}
            title="Fit camera to structure"
          >
            <RotateCcw size={12} /> Fit
          </button>
        </div>

        <div className="mode-pills">
          {(
            [
              ['perspective', '3D Orbit'],
              ['true-isometric', 'True Iso'],
              ['dimetric-2-1', '2:1 Dimetric'],
              ['custom', 'Custom M'],
            ] as [ProjectionMode, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              className={`pill ${projection.mode === mode ? 'active' : ''}`}
              onClick={() => props.onProjectionModeChange(mode)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="slider-row">
          <label>
            <span>Pitch α (Rx)</span>
            <strong>{projection.alphaDeg.toFixed(2)}°</strong>
          </label>
          <input
            type="range"
            min={-89}
            max={89}
            step={0.1}
            value={projection.alphaDeg}
            onChange={(e) => props.onAnglesChange(Number(e.target.value), projection.betaDeg)}
          />
        </div>

        <div className="slider-row">
          <label>
            <span>Yaw β (Ry)</span>
            <strong>{projection.betaDeg.toFixed(2)}°</strong>
          </label>
          <input
            type="range"
            min={-180}
            max={180}
            step={0.5}
            value={projection.betaDeg}
            onChange={(e) => props.onAnglesChange(projection.alphaDeg, Number(e.target.value))}
          />
        </div>

        {projection.mode !== 'perspective' && (
          <div className="slider-row">
            <label>
              <span>Ortho Zoom</span>
              <strong>{projection.zoom.toFixed(2)}×</strong>
            </label>
            <div className="zoom-row">
              <input
                type="range"
                min={0.35}
                max={3.5}
                step={0.05}
                value={projection.zoom}
                onChange={(e) => props.onZoomChange(Number(e.target.value))}
              />
              <button type="button" className="mini-btn" onClick={props.onResetProjection}>
                Center
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 4. Plane Slicing */}
      <section className="panel">
        <div className="panel-title">
          <Scissors size={14} />
          <span>Lattice Plane Slicer</span>
        </div>
        <div className="mode-pills">
          {(
            [
              ['none', 'Off'],
              ['x', 'X'],
              ['y', 'Y'],
              ['z', 'Z'],
              ['diagonal', '111 Hex'],
            ] as [SliceAxis, string][]
          ).map(([axis, label]) => (
            <button
              key={axis}
              type="button"
              className={`pill ${sliceAxis === axis ? 'active' : ''}`}
              onClick={() => props.onSliceAxisChange(axis)}
            >
              {label}
            </button>
          ))}
        </div>

        {sliceAxis !== 'none' && (
          <>
            <div className="slider-row">
              <label>
                <span>Layer Index</span>
                <strong>{sliceMax}</strong>
              </label>
              <input
                type="range"
                min={sliceBounds.min}
                max={sliceBounds.max}
                step={1}
                value={sliceMax}
                onChange={(e) => props.onSliceMaxChange(Number(e.target.value))}
              />
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={sliceSingleLayer}
                onChange={(e) => props.onSliceSingleLayerChange(e.target.checked)}
              />
              <span>Show single cross-section layer only</span>
            </label>
          </>
        )}
      </section>

      {/* 5. Interactive Cell & Node Builder */}
      <section className="panel">
        <div className="panel-title-row">
          <div className="panel-title">
            <Layers size={14} />
            <span>Interactive Builder</span>
          </div>
          <div className="btn-pair">
            <button
              type="button"
              className="mini-btn"
              disabled={!canUndo}
              onClick={props.onUndo}
              title="Undo last edit"
            >
              <Undo2 size={12} /> Undo
            </button>
            <button
              type="button"
              className="mini-btn"
              onClick={props.onResetBuilder}
              title="Reset to current preset"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="tool-grid">
          <button
            type="button"
            className={`tool-btn ${tool === 'inspect' ? 'active' : ''}`}
            onClick={() => props.onToolChange('inspect')}
          >
            <MousePointerClick size={13} /> Inspect
          </button>
          <button
            type="button"
            className={`tool-btn ${tool === 'add-tetrahedron' ? 'active' : ''}`}
            onClick={() => props.onToolChange('add-tetrahedron')}
          >
            <Plus size={13} /> + Tetrahedron
          </button>
          <button
            type="button"
            className={`tool-btn ${tool === 'add-octahedron' ? 'active' : ''}`}
            onClick={() => props.onToolChange('add-octahedron')}
          >
            <Box size={13} /> + Octahedron
          </button>
          <button
            type="button"
            className={`tool-btn ${tool === 'erase-node' ? 'active' : ''}`}
            onClick={() => props.onToolChange('erase-node')}
          >
            <Trash2 size={13} /> Erase Sphere
          </button>
        </div>
        <p className="tool-hint">
          {tool === 'inspect' && 'Click any sphere or polyhedron face to inspect coordinates.'}
          {tool === 'add-tetrahedron' && 'Click a sphere to grow a regular tetrahedron outward.'}
          {tool === 'add-octahedron' && 'Click a sphere to grow a regular octahedron outward.'}
          {tool === 'erase-node' && 'Click any sphere to remove it from the matrix.'}
        </p>
      </section>

      {/* 6. Coordinate Inspector */}
      <section className="panel inspector-panel">
        <div className="panel-title">
          <MousePointerClick size={14} />
          <span>{hoveredNode ? 'Hovered Sphere' : 'Coordinate Inspector'}</span>
        </div>

        {activeInspectNode ? (
          <div className="coord-card">
            <div className="coord-row">
              <span>FCC Grid</span>
              <code>
                ({activeInspectNode.grid.ix}, {activeInspectNode.grid.iy},{' '}
                {activeInspectNode.grid.iz})
              </code>
            </div>
            <div className="coord-row">
              <span>Cartesian</span>
              <code>
                ({activeInspectNode.position.x.toFixed(3)},{' '}
                {activeInspectNode.position.y.toFixed(3)},{' '}
                {activeInspectNode.position.z.toFixed(3)})
              </code>
            </div>
            <div className="coord-row">
              <span>Quadray (ABCD)</span>
              <code>{formatQuadray(activeInspectNode.quadray)}</code>
            </div>
            {selection?.kind === 'node' && selection.node?.id === activeInspectNode.id && (
              <div className="coord-row">
                <span>Active Struts</span>
                <code>{selection.degree ?? 0} / 12 isotropic</code>
              </div>
            )}
          </div>
        ) : selection?.kind === 'cell' && selection.cell ? (
          <div className="coord-card">
            <div className="coord-row">
              <span>Cell Type</span>
              <code className="cap">{selection.cell.kind}</code>
            </div>
            <div className="coord-row">
              <span>Vertices</span>
              <code>{selection.cell.nodeIds.length}</code>
            </div>
            <div className="coord-row">
              <span>Centroid</span>
              <code>
                ({selection.cell.centroid.x.toFixed(3)}, {selection.cell.centroid.y.toFixed(3)},{' '}
                {selection.cell.centroid.z.toFixed(3)})
              </code>
            </div>
          </div>
        ) : (
          <p className="empty-inspector">Hover or click any sphere or cell in the viewport.</p>
        )}
      </section>
    </aside>
  );
}
