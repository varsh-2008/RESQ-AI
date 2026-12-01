import React from 'react';
import {
  Activity,
  AlertOctagon,
  Building2,
  Car,
  Cpu,
  MapPin,
  RotateCcw,
  ScanSearch,
  Users,
  Waypoints,
} from 'lucide-react';
import { DEMO_AFFECTED_ZONES } from '../data/demoScenario';
import { IncidentAssessment } from '../types/disaster';
import { DataOriginBadge, DecisionSupportBanner, SeverityBadge } from './SharedBadges';

interface DashboardViewProps {
  incidents: IncidentAssessment[];
  showDemoOverlay: boolean;
  onToggleDemoOverlay: (val: boolean) => void;
  onRestoreDemo: () => void;
  onNavigateAnalyze: () => void;
  onNavigateMap: () => void;
  onSelectIncidentForAgents: (incidentId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  incidents,
  showDemoOverlay,
  onToggleDemoOverlay,
  onRestoreDemo,
  onNavigateAnalyze,
  onNavigateMap,
  onSelectIncidentForAgents,
}) => {
  const visibleIncidents = showDemoOverlay ? incidents : incidents.filter((i) => !i.isDemoData);

  const totalPeople = visibleIncidents.reduce(
    (sum, i) => sum + i.detections.filter((d) => d.category === 'PERSON').length,
    0,
  );
  const totalVehicles = visibleIncidents.reduce(
    (sum, i) => sum + i.detections.filter((d) => d.category === 'VEHICLE').length,
    0,
  );
  const totalBuildings = visibleIncidents.reduce(
    (sum, i) => sum + i.detections.filter((d) => d.category === 'BUILDING').length,
    0,
  );
  const blockedCount = visibleIncidents.reduce(
    (sum, i) => sum + i.potentiallyBlockedRoutes.length,
    0,
  );
  const avgRisk =
    visibleIncidents.length > 0
      ? Math.round(visibleIncidents.reduce((sum, i) => sum + i.riskScore, 0) / visibleIncidents.length)
      : 0;
  const highestSeverity =
    visibleIncidents.find((i) => i.severity === 'CRITICAL')?.severity ??
    visibleIncidents.find((i) => i.severity === 'HIGH')?.severity ??
    visibleIncidents[0]?.severity ??
    'LOW';

  const sortedQueue = [...visibleIncidents].sort((a, b) => b.riskScore - a.riskScore);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-cmd-surface border border-cmd-border rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">
              Disaster Command Overview
            </h1>
            <SeverityBadge severity={highestSeverity} />
            <DataOriginBadge isDemo={showDemoOverlay && visibleIncidents.every((i) => i.isDemoData)} />
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Real-time telemetry across {visibleIncidents.length} active assessment(s) and{' '}
            {showDemoOverlay ? DEMO_AFFECTED_ZONES.length : visibleIncidents.length} monitored sector(s).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-cmd-navy border border-cmd-border text-xs font-medium text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={showDemoOverlay}
              onChange={(e) => onToggleDemoOverlay(e.target.checked)}
              className="accent-cmd-cyan rounded"
            />
            Show Demo Drill Layer
          </label>
          <button
            type="button"
            onClick={onRestoreDemo}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cmd-high hover:bg-cmd-border text-xs font-medium text-slate-200 transition"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cmd-cyan" />
            Restore Demo
          </button>
          <button
            type="button"
            onClick={onNavigateAnalyze}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cmd-cyan hover:bg-cyan-300 text-slate-950 font-semibold text-xs transition"
          >
            <ScanSearch className="w-4 h-4" />
            Analyze Media
          </button>
          <button
            type="button"
            onClick={onNavigateMap}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cmd-blue hover:bg-blue-500 text-white font-semibold text-xs transition"
          >
            <MapPin className="w-4 h-4" />
            Live Map
          </button>
        </div>
      </div>

      <DecisionSupportBanner />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard
          label="Avg Risk Index"
          value={`${avgRisk}/100`}
          sub={`Peak: ${highestSeverity}`}
          icon={<Activity className="w-5 h-5 text-cmd-red" />}
          accent="border-cmd-red/40"
        />
        <StatCard
          label="Detected People"
          value={String(totalPeople)}
          sub="Exposed / stranded"
          icon={<Users className="w-5 h-5 text-cmd-cyan" />}
          accent="border-cmd-cyan/40"
        />
        <StatCard
          label="Vehicles Flagged"
          value={String(totalVehicles)}
          sub="Stalled / hazard area"
          icon={<Car className="w-5 h-5 text-cmd-blue" />}
          accent="border-cmd-blue/40"
        />
        <StatCard
          label="Structures"
          value={String(totalBuildings)}
          sub="Visible in sectors"
          icon={<Building2 className="w-5 h-5 text-cmd-emerald" />}
          accent="border-cmd-emerald/40"
        />
        <StatCard
          label="Blocked Routes"
          value={String(blockedCount)}
          sub="Potential obstructions"
          icon={<Waypoints className="w-5 h-5 text-cmd-amber" />}
          accent="border-cmd-amber/40"
        />
      </div>

      <div className="bg-cmd-surface border border-cmd-border rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Prioritized Rescue Queue
            </h2>
            <p className="text-xs text-slate-400">
              Ranked by Risk Assessment Agent score. Click any incident to inspect full 6-agent trace.
            </p>
          </div>
          <span className="text-xs font-mono text-cmd-cyan">
            {sortedQueue.length} ACTIVE ITEM(S)
          </span>
        </div>

        {sortedQueue.length === 0 ? (
          <div className="p-8 text-center rounded-xl border border-dashed border-cmd-border text-slate-400 text-sm">
            No user-uploaded incidents yet and Demo Drill Layer is hidden. Upload disaster imagery in{' '}
            <button
              type="button"
              onClick={onNavigateAnalyze}
              className="text-cmd-cyan underline font-medium"
            >
              Analyze Media
            </button>{' '}
            or re-enable the Demo Drill Layer.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {sortedQueue.map((inc) => (
              <div
                key={inc.id}
                className="p-4 rounded-xl bg-cmd-navy border border-cmd-border hover:border-cmd-cyan/60 transition flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-cmd-high font-mono text-xs font-bold text-white">
                        {inc.priority}
                      </span>
                      <SeverityBadge severity={inc.severity} />
                      <DataOriginBadge isDemo={inc.isDemoData} />
                    </div>
                    <h3 className="font-display font-semibold text-base text-white mt-2 truncate">
                      {inc.title}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {inc.zoneName} • {inc.mediaKind} •{' '}
                      {inc.coordinates
                        ? `${inc.coordinates.latitude.toFixed(4)}, ${inc.coordinates.longitude.toFixed(4)} (${inc.coordinates.source})`
                        : 'No verified GPS (omitted)'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xl font-bold text-cmd-cyan">{inc.riskScore}</div>
                    <div className="text-[10px] font-mono text-slate-400">RISK / 100</div>
                  </div>
                </div>

                {inc.evidenceReasons[0] && (
                  <p className="text-xs text-slate-300 bg-cmd-surface/70 rounded-lg p-2.5 border border-cmd-border/60">
                    {inc.evidenceReasons[0]}
                  </p>
                )}

                {inc.uncertaintyMessage && (
                  <div className="flex items-center gap-2 text-[11px] text-cmd-amber">
                    <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
                    <span>{inc.uncertaintyMessage}</span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-cmd-border/60 text-xs">
                  <span className="text-slate-400 font-mono">
                    {inc.detections.length} detection(s) • Flood{' '}
                    {Math.round(inc.pixelMetrics.floodWaterRatio * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectIncidentForAgents(inc.id)}
                    className="inline-flex items-center gap-1.5 text-cmd-cyan hover:text-cyan-300 font-semibold"
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    Inspect 6-Agent Trace
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const StatCard: React.FC<{
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  accent: string;
}> = ({ label, value, sub, icon, accent }) => (
  <div className={`bg-cmd-surface border ${accent} rounded-2xl p-4 flex flex-col justify-between gap-2`}>
    <div className="flex items-center justify-between">
      <span className="text-xs font-medium text-slate-400">{label}</span>
      {icon}
    </div>
    <div>
      <div className="font-display text-2xl font-bold text-white">{value}</div>
      <div className="text-[11px] text-slate-400 mt-0.5">{sub}</div>
    </div>
  </div>
);
