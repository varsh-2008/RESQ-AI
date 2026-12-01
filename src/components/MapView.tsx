import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Compass, Layers, Minus, Plus } from 'lucide-react';
import {
  DEMO_AFFECTED_ZONES,
  DEMO_BLOCKED_CORRIDORS,
  DEMO_FACILITIES,
} from '../data/demoScenario';
import { IncidentAssessment, SeverityLevel } from '../types/disaster';
import { DataOriginBadge, SeverityBadge } from './SharedBadges';

interface MapViewProps {
  incidents: IncidentAssessment[];
  showDemoOverlay: boolean;
}

const SEVERITY_HEX: Record<SeverityLevel, string> = {
  CRITICAL: '#FF3B5C',
  HIGH: '#FF9100',
  MODERATE: '#3B82F6',
  LOW: '#10B981',
};

function createSafePopupElement(title: string, subtitle: string, badge: string): HTMLElement {
  const root = document.createElement('div');
  root.className = 'space-y-1 text-xs font-sans';

  const b = document.createElement('div');
  b.className = 'font-mono text-[10px] font-bold text-cyan-300';
  b.textContent = badge;

  const h = document.createElement('div');
  h.className = 'font-semibold text-white text-sm';
  h.textContent = title;

  const p = document.createElement('div');
  p.className = 'text-slate-300';
  p.textContent = subtitle;

  root.appendChild(b);
  root.appendChild(h);
  root.appendChild(p);
  return root;
}

export const MapView: React.FC<MapViewProps> = ({ incidents, showDemoOverlay }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [showIncidents, setShowIncidents] = useState(true);
  const [showZones, setShowZones] = useState(true);
  const [showFacilities, setShowFacilities] = useState(true);
  const [showRoads, setShowRoads] = useState(true);
  const [selectedDetail, setSelectedDetail] = useState<{
    title: string;
    subtitle: string;
    isDemo: boolean;
    severity?: SeverityLevel;
  } | null>(null);

  const geolocatedIncidents = incidents.filter(
    (inc) => inc.coordinates !== null && (showDemoOverlay || !inc.isDemoData),
  );
  const unlocatedCount = incidents.filter(
    (inc) => inc.coordinates === null && (showDemoOverlay || !inc.isDemoData),
  ).length;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [32.782, -79.935],
      zoom: 14,
      zoomControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (showZones && showDemoOverlay) {
      for (const z of DEMO_AFFECTED_ZONES) {
        const color = SEVERITY_HEX[z.severity];
        const circle = L.circle([z.centerLat, z.centerLon], {
          radius: z.radiusMeters,
          color,
          fillColor: color,
          fillOpacity: 0.16,
          weight: 2,
        });
        circle.bindPopup(createSafePopupElement(z.name, z.summary, `${z.severity} ZONE`));
        circle.on('click', () =>
          setSelectedDetail({
            title: z.name,
            subtitle: z.summary,
            isDemo: z.isDemoData,
            severity: z.severity,
          }),
        );
        circle.addTo(group);
      }
    }

    if (showRoads && showDemoOverlay) {
      for (const road of DEMO_BLOCKED_CORRIDORS) {
        const line = L.polyline(road.points, {
          color: '#FF3B5C',
          weight: 5,
          dashArray: '8 6',
        });
        line.bindPopup(createSafePopupElement(road.roadName, road.reason, 'BLOCKED CORRIDOR'));
        line.on('click', () =>
          setSelectedDetail({
            title: road.roadName,
            subtitle: road.reason,
            isDemo: road.isDemoData,
            severity: 'CRITICAL',
          }),
        );
        line.addTo(group);
      }
    }

    if (showFacilities && showDemoOverlay) {
      for (const fac of DEMO_FACILITIES) {
        const marker = L.circleMarker([fac.latitude, fac.longitude], {
          radius: 8,
          color: '#10B981',
          fillColor: '#064E3B',
          fillOpacity: 0.95,
          weight: 2.5,
        });
        marker.bindPopup(createSafePopupElement(fac.name, fac.capacityNote, fac.type));
        marker.on('click', () =>
          setSelectedDetail({
            title: fac.name,
            subtitle: `${fac.type} — ${fac.capacityNote}`,
            isDemo: fac.isDemoData,
          }),
        );
        marker.addTo(group);
      }
    }

    if (showIncidents) {
      for (const inc of geolocatedIncidents) {
        if (!inc.coordinates) continue;
        const color = SEVERITY_HEX[inc.severity];
        const marker = L.circleMarker([inc.coordinates.latitude, inc.coordinates.longitude], {
          radius: 10,
          color: '#FFFFFF',
          fillColor: color,
          fillOpacity: 0.95,
          weight: 2,
        });
        const subtitle = `${inc.zoneName} • Risk ${inc.riskScore}/100 • ${inc.detections.length} detections (${inc.coordinates.source})`;
        marker.bindPopup(createSafePopupElement(inc.title, subtitle, `${inc.priority} • ${inc.severity}`));
        marker.on('click', () =>
          setSelectedDetail({
            title: inc.title,
            subtitle,
            isDemo: inc.isDemoData,
            severity: inc.severity,
          }),
        );
        marker.addTo(group);
      }
    }
  }, [geolocatedIncidents, showDemoOverlay, showFacilities, showIncidents, showRoads, showZones]);

  const recenterMap = () => {
    const map = mapRef.current;
    if (!map) return;
    const first = geolocatedIncidents[0]?.coordinates;
    if (first) {
      map.setView([first.latitude, first.longitude], 14);
    } else {
      map.setView([32.782, -79.935], 14);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-cmd-surface border border-cmd-border rounded-2xl p-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Interactive Geospatial Tactical Map
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Powered by Leaflet &amp; OpenStreetMap. Only verified EXIF, operator-entered, or clearly
            labeled Demo Scenario coordinates are plotted.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <FilterChip active={showIncidents} onClick={() => setShowIncidents((v) => !v)} label="Incidents" />
          <FilterChip active={showZones} onClick={() => setShowZones((v) => !v)} label="Affected Zones" />
          <FilterChip active={showFacilities} onClick={() => setShowFacilities((v) => !v)} label="Facilities" />
          <FilterChip active={showRoads} onClick={() => setShowRoads((v) => !v)} label="Blocked Roads" />
        </div>
      </div>

      {unlocatedCount > 0 && (
        <div className="px-4 py-2.5 rounded-xl bg-cmd-amber/10 border border-cmd-amber/35 text-xs text-amber-100">
          {unlocatedCount} analyzed incident(s) have no EXIF/operator GPS metadata and are
          intentionally excluded from map pins rather than fabricated.
        </div>
      )}

      <div className="relative rounded-2xl overflow-hidden border border-cmd-border bg-cmd-navy h-[520px]">
        <div ref={containerRef} className="w-full h-full z-0" />

        <div className="absolute top-3 right-3 z-[400] flex flex-col gap-1.5">
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => mapRef.current?.zoomIn()}
            className="w-10 h-10 rounded-xl bg-cmd-surface/95 border border-cmd-border text-white hover:border-cmd-cyan flex items-center justify-center shadow-lg"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => mapRef.current?.zoomOut()}
            className="w-10 h-10 rounded-xl bg-cmd-surface/95 border border-cmd-border text-white hover:border-cmd-cyan flex items-center justify-center shadow-lg"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Recenter map"
            onClick={recenterMap}
            className="w-10 h-10 rounded-xl bg-cmd-surface/95 border border-cmd-border text-cmd-cyan hover:border-cmd-cyan flex items-center justify-center shadow-lg"
          >
            <Compass className="w-4 h-4" />
          </button>
        </div>

        <div className="absolute bottom-3 left-3 z-[400] bg-cmd-surface/95 border border-cmd-border rounded-xl p-3 text-[11px] space-y-1.5 shadow-xl">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <Layers className="w-3.5 h-3.5 text-cmd-cyan" />
            Map Legend
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-cmd-red inline-block" /> Critical Incident / Blocked Road
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-cmd-amber inline-block" /> High Severity Zone
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-cmd-emerald inline-block" /> Emergency Facility
          </div>
        </div>
      </div>

      {selectedDetail && (
        <div className="p-4 rounded-2xl bg-cmd-surface border border-cmd-cyan/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              {selectedDetail.severity && <SeverityBadge severity={selectedDetail.severity} />}
              <DataOriginBadge isDemo={selectedDetail.isDemo} />
            </div>
            <h3 className="font-display font-semibold text-white mt-1">{selectedDetail.title}</h3>
            <p className="text-xs text-slate-300">{selectedDetail.subtitle}</p>
          </div>
        </div>
      )}
    </div>
  );
};

const FilterChip: React.FC<{ active: boolean; onClick: () => void; label: string }> = ({
  active,
  onClick,
  label,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3 py-1.5 rounded-lg font-medium border transition ${
      active
        ? 'bg-cmd-cyan/15 text-cmd-cyan border-cmd-cyan/50'
        : 'bg-cmd-navy text-slate-400 border-cmd-border'
    }`}
  >
    {label}
  </button>
);
