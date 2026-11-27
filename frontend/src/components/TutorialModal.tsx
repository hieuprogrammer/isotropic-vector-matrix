import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  IvmPreset,
  LayerVisibility,
  OctadProportionMode,
  ProjectionMode,
  SliceAxis,
  SpinPreset,
} from '../ivm/types';
import { evaluateAlchemology } from '../math/tesseract4d';

export interface GuidedDemoConfig {
  preset?: IvmPreset;
  frequency?: number;
  sphereRadius?: number;
  visibility?: Partial<LayerVisibility>;
  projectionMode?: ProjectionMode;
  sliceAxis?: SliceAxis;
  sliceMax?: number;
  sliceSingleLayer?: boolean;
  octadMode?: OctadProportionMode;
  spinPreset?: SpinPreset;
}

interface TutorialModalProps {
  open: boolean;
  onClose: () => void;
  onApplyDemo: (demo: GuidedDemoConfig) => void;
}

interface Chapter {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
}

const CHAPTERS: Chapter[] = [
  {
    id: 'intro',
    badge: '01',
    title: 'What Is the IVM?',
    subtitle: 'Stacking oranges, explained simply',
  },
  {
    id: 'triangles',
    badge: '02',
    title: 'Why Triangles Don’t Wobble',
    subtitle: 'Tetrahedra, Octahedra & Octet Truss',
  },
  {
    id: 'equilibrium',
    badge: '03',
    title: '12 Around 1 (Equilibrium)',
    subtitle: 'Nature’s balanced 3D building block',
  },
  {
    id: 'quadray',
    badge: '04',
    title: '4 Axes vs. X, Y, Z',
    subtitle: 'Why 60° beats 90° for packing spheres',
  },
  {
    id: 'projections',
    badge: '05',
    title: '3D onto a 2D Screen',
    subtitle: 'Isometric, Dimetric, Oblique & Perspective',
  },
  {
    id: 'octad',
    badge: '06',
    title: 'Dual Cubes, Diagonals & Gradians',
    subtitle: '1 : √2 nesting, 270° corners & 34:21 spin',
  },
  {
    id: 'parallels',
    badge: '07',
    title: 'Tri-Veca & Matter / Anti-Matter',
    subtitle: '6|6|6 Triquetra, Black Sun & 157.5° spiral',
  },
  {
    id: 'alchemology',
    badge: '08',
    title: '4D Tesseract, Sight & Alchemology',
    subtitle: 'Pen inversion, 30° cone, 0.1388 & 270.666',
  },
  {
    id: 'glossary',
    badge: '09',
    title: 'Glossary & Further Reading',
    subtitle: 'Plain-English cheat sheet & links',
  },
];

const GLOSSARY_ITEMS: { term: string; meaning: string }[] = [
  {
    term: 'Isotropic',
    meaning: 'Identical in every direction. Every rod (vector) in the IVM has the exact same length.',
  },
  {
    term: 'Vector',
    meaning: 'An arrow or strut with both a direction and a fixed length (here, always 1.00 unit).',
  },
  {
    term: 'Tetrahedron',
    meaning: 'A 3D pyramid made of 4 equilateral triangles (4 corners, 6 edges). Shown in amber.',
  },
  {
    term: 'Octahedron',
    meaning: 'Two 4-sided pyramids glued base-to-base, with 8 triangle faces (6 corners, 12 edges). Shown in cyan.',
  },
  {
    term: 'Vector Equilibrium',
    meaning: 'Also called a cuboctahedron: 1 central sphere tightly hugged by 12 identical neighbors.',
  },
  {
    term: 'Octet Truss',
    meaning: 'The space-filling architectural scaffold made by alternating tetrahedra and octahedra.',
  },
  {
    term: 'Quadray (A, B, C, D)',
    meaning: 'A 4-axis coordinate system aligned with a tetrahedron so close-packed spheres have whole-number addresses.',
  },
  {
    term: 'Axonometric / Isometric',
    meaning: 'Parallel projection where lines never converge. True Isometric uses 45° yaw & 35.26° pitch so X, Y, Z sit 120° apart.',
  },
  {
    term: '2:1 Dimetric',
    meaning: 'The classic isometric video game projection (30° pitch): lines step 2 pixels across for every 1 pixel up.',
  },
  {
    term: 'Oblique Projection',
    meaning: 'Keeps the front face completely flat (like a 2D drawing) while shearing depth backward at an angle (e.g., 45°).',
  },
  {
    term: 'Gradian (gon)',
    meaning: 'An angle unit where a full circle = 400 gon and a right angle = 100 gon (1 gon = 0.9°). 30° dimetric equals 33⅓ gon.',
  },
  {
    term: 'Cube Face vs. Space Diagonal',
    meaning: 'Across one face of a unit cube is √2 (1.4142); straight through the cube’s center corner-to-corner is √3 (1.7321, tilted 35.264°).',
  },
  {
    term: 'Tri-Veca (Triquetra 6|6|6)',
    meaning: 'Three overlapping 3D spheres (each surface passing through the other two centers), each enclosed in its own aligned cube with 6 directions (±X, ±Y, ±Z) = 18 vectors.',
  },
  {
    term: 'Matter vs. Anti-Matter Parallels',
    meaning: 'Two nested Kalachakra quadrants that run 45° parallel through the Zero Point (157.5° unification spiral) or split under a 26.57°/30° tilt.',
  },
];

const REFERENCE_LINKS: { label: string; url: string; note: string }[] = [
  {
    label: 'Geometry of Thinking — Isotropic Vector Matrix',
    url: 'https://geometryofthinking.com/2023/08/21/isotropic-vector-matrix/',
    note: 'Buckminster Fuller’s Synergetics & close-packed spheres',
  },
  {
    label: '12 Degrees of Freedom — IVM Overview',
    url: 'http://www.12degreesoffreedom.org/isotropicvectormatrix.html',
    note: '60-degree omnirational coordination & energy vectors',
  },
  {
    label: 'Wikipedia — Isometric Projection',
    url: 'https://en.wikipedia.org/wiki/Isometric_projection',
    note: 'Exact 45° & 35.264° rotation matrix derivation',
  },
  {
    label: 'Wikipedia — Isometric Video Game Graphics',
    url: 'https://en.wikipedia.org/wiki/Isometric_video_game_graphics',
    note: 'Why games use the 2:1 pixel ratio dimetric projection',
  },
  {
    label: 'Wikipedia — 3D Projection',
    url: 'https://en.wikipedia.org/wiki/3D_projection',
    note: 'Perspective vs. parallel orthographic projection math',
  },
  {
    label: 'Wikipedia — Axonometric Projection & Axonometry',
    url: 'https://en.wikipedia.org/wiki/Axonometric_projection',
    note: 'Isometric, dimetric, and trimetric families',
  },
  {
    label: 'Wikipedia — Oblique Projection',
    url: 'https://en.wikipedia.org/wiki/Oblique_projection',
    note: 'Cavalier and cabinet shear projections',
  },
  {
    label: 'Edward Jivkov Radev — The Entelechial Self',
    url: 'https://www.edwardradev.com/PERSONAL-PROJECTS#/the-entelechial-self/',
    note: '1 : √2 dual cubes, 35.264° vs 30°/26.57° projections, gradians & 270° corner geometry',
  },
];

export function TutorialModal({ open, onClose, onApplyDemo }: TutorialModalProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [alchemInput, setAlchemInput] = useState('EDWARD');
  const alchemResult = useMemo(() => evaluateAlchemology(alchemInput), [alchemInput]);

  if (!open) return null;

  const chapter = CHAPTERS[activeIdx];

  const runAndPeek = (demo: GuidedDemoConfig) => {
    onApplyDemo(demo);
    onClose();
  };

  return (
    <div className="tutorial-backdrop" role="dialog" aria-modal="true" aria-label="IVM Beginner Tutorial">
      <div className="tutorial-modal">
        <header className="tutorial-header">
          <div className="tutorial-title-wrap">
            <BookOpen size={18} className="tutorial-icon" />
            <div>
              <h2>Beginner’s Guide to the Isotropic Vector Matrix</h2>
              <p>Zero geometry or architecture background needed — click any “Try in 3D” button to see it live</p>
            </div>
          </div>
          <button type="button" className="tutorial-close" onClick={onClose} aria-label="Close guide">
            <X size={18} />
          </button>
        </header>

        <div className="tutorial-body">
          <nav className="tutorial-nav" aria-label="Tutorial Chapters">
            {CHAPTERS.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                className={`tutorial-nav-item ${idx === activeIdx ? 'active' : ''}`}
                onClick={() => setActiveIdx(idx)}
              >
                <span className="nav-badge">{ch.badge}</span>
                <div>
                  <span className="nav-title">{ch.title}</span>
                  <span className="nav-sub">{ch.subtitle}</span>
                </div>
              </button>
            ))}
          </nav>

          <article className="tutorial-content">
            <div className="chapter-kicker">
              Chapter {chapter.badge} of 0{CHAPTERS.length}
            </div>
            <h3>{chapter.title}</h3>

            {chapter.id === 'intro' && (
              <>
                <blockquote className="book-quote">
                  “The isotropic vector matrix has already been introduced; we just didn’t know its name.”
                </blockquote>

                <p>
                  Have you ever seen a pyramid of <strong>oranges at a grocery store</strong> or stacked{' '}
                  <strong>cannonballs</strong>? Without thinking about math, grocers always pack spheres in
                  the tightest possible way. If you draw straight rods connecting the center of every sphere
                  to the neighbors it touches, that 3D web of rods is the{' '}
                  <strong>Isotropic Vector Matrix (IVM)</strong>.
                </p>

                <div className="concept-cards">
                  <div className="concept-card">
                    <strong>Isotropic</strong>
                    <span>Means “the same in every direction.” No axis is stretched or favored.</span>
                  </div>
                  <div className="concept-card">
                    <strong>Vector</strong>
                    <span>A line with direction and length. Every rod connecting two touching spheres has length 1.00.</span>
                  </div>
                  <div className="concept-card">
                    <strong>Matrix</strong>
                    <span>A repeating 3D lattice that can grow infinitely in every direction without gaps.</span>
                  </div>
                </div>

                <p>
                  Architect and inventor <strong>R. Buckminster Fuller</strong> noticed that nature doesn’t
                  build atoms, crystals, or bubbles out of rigid 90° boxes—it packs spheres and balances
                  equal-length forces at <strong>60°</strong> angles.
                </p>

                <div className="demo-actions">
                  <button
                    type="button"
                    className="demo-btn primary"
                    onClick={() =>
                      runAndPeek({
                        preset: 'vector-equilibrium',
                        frequency: 1,
                        sphereRadius: 0.5,
                        projectionMode: 'perspective',
                        sliceAxis: 'none',
                        visibility: {
                          spheres: true,
                          struts: true,
                          tetrahedra: false,
                          octahedra: false,
                          quadrayAxes: false,
                          cartesianRef: false,
                        },
                      })
                    }
                  >
                    <Play size={14} /> Try in 3D: Touching Oranges (Close-Packed Spheres)
                  </button>
                </div>
              </>
            )}

            {chapter.id === 'triangles' && (
              <>
                <p>
                  Imagine building a frame out of 4 drinking straws pinned at the corners into a{' '}
                  <strong>square</strong>. If you poke the side, it collapses into a flat diamond. Now build
                  a <strong>triangle</strong> out of 3 straws—no matter where you push, it refuses to bend!
                  A triangle is the <em>only</em> polygon that holds its shape by itself.
                </p>
                <p>
                  In 3D space, the same rule holds. Instead of stacking wobbly cubes, the IVM fills 100% of
                  space using just two rock-solid triangle-based shapes:
                </p>

                <div className="concept-cards two-col">
                  <div className="concept-card amber">
                    <strong>Tetrahedron (Amber)</strong>
                    <span>
                      A 4-faced pyramid made of 4 equilateral triangles. The simplest, strongest 3D cage
                      possible.
                    </span>
                  </div>
                  <div className="concept-card cyan">
                    <strong>Octahedron (Cyan)</strong>
                    <span>
                      Two 4-sided pyramids glued base-to-base (8 triangles total). It fills the exact
                      pockets left between tetrahedra.
                    </span>
                  </div>
                </div>

                <p>
                  Together, alternating tetrahedra and octahedra form the <strong>Octet Truss</strong>—the
                  ultralight space frame used in modern airport roofs, bridges, and geodesic structures. Even
                  better: if you slice the 3D matrix diagonally, you see flat <strong>2D sheets of triangles</strong>{' '}
                  stacked one on top of another!
                </p>

                <div className="demo-actions">
                  <button
                    type="button"
                    className="demo-btn primary"
                    onClick={() =>
                      runAndPeek({
                        preset: 'octet-truss',
                        frequency: 2,
                        sphereRadius: 0.16,
                        projectionMode: 'perspective',
                        sliceAxis: 'none',
                        visibility: {
                          spheres: true,
                          struts: true,
                          tetrahedra: true,
                          octahedra: true,
                        },
                      })
                    }
                  >
                    <Play size={14} /> Try in 3D: Octet Truss (Tetra + Octa)
                  </button>
                  <button
                    type="button"
                    className="demo-btn"
                    onClick={() =>
                      runAndPeek({
                        preset: 'octet-truss',
                        frequency: 2,
                        sphereRadius: 0.34,
                        sliceAxis: 'diagonal',
                        sliceMax: 0,
                        sliceSingleLayer: true,
                        visibility: {
                          spheres: true,
                          struts: true,
                          tetrahedra: false,
                          octahedra: false,
                        },
                      })
                    }
                  >
                    <Sparkles size={14} /> Peel One 2D Triangle Sheet (111 Hex)
                  </button>
                </div>
              </>
            )}

            {chapter.id === 'equilibrium' && (
              <>
                <p>
                  Pick one sphere in the middle of a tight pack and count how many neighbors touch it. The
                  answer is always <strong>12</strong>—6 around its equator, 3 nested in the pockets above,
                  and 3 nested in the pockets below.
                </p>
                <p>
                  When you connect those 12 outer sphere centers to each other and to the center sphere, you
                  get a shape called a <strong>Cuboctahedron</strong>. Buckminster Fuller named it the{' '}
                  <strong>Vector Equilibrium</strong> because the 12 spokes radiating from the center are the{' '}
                  <em>exact same length</em> as the 24 edges around its shell—every inward pull and outward
                  push balances to zero.
                </p>
                <p>
                  Around that central node, 8 tetrahedra meet at a point, and clustering 8 symmetric blocks
                  around it creates the famous <strong>64-Tetrahedron Matrix</strong>.
                </p>

                <div className="demo-actions">
                  <button
                    type="button"
                    className="demo-btn primary"
                    onClick={() =>
                      runAndPeek({
                        preset: 'vector-equilibrium',
                        frequency: 1,
                        sphereRadius: 0.28,
                        sliceAxis: 'none',
                        visibility: {
                          spheres: true,
                          struts: true,
                          tetrahedra: true,
                          octahedra: true,
                        },
                      })
                    }
                  >
                    <Play size={14} /> Try in 3D: Vector Equilibrium (12 Around 1)
                  </button>
                  <button
                    type="button"
                    className="demo-btn"
                    onClick={() =>
                      runAndPeek({
                        preset: 'star-matrix-64',
                        frequency: 1,
                        sphereRadius: 0.14,
                        sliceAxis: 'none',
                        visibility: {
                          spheres: true,
                          struts: true,
                          tetrahedra: true,
                          octahedra: false,
                        },
                      })
                    }
                  >
                    <Sparkles size={14} /> View 64-Tetrahedron Matrix
                  </button>
                </div>
              </>
            )}

            {chapter.id === 'quadray' && (
              <>
                <p>
                  In school, you learned <strong>Cartesian coordinates (X, Y, Z)</strong>—three perpendicular
                  rulers meeting at 90° corners, like the corner of a room. That works great for boxes and
                  skyscrapers, because boxes have 90° corners.
                </p>
                <p>
                  But spheres pack at <strong>60°</strong>, not 90°! If you describe close-packed spheres with
                  (X, Y, Z), you constantly run into messy decimals like <code>0.7071...</code> (1/√2).
                </p>
                <p>
                  <strong>Quadray coordinates (A, B, C, D)</strong> solve this using <strong>four</strong>{' '}
                  axes pointing from the center of a tetrahedron out toward its 4 corners. With Quadray, every
                  single sphere in the entire universe of the IVM has a clean{' '}
                  <strong>whole-number address</strong>—like <code>(2, 1, 1, 0)</code> for each of the 12
                  neighbors around the origin!
                </p>

                <div className="demo-actions">
                  <button
                    type="button"
                    className="demo-btn primary"
                    onClick={() =>
                      runAndPeek({
                        preset: 'vector-equilibrium',
                        frequency: 1,
                        sphereRadius: 0.22,
                        sliceAxis: 'none',
                        visibility: {
                          spheres: true,
                          struts: true,
                          tetrahedra: false,
                          octahedra: false,
                          quadrayAxes: true,
                          cartesianRef: true,
                        },
                      })
                    }
                  >
                    <Play size={14} /> Compare Quadray (A,B,C,D) vs. Cartesian (X,Y,Z)
                  </button>
                </div>
              </>
            )}

            {chapter.id === 'projections' && (
              <>
                <p>
                  Your monitor is completely flat (2D), yet the IVM lives in 3D space. Every 3D engine, game,
                  or CAD tool uses a <strong>4×4 Projection Matrix</strong> (shown in the top-right HUD) to
                  flatten 3D coordinates <code>(x, y, z)</code> into screen coordinates <code>(x, y)</code>:
                </p>

                <div className="concept-cards two-col">
                  <div className="concept-card">
                    <strong>1. Perspective (3D Orbit)</strong>
                    <span>
                      Like your eyes or a camera: objects shrink as they get farther away and parallel lines
                      meet at vanishing points.
                    </span>
                  </div>
                  <div className="concept-card">
                    <strong>2. True Isometric (Axonometric)</strong>
                    <span>
                      Parallel lines never shrink! We rotate 45° around Y and 35.26° around X so X, Y, and Z
                      split at equal 120° angles.
                    </span>
                  </div>
                  <div className="concept-card">
                    <strong>3. 2:1 Dimetric (Isometric Games)</strong>
                    <span>
                      Used in classic isometric pixel games (30° pitch): grid lines step neatly 2 pixels
                      across for every 1 pixel up—zero jagged stairs!
                    </span>
                  </div>
                  <div className="concept-card">
                    <strong>4. Oblique (Cabinet 45°)</strong>
                    <span>
                      Keeps the front XY face completely flat (like a 2D blueprint) while depth shears
                      diagonally up-right at 45°.
                    </span>
                  </div>
                </div>

                <div className="demo-actions">
                  <button
                    type="button"
                    className="demo-btn"
                    onClick={() =>
                      runAndPeek({
                        projectionMode: 'true-isometric',
                        visibility: { cartesianRef: true },
                      })
                    }
                  >
                    True Isometric (35.26°)
                  </button>
                  <button
                    type="button"
                    className="demo-btn"
                    onClick={() =>
                      runAndPeek({
                        projectionMode: 'dimetric-2-1',
                        visibility: { cartesianRef: true },
                      })
                    }
                  >
                    2:1 Dimetric (30°)
                  </button>
                  <button
                    type="button"
                    className="demo-btn"
                    onClick={() =>
                      runAndPeek({
                        projectionMode: 'oblique',
                        visibility: { cartesianRef: true },
                      })
                    }
                  >
                    Oblique Cabinet (45°)
                  </button>
                </div>
              </>
            )}

            {chapter.id === 'octad' && (
              <>
                <p>
                  In Edward Radev’s architectural research (<em>The Entelechial Self</em>), the IVM’s
                  nested cube and diagonal relationships reveal why projection angles change how symmetry
                  lines up:
                </p>

                <div className="concept-cards two-col">
                  <div className="concept-card">
                    <strong>1 : √2 Dual Nested Cubes (45°)</strong>
                    <span>
                      Take a unit cube (edge <code>1.0</code>) inside a second cube of edge{' '}
                      <code>√2 ≈ 1.4142</code> rotated <strong>45°</strong>. Their corners interleave
                      cleanly at <strong>22.5° / 45° / 135°</strong> (8-fold octad symmetry), unlike a
                      compressed <code>0.9428 : √2</code> tilted ratio (<code>26.57° / 126.87°</code>).
                    </span>
                  </div>
                  <div className="concept-card">
                    <strong>Face (√2) vs. Space Diagonal (√3)</strong>
                    <span>
                      A line across one square face has length <code>√2</code>, while a line straight
                      through a cube’s center corner-to-corner has length <code>√3</code>—forming the
                      exact <strong>35.264°</strong> true isometric angle!
                    </span>
                  </div>
                  <div className="concept-card amber">
                    <strong>270° Corner &amp; 6 Directions</strong>
                    <span>
                      At any cube corner, three 90° angles meet (<code>90° + 90° + 90° = 270°</code>),
                      and its three axes yield 6 directions (<code>±X, ±Y, ±Z</code>)—matching the 6
                      tips of an inscribed octahedron.
                    </span>
                  </div>
                  <div className="concept-card cyan">
                    <strong>Gradians (gon) &amp; 34 : 21 Spin</strong>
                    <span>
                      In surveying/gradian math, a right angle is <code>100 gon</code> (<code>1 gon = 0.9°</code>).
                      So <code>30°</code> dimetric is <code>33⅓ gon</code>, while Fibonacci counter-rotating
                      tetrahedra spin at <strong>34 CCW : 21 CW gon</strong> (<code>30.6° : 18.9°</code>).
                    </span>
                  </div>
                </div>

                <div className="demo-actions">
                  <button
                    type="button"
                    className="demo-btn primary"
                    onClick={() =>
                      runAndPeek({
                        preset: 'octad-dual-cube',
                        sphereRadius: 0.16,
                        octadMode: 'balanced',
                        spinPreset: 'octad-34-21',
                        projectionMode: 'perspective',
                        visibility: {
                          spheres: true,
                          struts: true,
                          tetrahedra: false,
                          octahedra: false,
                          octadDualCube: true,
                          cubeDiagonals: true,
                        },
                      })
                    }
                  >
                    <Play size={14} /> Try in 3D: 1 : √2 Octad &amp; 34:21 Spin
                  </button>
                  <button
                    type="button"
                    className="demo-btn"
                    onClick={() =>
                      runAndPeek({
                        preset: 'octad-dual-cube',
                        sphereRadius: 0.14,
                        octadMode: 'distorted',
                        spinPreset: 'kathara-33-11',
                        projectionMode: 'dimetric-2-1',
                        visibility: {
                          spheres: true,
                          struts: true,
                          tetrahedra: false,
                          octahedra: false,
                          octadDualCube: true,
                          cubeDiagonals: true,
                        },
                      })
                    }
                  >
                    <Sparkles size={14} /> Compare 0.9428 Tilted Dimetric
                  </button>
                </div>
              </>
            )}

            {chapter.id === 'parallels' && (
              <>
                <p>
                  Beyond single cubes, Edward Radev’s diagrams model how three interlocked cubic frames
                  and two parallel field quadrants interact:
                </p>

                <div className="concept-cards two-col">
                  <div className="concept-card amber">
                    <strong>Tri-Veca (Triquetra 6 | 6 | 6)</strong>
                    <span>
                      Three overlapping <strong>3D spheres</strong> arranged so each sphere’s surface
                      passes through the other two centers (distance = radius), each enclosed inside its
                      own aligned cube with <strong>6 local directions</strong> (<code>±X, ±Y, ±Z</code>)
                      for <code>3 × 6 = 18</code> vectors meeting at <code>270°</code> corners.
                    </span>
                  </div>
                  <div className="concept-card cyan">
                    <strong>Matter &amp; Anti-Matter Parallels</strong>
                    <span>
                      In balanced alignment (<code>1 : √2</code>), the <strong>Matter</strong> (amber)
                      and <strong>Anti-Matter</strong> (cyan) quadrants run <strong>45° parallel</strong>{' '}
                      through the <strong>Black Sun Zero Point</strong>, intersecting at{' '}
                      <code>135° / 22.5°</code> to form a <strong>157.5° unification spiral</strong>.
                    </span>
                  </div>
                  <div className="concept-card">
                    <strong>Distorted Separation (2, 5, 8, 11)</strong>
                    <span>
                      When crossing points <code>2, 5, 8, 11</code> lock to a <code>26.57° / 30°</code>{' '}
                      dimetric shift (<code>0.9428</code> inner ratio), the parallel quadrants split apart
                      at <code>126.87°</code> instead of synchronizing at the center.
                    </span>
                  </div>
                  <div className="concept-card">
                    <strong>Pentagonal Bipyramid &amp; 16-Axis</strong>
                    <span>
                      A 5-sided equatorial pentagon (<code>108°</code> interior, inscribed{' '}
                      <code>36°</code> pentagram) capped by upper and lower vertical apices, paired with
                      16 radial axes spaced every <code>22.5°</code>.
                    </span>
                  </div>
                </div>

                <div className="demo-actions">
                  <button
                    type="button"
                    className="demo-btn primary"
                    onClick={() =>
                      runAndPeek({
                        preset: 'matter-antimatter',
                        sphereRadius: 0.12,
                        octadMode: 'balanced',
                        visibility: {
                          spheres: true,
                          struts: false,
                          tetrahedra: false,
                          octahedra: false,
                          matterAntimatter: true,
                          triVeca: false,
                          bipyramid16Axis: false,
                        },
                      })
                    }
                  >
                    <Play size={14} /> Synchronized Matter / Anti-Matter (157.5° Spiral)
                  </button>
                  <button
                    type="button"
                    className="demo-btn"
                    onClick={() =>
                      runAndPeek({
                        preset: 'matter-antimatter',
                        sphereRadius: 0.12,
                        octadMode: 'distorted',
                        visibility: {
                          spheres: false,
                          struts: false,
                          tetrahedra: false,
                          octahedra: false,
                          matterAntimatter: true,
                        },
                      })
                    }
                  >
                    <Sparkles size={14} /> Separated Quadrants (0.9428 Tilt)
                  </button>
                  <button
                    type="button"
                    className="demo-btn"
                    onClick={() =>
                      runAndPeek({
                        preset: 'tri-veca-matrix',
                        sphereRadius: 0.14,
                        visibility: {
                          spheres: true,
                          struts: false,
                          tetrahedra: false,
                          octahedra: false,
                          triVeca: true,
                          matterAntimatter: false,
                        },
                      })
                    }
                  >
                    <Play size={14} /> Tri-Veca 6|6|6 (18 Vectors)
                  </button>
                  <button
                    type="button"
                    className="demo-btn"
                    onClick={() =>
                      runAndPeek({
                        preset: 'octad-dual-cube',
                        sphereRadius: 0.14,
                        visibility: {
                          spheres: true,
                          struts: true,
                          bipyramid16Axis: true,
                          triVeca: false,
                          matterAntimatter: false,
                        },
                      })
                    }
                  >
                    <Sparkles size={14} /> Pentagonal Bipyramid &amp; 16-Axis
                  </button>
                </div>
              </>
            )}

            {chapter.id === 'alchemology' && (
              <>
                <p>
                  Explore the remaining geometric and numerical models from <em>The Entelechial Self</em>:
                  the <strong>4D Tesseract</strong>, the <strong>Pen Analogy</strong>,{' '}
                  <strong>Human Sight Cones</strong>, <strong>36 Subharmonic Rings</strong>, and the{' '}
                  <strong>Alchemology</strong> Chaldean + Periodic atomic mass mapper.
                </p>

                <div className="concept-cards two-col">
                  <div className="concept-card">
                    <strong>The Pen Analogy &amp; 4D Tesseract</strong>
                    <span>
                      A pen’s tip is North and base is South—when vectors invert <code>180°</code>, the
                      pole flips with it. In 4D, each inner cube corner links via 8 W-struts to an outer{' '}
                      <code>√2</code> cube; use the <strong>4D W-Rotation</strong> slider to turn it in 4D!
                    </span>
                  </div>
                  <div className="concept-card">
                    <strong>30° Eye Cone &amp; 36 Harmonics</strong>
                    <span>
                      Human eyes track comfortably in a <code>30°</code> vertical cone (matching 30°
                      dimetric) and <code>126.87°</code> arc vs. the <code>135°</code> Octad arc. Each of
                      3 dimensions carries 12 subharmonics (<code>12 × 3 = 36</code>).
                    </span>
                  </div>
                  <div className="concept-card amber">
                    <strong>270.666 &amp; Lithium 0.1388 Bridge</strong>
                    <span>
                      <code>270°</code> = <code>90°+90°+90°</code> cube corner octant; <code>.666 = 2/3</code>{' '}
                      three-plane convergence. Meanwhile <code>√3.5 − √3 = 1.8708 − 1.7320 = 0.1388</code>{' '}
                      mirrors Lithium’s <code>6.94 × 2 = 13.88</code> harmonic bridge.
                    </span>
                  </div>
                  <div className="concept-card cyan">
                    <strong>Interactive Chaldean + Atomic Mass Lab</strong>
                    <input
                      type="text"
                      value={alchemInput}
                      onChange={(e) => setAlchemInput(e.target.value)}
                      placeholder="Type a word or name..."
                      className="alchem-input"
                    />
                    <div className="alchem-summary">
                      <span>Chaldean Sum: <strong>{alchemResult.chaldeanSum}</strong></span>
                      <span>Atomic Mass: <strong>{alchemResult.atomicMassTotal.toFixed(4)}</strong></span>
                    </div>
                    <div className="alchem-chips">
                      {alchemResult.entries.slice(0, 12).map((item, idx) => (
                        <span key={`${item.char}-${idx}`} className="alchem-chip">
                          {item.char}→{item.chaldean} ({item.symbol} {item.mass})
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="demo-actions">
                  <button
                    type="button"
                    className="demo-btn primary"
                    onClick={() =>
                      runAndPeek({
                        preset: 'gyro-bipyramid',
                        sphereRadius: 0.14,
                        visibility: {
                          spheres: true,
                          struts: false,
                          gyroBipyramid: true,
                          bipyramid16Axis: true,
                          octadDualCube: false,
                        },
                      })
                    }
                  >
                    <Play size={14} /> Bi-Gyroelongated Square Bipyramid
                  </button>
                  <button
                    type="button"
                    className="demo-btn"
                    onClick={() =>
                      runAndPeek({
                        preset: 'octad-dual-cube',
                        sphereRadius: 0.12,
                        visibility: {
                          spheres: false,
                          struts: false,
                          octadDualCube: true,
                          penAxis: true,
                          sightCones: true,
                          harmonics36: true,
                        },
                      })
                    }
                  >
                    <Sparkles size={14} /> Pen Axis, 30°/135° Sight Arcs &amp; 36 Rings
                  </button>
                </div>
              </>
            )}

            {chapter.id === 'glossary' && (
              <>
                <div className="glossary-list">
                  {GLOSSARY_ITEMS.map((item) => (
                    <div key={item.term} className="glossary-item">
                      <strong>{item.term}</strong>
                      <span>{item.meaning}</span>
                    </div>
                  ))}
                </div>

                <h4 className="refs-heading">References &amp; Further Reading</h4>
                <div className="refs-list">
                  {REFERENCE_LINKS.map((ref) => (
                    <a
                      key={ref.url}
                      href={ref.url}
                      target="_blank"
                      rel="noreferrer"
                      className="ref-link"
                    >
                      <div>
                        <span className="ref-title">{ref.label}</span>
                        <span className="ref-note">{ref.note}</span>
                      </div>
                      <ExternalLink size={14} />
                    </a>
                  ))}
                </div>
              </>
            )}
          </article>
        </div>

        <footer className="tutorial-footer">
          <button
            type="button"
            className="nav-step-btn"
            disabled={activeIdx === 0}
            onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
          >
            <ChevronLeft size={15} /> Previous
          </button>
          <div className="step-dots">
            {CHAPTERS.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                className={`step-dot ${idx === activeIdx ? 'active' : ''}`}
                onClick={() => setActiveIdx(idx)}
                aria-label={`Go to ${ch.title}`}
              />
            ))}
          </div>
          {activeIdx < CHAPTERS.length - 1 ? (
            <button
              type="button"
              className="nav-step-btn primary"
              onClick={() => setActiveIdx((i) => Math.min(CHAPTERS.length - 1, i + 1))}
            >
              Next <ChevronRight size={15} />
            </button>
          ) : (
            <button type="button" className="nav-step-btn primary" onClick={onClose}>
              Start Exploring
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
