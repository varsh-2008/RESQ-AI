import React from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { DetectedObject, DetectionCategory, SeverityLevel } from '../types/disaster';

export const SeverityBadge: React.FC<{ severity: SeverityLevel }> = ({ severity }) => {
  const styles: Record<SeverityLevel, string> = {
    CRITICAL: 'bg-cmd-red/20 text-cmd-red border-cmd-red/50',
    HIGH: 'bg-cmd-amber/20 text-cmd-amber border-cmd-amber/50',
    MODERATE: 'bg-cmd-blue/20 text-cmd-blue border-cmd-blue/50',
    LOW: 'bg-cmd-emerald/20 text-cmd-emerald border-cmd-emerald/50',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${styles[severity]}`}
    >
      {severity}
    </span>
  );
};

export const DataOriginBadge: React.FC<{ isDemo: boolean }> = ({ isDemo }) => (
  <span
    className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
      isDemo
        ? 'bg-cmd-amber/15 text-cmd-amber border-cmd-amber/40'
        : 'bg-cmd-cyan/15 text-cmd-cyan border-cmd-cyan/40'
    }`}
  >
    {isDemo ? 'DEMO / SIMULATED' : 'LIVE CV ANALYSIS'}
  </span>
);

export const DecisionSupportBanner: React.FC = () => (
  <div className="flex items-start gap-3 p-3.5 rounded-xl bg-cmd-amber/10 border border-cmd-amber/35 text-xs text-slate-200">
    <ShieldAlert className="w-4 h-4 text-cmd-amber shrink-0 mt-0.5" />
    <div>
      <span className="font-semibold text-cmd-amber">AI Decision Support Only:</span> Outputs are
      automated triage estimates derived from visible imagery and pixel heuristics — not verified
      field engineering or official emergency dispatch orders.
    </div>
  </div>
);

export const UncertaintyAlert: React.FC<{ message: string }> = ({ message }) => (
  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-cmd-amber/15 border border-cmd-amber/40 text-xs text-amber-100">
    <AlertTriangle className="w-4 h-4 text-cmd-amber shrink-0 mt-0.5" />
    <span>{message}</span>
  </div>
);

const CATEGORY_COLORS: Record<DetectionCategory, string> = {
  PERSON: '#FF3B5C',
  VEHICLE: '#00E5FF',
  BOAT: '#10B981',
  BUILDING: '#3B82F6',
  DEBRIS: '#FF9100',
  FLOODWATER: '#38BDF8',
  OTHER: '#94A3B8',
};

export const DetectionOverlayCanvas: React.FC<{
  imageSrc: string;
  detections: DetectedObject[];
  alt: string;
}> = ({ imageSrc, detections, alt }) => {
  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-cmd-border bg-cmd-navy">
      <img src={imageSrc} alt={alt} className="w-full h-auto block select-none" />
      <div className="pointer-events-none absolute inset-0">
        {detections.map((det) => {
          const color = CATEGORY_COLORS[det.category] ?? '#00E5FF';
          const leftPct = Math.max(0, Math.min(100, det.boundingBox.left * 100));
          const topPct = Math.max(0, Math.min(100, det.boundingBox.top * 100));
          const widthPct = Math.max(2, Math.min(100 - leftPct, (det.boundingBox.right - det.boundingBox.left) * 100));
          const heightPct = Math.max(2, Math.min(100 - topPct, (det.boundingBox.bottom - det.boundingBox.top) * 100));

          return (
            <div
              key={det.id}
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                width: `${widthPct}%`,
                height: `${heightPct}%`,
                borderColor: color,
              }}
              className="absolute border-2 rounded-sm shadow-sm"
            >
              <span
                style={{ backgroundColor: color }}
                className="inline-block px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-950 leading-none rounded-br"
              >
                {det.label} {Math.round(det.confidence * 100)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
