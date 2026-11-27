import { useMemo } from 'react';
import type { AngleUnit } from '../ivm/types';
import { toRowMajorGrid } from '../math/mat4';
import {
  composeProjectionMatrix,
  degToGon,
  getProjectedBasisVectors,
  type ProjectionParams,
} from '../projection/projectionMatrix';

interface MatrixHudProps {
  projection: ProjectionParams;
  angleUnit: AngleUnit;
  visible: boolean;
  onToggle: () => void;
}

/**
 * Floating 2D overlay showing the composed 4x4 projection matrix (SO #44498366)
 * and live 2D projected basis vectors for Cartesian (X,Y,Z) and Quadray (A,B,C,D).
 */
export function MatrixHud({ projection, angleUnit, visible, onToggle }: MatrixHudProps) {
  const matrixRows = useMemo(() => {
    const m = composeProjectionMatrix(projection);
    return toRowMajorGrid(m);
  }, [projection]);

  const basis = useMemo(
    () => getProjectedBasisVectors(projection.alphaDeg, projection.betaDeg, projection.mode),
    [projection.alphaDeg, projection.betaDeg, projection.mode],
  );

  if (!visible) {
    return (
      <button className="hud-collapsed-btn" onClick={onToggle} type="button">
        Show 4×4 Matrix HUD
      </button>
    );
  }

  const cx = 56;
  const cy = 56;
  const vecScale = 40;

  return (
    <div className="matrix-hud">
      <div className="matrix-hud-header">
        <div>
          <span className="hud-title">Projection Matrix</span>
          <span className="hud-subtitle">
            {angleUnit === 'gon'
              ? `M = S·T·Rx(${degToGon(projection.alphaDeg).toFixed(2)} gon)·Ry(${degToGon(projection.betaDeg).toFixed(2)} gon)`
              : `M = S·T·Rx(${projection.alphaDeg.toFixed(1)}°)·Ry(${projection.betaDeg.toFixed(1)}°)`}
          </span>
        </div>
        <button className="icon-btn" onClick={onToggle} title="Hide HUD" type="button">
          ×
        </button>
      </div>

      <div className="matrix-hud-body">
        <div className="matrix-grid" aria-label="4x4 Projection Matrix">
          {matrixRows.map((row, rIdx) => (
            <div className="matrix-row" key={rIdx}>
              {row.map((val, cIdx) => (
                <span className="matrix-cell" key={cIdx}>
                  {formatNum(val)}
                </span>
              ))}
            </div>
          ))}
        </div>

        <div className="basis-viz">
          <svg width={112} height={112} viewBox="0 0 112 112" className="basis-svg">
            <circle cx={cx} cy={cy} r={42} className="basis-ring" />
            <line x1={cx - 46} y1={cy} x2={cx + 46} y2={cy} className="basis-crosshair" />
            <line x1={cx} y1={cy - 46} x2={cx} y2={cy + 46} className="basis-crosshair" />

            {basis.quadray.map((b) => {
              const x2 = cx + b.v.x * vecScale;
              const y2 = cy - b.v.y * vecScale;
              return (
                <g key={b.label} opacity={0.75}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={x2}
                    y2={y2}
                    stroke={b.color}
                    strokeWidth={1.3}
                    strokeDasharray="3 2"
                  />
                  <text
                    x={cx + b.v.x * (vecScale + 8)}
                    y={cy - b.v.y * (vecScale + 8) + 3}
                    fill={b.color}
                    fontSize="8.5"
                    textAnchor="middle"
                  >
                    {b.label}
                  </text>
                </g>
              );
            })}

            {basis.cartesian.map((b) => {
              const x2 = cx + b.v.x * vecScale;
              const y2 = cy - b.v.y * vecScale;
              return (
                <g key={b.label}>
                  <line x1={cx} y1={cy} x2={x2} y2={y2} stroke={b.color} strokeWidth={2} />
                  <circle cx={x2} cy={y2} r={2.2} fill={b.color} />
                  <text
                    x={cx + b.v.x * (vecScale + 10)}
                    y={cy - b.v.y * (vecScale + 10) + 3}
                    fill={b.color}
                    fontSize="9.5"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    {b.label}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="basis-legend">
            <span>RGB = Cartesian</span>
            <span>ABCD = Quadray</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatNum(n: number): string {
  const cleaned = Math.abs(n) < 1e-4 ? 0 : n;
  return cleaned.toFixed(2);
}
