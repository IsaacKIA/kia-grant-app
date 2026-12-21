import React from 'react';

export default function ViewSkeleton() {
  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Skeleton */}
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-3 w-28 rounded bg-slate-200/80" />
          <div className="h-6 w-56 rounded bg-slate-200/90" />
        </div>
        <div className="h-9 w-32 rounded-lg bg-slate-200/80" />
      </div>

      {/* KPI Row Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="bg-white rounded-xl p-5 border border-slate-200/80 space-y-3">
            <div className="h-3 w-24 rounded bg-slate-200/80" />
            <div className="h-7 w-20 rounded bg-slate-200/90" />
            <div className="h-3 w-full rounded bg-slate-100" />
          </div>
        ))}
      </div>

      {/* Table / Card Skeleton */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-5 space-y-4">
        <div className="h-4 w-44 rounded bg-slate-200/80" />
        <div className="space-y-2.5">
          {[0, 1, 2, 3, 4].map(i => (
            <div key={i} className="h-10 w-full rounded-lg bg-slate-100/90" />
          ))}
        </div>
      </div>
    </div>
  );
}
