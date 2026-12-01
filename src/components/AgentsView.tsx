import React from 'react';
import { AlertTriangle, CheckCircle2, Cpu, Route, ShieldAlert, Truck } from 'lucide-react';
import { IncidentAssessment } from '../types/disaster';
import {
  DataOriginBadge,
  DecisionSupportBanner,
  SeverityBadge,
  UncertaintyAlert,
} from './SharedBadges';

interface AgentsViewProps {
  incidents: IncidentAssessment[];
  selectedIncidentId: string | null;
  onSelectIncident: (id: string) => void;
}

export const AgentsView: React.FC<AgentsViewProps> = ({
  incidents,
  selectedIncidentId,
  onSelectIncident,
}) => {
  const active =
    incidents.find((i) => i.id === selectedIncidentId) ?? incidents[0] ?? null;

  if (!active) {
    return (
      <div className="p-8 rounded-2xl bg-cmd-surface border border-cmd-border text-center text-slate-400 text-sm">
        No incidents available. Analyze an image or video first to inspect the 6-agent workflow.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-cmd-surface border border-cmd-border rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              6-Agent Orchestration &amp; Decision Support
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Structured handoffs between Vision, Disaster Assessment, Geospatial, Risk, Rescue,
              and Resource Planning agents.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <SeverityBadge severity={active.severity} />
            <DataOriginBadge isDemo={active.isDemoData} />
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {incidents.map((inc) => (
            <button
              key={inc.id}
              type="button"
              onClick={() => onSelectIncident(inc.id)}
              className={`shrink-0 px-3 py-2 rounded-xl text-xs font-medium border transition ${
                inc.id === active.id
                  ? 'bg-cmd-cyan/15 text-cmd-cyan border-cmd-cyan'
                  : 'bg-cmd-navy text-slate-300 border-cmd-border hover:border-slate-500'
              }`}
            >
              [{inc.priority}] {inc.title}
            </button>
          ))}
        </div>
      </div>

      <DecisionSupportBanner />
      {active.uncertaintyMessage && <UncertaintyAlert message={active.uncertaintyMessage} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-cmd-surface border border-cmd-border rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-white">Risk Score Waterfall</h2>
            <span className="font-mono text-lg font-bold text-cmd-cyan">
              {active.riskScore} / 100
            </span>
          </div>
          <div className="space-y-3">
            {active.riskFactors.map((rf) => {
              const pct = Math.min(100, Math.round((rf.scoreContribution / Math.max(1, rf.maxScore)) * 100));
              return (
                <div key={rf.name} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-200">{rf.name}</span>
                    <span className="font-mono text-cmd-cyan">
                      +{rf.scoreContribution}/{rf.maxScore}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-cmd-navy overflow-hidden">
                    <div className="h-full bg-cmd-cyan rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-[11px] text-slate-400">{rf.explanation}</p>
                </div>
              );
            })}
          </div>

          {active.potentiallyBlockedRoutes.length > 0 && (
            <div className="p-3.5 rounded-xl bg-cmd-red/10 border border-cmd-red/35 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-cmd-red">
                <Route className="w-4 h-4" />
                Potentially Inaccessible Routes
              </div>
              {active.potentiallyBlockedRoutes.map((route, idx) => (
                <p key={idx} className="text-xs text-rose-100">
                  &bull; {route}
                </p>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-cmd-surface border border-cmd-border rounded-2xl p-5 space-y-3">
          <h2 className="font-display font-semibold text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cmd-cyan" />
            Multi-Agent Execution Trace
          </h2>
          {active.agentTraces.length === 0 ? (
            <p className="text-xs text-slate-400">
              No trace log recorded for this demo item; run Analyze Media for a live trace.
            </p>
          ) : (
            <div className="space-y-2.5">
              {active.agentTraces.map((step) => (
                <div
                  key={step.agentName}
                  className="p-3.5 rounded-xl bg-cmd-navy border border-cmd-border space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-white">{step.agentName}</div>
                      <div className="text-[11px] text-slate-400">{step.role}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-slate-400">{step.durationMs}ms</span>
                      {step.status === 'COMPLETED' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-cmd-emerald">
                          <CheckCircle2 className="w-3.5 h-3.5" /> OK
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-cmd-amber">
                          <AlertTriangle className="w-3.5 h-3.5" /> UNCERTAIN
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-200">{step.summary}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(step.structuredOutput).map(([k, v]) => (
                      <span
                        key={k}
                        className="px-2 py-0.5 rounded bg-cmd-surface border border-cmd-border font-mono text-[10px] text-cmd-cyan"
                      >
                        {k}={v}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-cmd-surface border border-cmd-border rounded-2xl p-5 space-y-3">
          <h2 className="font-display font-semibold text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-cmd-amber" />
            Prioritized Rescue Recommendations (Decision Support)
          </h2>
          {active.rescueRecommendations.map((rec) => (
            <div
              key={rec.id}
              className="p-4 rounded-xl bg-cmd-navy border border-cmd-border space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-white">{rec.title}</span>
                <span className="px-2 py-0.5 rounded bg-cmd-high font-mono text-xs font-bold text-cmd-cyan">
                  {rec.priority}
                </span>
              </div>
              <p className="text-xs text-slate-300">{rec.rationale}</p>
              {rec.inaccessibleRouteWarning && (
                <p className="text-[11px] text-cmd-amber font-medium">
                  Route Warning: {rec.inaccessibleRouteWarning}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="bg-cmd-surface border border-cmd-border rounded-2xl p-5 space-y-3">
          <h2 className="font-display font-semibold text-white flex items-center gap-2">
            <Truck className="w-4 h-4 text-cmd-emerald" />
            Resource Allocation Plan
          </h2>
          {active.resourceAllocations.map((res, idx) => {
            const pct = Math.min(
              100,
              Math.round((res.allocatedUnits / Math.max(1, res.availableUnits)) * 100),
            );
            return (
              <div
                key={idx}
                className="p-4 rounded-xl bg-cmd-navy border border-cmd-border space-y-2"
              >
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-white">{res.resourceType}</span>
                  <span className="font-mono text-cmd-emerald">
                    {res.allocatedUnits} / {res.availableUnits} units
                  </span>
                </div>
                <div className="h-2 rounded-full bg-cmd-surface overflow-hidden">
                  <div className="h-full bg-cmd-emerald rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <p className="text-[11px] text-slate-400">{res.deploymentRationale}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
