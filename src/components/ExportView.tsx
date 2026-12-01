import React, { useMemo, useState } from 'react';
import { Download, FileCode2, FileSpreadsheet, Trash2 } from 'lucide-react';
import { exportToCsv, exportToGeoJson, triggerBrowserDownload } from '../services/exporter';
import { IncidentAssessment } from '../types/disaster';
import { DataOriginBadge, SeverityBadge } from './SharedBadges';

interface ExportViewProps {
  incidents: IncidentAssessment[];
  onDeleteIncident: (id: string) => void;
}

export const ExportView: React.FC<ExportViewProps> = ({ incidents, onDeleteIncident }) => {
  const [format, setFormat] = useState<'CSV' | 'GEOJSON'>('CSV');
  const [includeDemo, setIncludeDemo] = useState(true);

  const exportSet = useMemo(
    () => (includeDemo ? incidents : incidents.filter((i) => !i.isDemoData)),
    [incidents, includeDemo],
  );

  const previewText = useMemo(
    () => (format === 'CSV' ? exportToCsv(exportSet) : exportToGeoJson(exportSet)),
    [exportSet, format],
  );

  const handleDownload = () => {
    const ext = format === 'CSV' ? 'csv' : 'geojson';
    const mime = format === 'CSV' ? 'text/csv;charset=utf-8' : 'application/geo+json;charset=utf-8';
    triggerBrowserDownload(`resq_ai_export_${Date.now()}.${ext}`, previewText, mime);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-cmd-surface border border-cmd-border rounded-2xl p-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Structured Data Export (CSV &amp; GeoJSON)
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Exports object class, confidence, bounding box, verified coordinates (null when
            unavailable), timestamp, severity, and priority. CSV cells neutralize formula injection.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownload}
          disabled={exportSet.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cmd-cyan hover:bg-cyan-300 text-slate-950 font-semibold text-xs transition disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          Download .{format.toLowerCase()}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-cmd-surface border border-cmd-border rounded-2xl p-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFormat('CSV')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
              format === 'CSV'
                ? 'bg-cmd-cyan/15 text-cmd-cyan border-cmd-cyan'
                : 'bg-cmd-navy text-slate-300 border-cmd-border'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            CSV (RFC 4180)
          </button>
          <button
            type="button"
            onClick={() => setFormat('GEOJSON')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
              format === 'GEOJSON'
                ? 'bg-cmd-cyan/15 text-cmd-cyan border-cmd-cyan'
                : 'bg-cmd-navy text-slate-300 border-cmd-border'
            }`}
          >
            <FileCode2 className="w-4 h-4" />
            GeoJSON (RFC 7946)
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={includeDemo}
            onChange={(e) => setIncludeDemo(e.target.checked)}
            className="accent-cmd-cyan"
          />
          Include Demo Scenario Records ({incidents.filter((i) => i.isDemoData).length})
        </label>
      </div>

      <div className="bg-cmd-surface border border-cmd-border rounded-2xl p-4 space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
          <span>EXPORT PREVIEW ({exportSet.length} INCIDENT(S))</span>
          <span>{previewText.length} BYTES</span>
        </div>
        <pre className="p-4 rounded-xl bg-cmd-void border border-cmd-border text-[11px] font-mono text-cyan-200 overflow-x-auto max-h-80">
          {previewText}
        </pre>
      </div>

      <div className="bg-cmd-surface border border-cmd-border rounded-2xl p-5 space-y-3">
        <h2 className="font-display font-semibold text-white">
          Stored Local Incidents ({incidents.length})
        </h2>
        <div className="space-y-2">
          {incidents.map((inc) => (
            <div
              key={inc.id}
              className="p-3 rounded-xl bg-cmd-navy border border-cmd-border flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <SeverityBadge severity={inc.severity} />
                  <DataOriginBadge isDemo={inc.isDemoData} />
                  <span className="text-xs font-semibold text-white truncate">{inc.title}</span>
                </div>
                <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                  {inc.timestampIso} &bull; {inc.detections.length} objects &bull;{' '}
                  {inc.coordinates ? inc.coordinates.source : 'NO_GPS'}
                </div>
              </div>
              <button
                type="button"
                aria-label={`Delete ${inc.title}`}
                onClick={() => onDeleteIncident(inc.id)}
                className="p-2 rounded-lg text-slate-400 hover:text-cmd-red hover:bg-cmd-red/10 transition"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
