import React from 'react';

/**
 * Crisp Retina-sharp SVG Radial Gauge for Readiness Scores & Collection Rates.
 */
export function RadialGauge({
  value = 0,
  max = 100,
  size = 88,
  strokeWidth = 7,
  color = '#059669',
  trackColor = '#e2e8f0',
  label = '',
  sublabel = ''
}) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.max(0, Math.min(safeMax, Number(value) || 0));
  const pct = clamped / safeMax;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct);

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 0.5s cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
        <span className="tabular-nums font-semibold text-slate-900" style={{ fontSize: size * 0.22 }}>
          {label || `${Math.round(pct * 100)}%`}
        </span>
        {sublabel && (
          <span className="text-[10px] font-medium text-slate-400 mt-0.5">{sublabel}</span>
        )}
      </div>
    </div>
  );
}
