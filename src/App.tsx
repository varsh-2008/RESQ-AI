import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Cpu,
  Download,
  LayoutDashboard,
  MapPin,
  ScanSearch,
  ShieldAlert,
} from 'lucide-react';
import { AnalyzeMediaView } from './components/AnalyzeMediaView';
import { AgentsView } from './components/AgentsView';
import { CompareView } from './components/CompareView';
import { DashboardView } from './components/DashboardView';
import { ExportView } from './components/ExportView';
import { MapView } from './components/MapView';
import { buildDemoIncidents } from './data/demoScenario';
import { loadStoredIncidents, saveStoredIncidents } from './services/storageService';
import { IncidentAssessment } from './types/disaster';

type NavTab = 'dashboard' | 'analyze' | 'map' | 'agents' | 'compare' | 'export';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Command', icon: LayoutDashboard },
  { id: 'analyze', label: 'Analyze', icon: ScanSearch },
  { id: 'map', label: 'Map', icon: MapPin },
  { id: 'agents', label: 'Agents', icon: Cpu },
  { id: 'compare', label: 'Compare', icon: ArrowLeftRight },
  { id: 'export', label: 'Export', icon: Download },
];

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [incidents, setIncidents] = useState<IncidentAssessment[]>(() => loadStoredIncidents());
  const [showDemoOverlay, setShowDemoOverlay] = useState(true);
  const [selectedAgentIncidentId, setSelectedAgentIncidentId] = useState<string | null>(
    () => loadStoredIncidents()[0]?.id ?? null,
  );

  useEffect(() => {
    saveStoredIncidents(incidents);
  }, [incidents]);

  const handleIncidentCreated = (newInc: IncidentAssessment) => {
    setIncidents((prev) => [newInc, ...prev]);
    setSelectedAgentIncidentId(newInc.id);
  };

  const handleDeleteIncident = (id: string) => {
    setIncidents((prev) => prev.filter((i) => i.id !== id));
    if (selectedAgentIncidentId === id) {
      setSelectedAgentIncidentId(null);
    }
  };

  const handleRestoreDemo = () => {
    setIncidents((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      const demos = buildDemoIncidents().filter((d) => !existingIds.has(d.id));
      return [...prev, ...demos];
    });
    setShowDemoOverlay(true);
  };

  return (
    <div className="min-h-screen bg-cmd-void text-slate-100 flex flex-col md:flex-row">
      {/* Desktop / Laptop Sidebar Navigation */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-cmd-navy border-r border-cmd-border z-20">
        <div className="p-5 border-b border-cmd-border flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cmd-cyan/15 border border-cmd-cyan/40 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5 text-cmd-cyan" />
          </div>
          <div>
            <div className="font-display font-bold text-lg tracking-tight text-white leading-none">
              RESQ AI
            </div>
            <div className="text-[10px] font-mono text-cmd-cyan mt-1">DISASTER COMMAND</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-cmd-cyan/15 text-cmd-cyan border border-cmd-cyan/40'
                    : 'text-slate-300 hover:bg-cmd-surface hover:text-white border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 m-3 rounded-xl bg-cmd-surface border border-cmd-border text-[11px] text-slate-400 space-y-1">
          <div className="font-mono font-semibold text-slate-200">SECURITY &amp; AI GUARDRAILS</div>
          <p>Client-side TFJS CV &bull; Magic-byte validation &bull; Decision support only</p>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-20 bg-cmd-navy/95 backdrop-blur border-b border-cmd-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-5 h-5 text-cmd-cyan" />
          <span className="font-display font-bold text-base text-white">RESQ AI</span>
        </div>
        <span className="text-[10px] font-mono text-cmd-cyan px-2 py-0.5 rounded bg-cmd-cyan/10 border border-cmd-cyan/30">
          COMMAND WEB
        </span>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 md:pl-64 pb-20 md:pb-8">
        <div className="max-w-7xl mx-auto p-4 sm:p-6">
          {activeTab === 'dashboard' && (
            <DashboardView
              incidents={incidents}
              showDemoOverlay={showDemoOverlay}
              onToggleDemoOverlay={setShowDemoOverlay}
              onRestoreDemo={handleRestoreDemo}
              onNavigateAnalyze={() => setActiveTab('analyze')}
              onNavigateMap={() => setActiveTab('map')}
              onSelectIncidentForAgents={(id) => {
                setSelectedAgentIncidentId(id);
                setActiveTab('agents');
              }}
            />
          )}

          {activeTab === 'analyze' && (
            <AnalyzeMediaView
              onIncidentCreated={handleIncidentCreated}
              onInspectAgents={(id) => {
                setSelectedAgentIncidentId(id);
                setActiveTab('agents');
              }}
            />
          )}

          {activeTab === 'map' && (
            <MapView incidents={incidents} showDemoOverlay={showDemoOverlay} />
          )}

          {activeTab === 'agents' && (
            <AgentsView
              incidents={incidents}
              selectedIncidentId={selectedAgentIncidentId}
              onSelectIncident={setSelectedAgentIncidentId}
            />
          )}

          {activeTab === 'compare' && <CompareView />}

          {activeTab === 'export' && (
            <ExportView incidents={incidents} onDeleteIncident={handleDeleteIncident} />
          )}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-cmd-navy/95 backdrop-blur border-t border-cmd-border grid grid-cols-6">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`py-2.5 flex flex-col items-center justify-center gap-1 text-[10px] font-medium ${
                active ? 'text-cmd-cyan' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default App;
