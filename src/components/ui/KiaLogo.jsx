import React from 'react';

/**
 * Official KIA-Start Up Consult Brand Lockup
 * Faithfully matches the official "KIA | START UP CONSULT" gold (#E5A00D) identity
 * as a crisp transparent vector lockup (plus optional raster fallback via /kia-logo.jpg).
 */
export default function KiaLogo({ size = 'md', className = '' }) {
  const sizes = {
    sm: { kia: 'text-[20px]', rule: 'h-6', sub: 'text-[8.5px]', gap: 'gap-2.5' },
    md: { kia: 'text-[25px]', rule: 'h-7', sub: 'text-[10px]', gap: 'gap-3' },
    lg: { kia: 'text-[34px]', rule: 'h-9', sub: 'text-[12px]', gap: 'gap-3.5' }
  };
  const s = sizes[size] || sizes.md;

  return (
    <div
      className={`inline-flex items-center select-none ${s.gap} ${className}`}
      aria-label="KIA Start Up Consult"
    >
      <span
        className={`${s.kia} font-extrabold tracking-[-0.04em] leading-none`}
        style={{ color: '#E5A00D' }}
      >
        KIA
      </span>
      <span
        className={`w-[1.5px] ${s.rule} shrink-0 rounded-full`}
        style={{ backgroundColor: '#E5A00D' }}
        aria-hidden="true"
      />
      <div
        className={`${s.sub} font-extrabold uppercase tracking-[0.06em] leading-[1.2] text-left`}
        style={{ color: '#E5A00D' }}
      >
        <span className="block">Start Up</span>
        <span className="block">Consult</span>
      </div>
    </div>
  );
}
