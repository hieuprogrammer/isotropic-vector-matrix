import {
  BookOpen,
  Box,
  Compass,
  Eye,
  Grid3X3,
  Layers,
  MousePointerClick,
  Plus,
  RefreshCw,
  RotateCcw,
  Scissors,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type {
  AngleUnit,
  BuilderTool,
  IvmNode,
  IvmPreset,
  IvmStructure,
  LayerVisibility,
  OctadProportionMode,
  ProjectionMode,
  SliceAxis,
  SpinPreset,
} from '../ivm/types';
import { formatQuadray } from '../math/quadray';
import { degToGon, type ProjectionParams } from '../projection/projectionMatrix';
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
  autoRotate: boolean;
  angleUnit: AngleUnit;
  octadMode: OctadProportionMode;
  spinPreset: SpinPreset;
  tesseractWAngleDeg: number;
  penTiltDeg: number;
  penInverted: boolean;
  structure: IvmStructure;
  selection: SelectionInfo | null;
  hoveredNode: IvmNode | null;
  onOpenTutorial: () => void;
  onToggleAutoRotate: () => void;
  onAngleUnitChange: (unit: AngleUnit) => void;
  onOctadModeChange: (mode: OctadProportionMode) => void;
  onSpinPresetChange: (spin: SpinPreset) => void;
  onTesseractWAngleChange: (deg: number) => void;
  onPenTiltChange: (deg: number) => void;
  onPenInvertToggle: () => void;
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
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const PRESET_OPTIONS: { id: IvmPreset; label: string; desc: string }[] = [
  { id: 'vector-equilibrium', label: 'Vector Equilibrium', desc: '12-around-1 cuboctahedron' },
  { id: 'stella-octangula', label: 'Stella Octangula', desc: '1 octahedron + 8 tetrahedra' },
  { id: 'octad-dual-cube', label: 'Octad Dual-Cube', desc: '1 : √2 cubes & 45° diagonals' },
  { id: 'tri-veca-matrix', label: 'Tri-Veca 6|6|6', desc: '3 spheres, 3 cubes, 18 vectors' },
  { id: 'matter-antimatter', label: 'Matter / Anti-Matter', desc: '45° parallel & 157.5° spiral' },
  { id: 'gyro-bipyramid', label: 'Bi-Gyro Bipyramid', desc: '22.5° 16-axis crystal lattice' },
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
    <aside className={`sidebar ${props.mobileOpen ? 'open' : ''}`}>
      <div className="sidebar-brand">
        <div className="brand-badge">IVM</div>
        <div className="brand-text">
          <h1>Isotropic Vector Matrix</h1>
          <p>Synergetics Lattice &amp; Projection Engine</p>
        </div>
        {props.onCloseMobile && (
          <button
            type="button"
            className="mobile-close-btn"
            onClick={props.onCloseMobile}
            aria-label="Close controls"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <button
        type="button"
        className="guide-launch-btn"
        onClick={props.onOpenTutorial}
      >
        <BookOpen size={15} />
        <span>Newbie Guide &amp; Interactive Tour</span>
      </button>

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
              ['octadDualCube', 'Octad Cubes (1:√2)'],
              ['cubeDiagonals', '√2 / √3 Diagonals'],
              ['triVeca', 'Tri-Veca (6|6|6)'],
              ['matterAntimatter', 'Matter / Anti-Matter'],
              ['bipyramid16Axis', '16-Axis Bipyramid'],
              ['gyroBipyramid', 'Bi-Gyro Bipyramid'],
              ['penAxis', 'Pen Axis & Poles'],
              ['sightCones', '30° / 135° Sight Arcs'],
              ['harmonics36', '36-Harmonic Rings'],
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
          <div className="btn-pair">
            <button
              type="button"
              className="mini-btn"
              onClick={() =>
                props.onAngleUnitChange(props.angleUnit === 'deg' ? 'gon' : 'deg')
              }
              title="Toggle Degrees (°) vs Gradians (400 gon = 360°)"
            >
              {props.angleUnit === 'deg' ? 'deg °' : 'gon'}
            </button>
            {projection.mode === 'perspective' && (
              <button
                type="button"
                className={`mini-btn ${props.autoRotate ? 'mini-btn-active' : ''}`}
                onClick={props.onToggleAutoRotate}
                title="Toggle gentle 3D turntable rotation"
              >
                <RefreshCw size={11} /> Spin
              </button>
            )}
            <button
              type="button"
              className="mini-btn"
              onClick={props.onResetCamera}
              title="Fit camera to structure"
            >
              <RotateCcw size={12} /> Fit
            </button>
          </div>
        </div>

        <div className="mode-pills mode-pills-5">
          {(
            [
              ['perspective', '3D Orbit'],
              ['true-isometric', 'True Iso'],
              ['dimetric-2-1', '2:1 Dim'],
              ['oblique', 'Oblique'],
              ['custom', 'Custom'],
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
            <strong>
              {props.angleUnit === 'gon'
                ? `${degToGon(projection.alphaDeg).toFixed(2)} gon`
                : `${projection.alphaDeg.toFixed(2)}°`}
            </strong>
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
            <strong>
              {props.angleUnit === 'gon'
                ? `${degToGon(projection.betaDeg).toFixed(2)} gon`
                : `${projection.betaDeg.toFixed(2)}°`}
            </strong>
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

      {/* 3b. Octad Dual-Cube & Counter-Spin Lab */}
      <section className="panel">
        <div className="panel-title">
          <Box size={14} />
          <span>Octad Dual-Cube &amp; Spin</span>
        </div>

        <div className="mode-pills mode-pills-2">
          <button
            type="button"
            className={`pill ${props.octadMode === 'balanced' ? 'active' : ''}`}
            onClick={() => props.onOctadModeChange('balanced')}
            title="Inner edge 1.00 : Outer edge √2 (1.4142) rotated 45°"
          >
            1 : √2 @ 45° (Octad)
          </button>
          <button
            type="button"
            className={`pill ${props.octadMode === 'distorted' ? 'active' : ''}`}
            onClick={() => props.onOctadModeChange('distorted')}
            title="Compressed 0.9428 inner edge : √2 outer tilted 26.57°"
          >
            0.9428 : √2 (Tilted)
          </button>
        </div>

        <div className="mode-pills mode-pills-3">
          <button
            type="button"
            className={`pill ${props.spinPreset === 'off' ? 'active' : ''}`}
            onClick={() => props.onSpinPresetChange('off')}
          >
            Spin Off
          </button>
          <button
            type="button"
            className={`pill ${props.spinPreset === 'octad-34-21' ? 'active' : ''}`}
            onClick={() => props.onSpinPresetChange('octad-34-21')}
            title="Upper 34 CCW / Lower 21 CW gradians"
          >
            34 : 21 gon
          </button>
          <button
            type="button"
            className={`pill ${props.spinPreset === 'kathara-33-11' ? 'active' : ''}`}
            onClick={() => props.onSpinPresetChange('kathara-33-11')}
            title="Upper 33⅓ CW / Lower 11⅔ CCW gradians"
          >
            33⅓ : 11⅔
          </button>
        </div>

        <div className="slider-row">
          <label>
            <span>4D Tesseract W-Rotation</span>
            <strong>{props.tesseractWAngleDeg.toFixed(0)}°</strong>
          </label>
          <input
            type="range"
            min={-90}
            max={90}
            step={1}
            value={props.tesseractWAngleDeg}
            onChange={(e) => props.onTesseractWAngleChange(Number(e.target.value))}
          />
        </div>

        <div className="slider-row">
          <label>
            <span>Pen Axis Tilt &amp; Inversion</span>
            <strong>
              {props.penTiltDeg.toFixed(0)}° {props.penInverted ? '(Flipped)' : ''}
            </strong>
          </label>
          <div className="zoom-row">
            <input
              type="range"
              min={-60}
              max={60}
              step={1}
              value={props.penTiltDeg}
              onChange={(e) => props.onPenTiltChange(Number(e.target.value))}
            />
            <button
              type="button"
              className={`mini-btn ${props.penInverted ? 'mini-btn-active' : ''}`}
              onClick={props.onPenInvertToggle}
              title="180° Vector Inversion (Flip North/South Poles)"
            >
              Invert 180°
            </button>
          </div>
        </div>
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
            <div className="coord-row" title="Integer coordinates on the Face-Centered Cubic grid">
              <span>FCC Grid</span>
              <code>
                ({activeInspectNode.grid.ix}, {activeInspectNode.grid.iy},{' '}
                {activeInspectNode.grid.iz})
              </code>
            </div>
            <div className="coord-row" title="Standard 90-degree (X, Y, Z) 3D distance">
              <span>Cartesian (XYZ)</span>
              <code>
                ({activeInspectNode.position.x.toFixed(3)},{' '}
                {activeInspectNode.position.y.toFixed(3)},{' '}
                {activeInspectNode.position.z.toFixed(3)})
              </code>
            </div>
            <div className="coord-row" title="4-axis tetrahedral address — whole numbers at every sphere!">
              <span>Quadray (ABCD)</span>
              <code>{formatQuadray(activeInspectNode.quadray)}</code>
            </div>
            {selection?.kind === 'node' && selection.node?.id === activeInspectNode.id && (
              <>
                <div className="coord-row">
                  <span>Active Struts</span>
                  <code>{selection.degree ?? 0} / 12 isotropic</code>
                </div>
                <p className="inspector-note">
                  {(selection.degree ?? 0) === 12
                    ? 'Fully surrounded! This sphere touches all 12 neighbors at exact distance 1.00.'
                    : `Connected to ${selection.degree ?? 0} of 12 possible tight-packed neighbors.`}
                </p>
              </>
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
            <p className="inspector-note">
              {selection.cell.kind === 'tetrahedron'
                ? '4 equilateral triangles — the simplest rigid 3D cage.'
                : '8 equilateral triangles — fills the pockets between tetrahedra.'}
            </p>
          </div>
        ) : (
          <p className="empty-inspector">Hover or click any sphere or cell in the viewport.</p>
        )}
      </section>
    </aside>
  );
}
