import {
  AffectedZone,
  BlockedCorridor,
  EmergencyFacility,
  IncidentAssessment,
} from '../types/disaster';

export const DEMO_FACILITIES: EmergencyFacility[] = [
  {
    id: 'fac_med_1',
    name: '[DEMO] Harbor Regional Trauma Center',
    type: 'HOSPITAL',
    latitude: 32.7854,
    longitude: -79.9489,
    capacityNote: 'Simulated 42 ICU beds / Helipad active',
    isDemoData: true,
  },
  {
    id: 'fac_fire_1',
    name: '[DEMO] Station 04 Swift-Water Rescue',
    type: 'FIRE_STATION',
    latitude: 32.7791,
    longitude: -79.9354,
    capacityNote: 'Simulated 3 inflatable boats staged',
    isDemoData: true,
  },
  {
    id: 'fac_shelter_1',
    name: '[DEMO] Civic Auditorium High-Ground Shelter',
    type: 'SHELTER',
    latitude: 32.7908,
    longitude: -79.9372,
    capacityNote: 'Simulated 310/500 evacuees',
    isDemoData: true,
  },
  {
    id: 'fac_hub_1',
    name: '[DEMO] North Logistics Staging Depot',
    type: 'STAGING_HUB',
    latitude: 32.7982,
    longitude: -79.943,
    capacityNote: 'Simulated supply & generator staging',
    isDemoData: true,
  },
];

export const DEMO_AFFECTED_ZONES: AffectedZone[] = [
  {
    id: 'zone_alpha',
    name: '[DEMO] Sector Alpha — East Causeway Bridge',
    centerLat: 32.7768,
    centerLon: -79.9278,
    radiusMeters: 420,
    severity: 'CRITICAL',
    summary: 'Simulated storm-surge inundation over causeway approaches with stranded residents.',
    isDemoData: true,
  },
  {
    id: 'zone_bravo',
    name: '[DEMO] Sector Bravo — Lower Market District',
    centerLat: 32.7815,
    centerLon: -79.9315,
    radiusMeters: 320,
    severity: 'HIGH',
    summary: 'Simulated street-level flooding and stalled vehicles blocking north-south transit.',
    isDemoData: true,
  },
  {
    id: 'zone_charlie',
    name: '[DEMO] Sector Charlie — Calhoun Elevated Corridor',
    centerLat: 32.7875,
    centerLon: -79.941,
    radiusMeters: 260,
    severity: 'MODERATE',
    summary: 'Simulated partial drainage backup; passable for high-clearance vehicles.',
    isDemoData: true,
  },
];

export const DEMO_BLOCKED_CORRIDORS: BlockedCorridor[] = [
  {
    id: 'road_1',
    roadName: '[DEMO] East Bay Causeway Approach',
    points: [
      [32.7752, -79.9265],
      [32.7774, -79.9281],
      [32.7796, -79.9293],
    ],
    reason: 'Simulated 0.9m floodwater & submerged vehicles',
    isDemoData: true,
  },
  {
    id: 'road_2',
    roadName: '[DEMO] Lower Market St Connector',
    points: [
      [32.7805, -79.9332],
      [32.782, -79.9301],
    ],
    reason: 'Simulated storm debris & fallen utility lines',
    isDemoData: true,
  },
];

export function buildDemoIncidents(): IncidentAssessment[] {
  return [
    {
      id: 'demo_inc_01',
      title: '[DEMO] East Causeway Bridge Surge',
      mediaKind: 'IMAGE',
      timestampIso: '2026-11-30T19:45:00Z',
      createdAtEpochMs: 1796067900000,
      isDemoData: true,
      zoneName: 'Sector Alpha — East Causeway',
      coordinates: {
        latitude: 32.7768,
        longitude: -79.9278,
        source: 'DEMO_SCENARIO',
        note: 'Simulated coastal drill coordinate',
      },
      severity: 'CRITICAL',
      priority: 'P1',
      riskScore: 88,
      detections: [
        {
          id: 'd1',
          label: 'Stranded Residents',
          category: 'PERSON',
          confidence: 0.89,
          boundingBox: { left: 0.06, top: 0.5, right: 0.24, bottom: 0.68 },
          sourceEngine: 'Demo Scenario',
        },
        {
          id: 'd2',
          label: 'Rescue Boat',
          category: 'BOAT',
          confidence: 0.91,
          boundingBox: { left: 0.28, top: 0.62, right: 0.41, bottom: 0.8 },
          sourceEngine: 'Demo Scenario',
        },
        {
          id: 'd3',
          label: 'Submerged Sedan',
          category: 'VEHICLE',
          confidence: 0.86,
          boundingBox: { left: 0.34, top: 0.52, right: 0.42, bottom: 0.61 },
          sourceEngine: 'Demo Scenario',
        },
        {
          id: 'd4',
          label: 'Flooded Bridge Span',
          category: 'BUILDING',
          confidence: 0.81,
          boundingBox: { left: 0.47, top: 0.24, right: 0.96, bottom: 0.72 },
          sourceEngine: 'Demo Scenario',
        },
        {
          id: 'd5',
          label: 'Muddy Floodwater',
          category: 'FLOODWATER',
          confidence: 0.93,
          boundingBox: { left: 0.18, top: 0.42, right: 0.78, bottom: 0.95 },
          sourceEngine: 'Demo Scenario',
        },
      ],
      sceneLabels: [
        { label: 'Flood', confidence: 0.94 },
        { label: 'Bridge', confidence: 0.87 },
        { label: 'Boat', confidence: 0.85 },
      ],
      pixelMetrics: {
        floodWaterRatio: 0.54,
        debrisEdgeDensity: 0.31,
        darkSmokeOrShadowRatio: 0.14,
        averageBrightness: 0.48,
        resolutionWidth: 1280,
        resolutionHeight: 720,
      },
      evidenceReasons: [
        '[DEMO DATA] High-density muddy floodwater covering ~54% of roadway & bridge approach.',
        '[DEMO DATA] Stranded pedestrians detected on elevated steps awaiting boat extraction.',
      ],
      capabilityLimitations: [
        'RGB imagery cannot verify submerged roadbed washout or electrical hazards.',
      ],
      uncertaintyScore: 0.18,
      uncertaintyMessage: null,
      potentiallyBlockedRoutes: ['[DEMO] East Bay Causeway Approach (submerged vehicles)'],
      riskFactors: [
        { name: 'Human Exposure', scoreContribution: 28, maxScore: 35, explanation: 'Stranded resident cluster detected.' },
        { name: 'Flood Inundation', scoreContribution: 30, maxScore: 35, explanation: '54% floodwater surface coverage.' },
        { name: 'Debris / Structure Complexity', scoreContribution: 18, maxScore: 20, explanation: 'Bridge & debris edges flagged.' },
        { name: 'Corridor Access Obstruction', scoreContribution: 12, maxScore: 10, explanation: 'Primary causeway approach impassable.' },
      ],
      rescueRecommendations: [
        {
          id: 'demo_rec_1',
          title: '[DEMO Decision Support] Swift-Water Extraction at Elevated Steps',
          priority: 'P1',
          rationale:
            'Simulated stranded crowd surrounded by deep silt water; stage 2 swift-water boats from Station 04.',
          targetZone: 'Sector Alpha — East Causeway',
          inaccessibleRouteWarning: 'East Bay Causeway impassable to wheeled ambulances.',
          isDecisionSupportOnly: true,
        },
      ],
      resourceAllocations: [
        {
          resourceType: 'Swift-Water Rescue Boats',
          allocatedUnits: 2,
          availableUnits: 6,
          targetZone: 'Sector Alpha',
          deploymentRationale: '[DEMO] Primary extraction',
        },
        {
          resourceType: 'Mobile Medical Triage Units',
          allocatedUnits: 1,
          availableUnits: 5,
          targetZone: 'Sector Alpha',
          deploymentRationale: '[DEMO] Staging at dry high ground',
        },
      ],
      agentTraces: [
        {
          agentName: '1. Vision Agent',
          role: 'Object Detection',
          status: 'COMPLETED',
          durationMs: 142,
          summary: '[DEMO] 5 detections (avg 88% conf)',
          structuredOutput: { source: 'DEMO_SCENARIO', detections: '5' },
        },
        {
          agentName: '2. Disaster Assessment Agent',
          role: 'Damage Classification',
          status: 'COMPLETED',
          durationMs: 48,
          summary: '[DEMO] Critical flood surge',
          structuredOutput: { severity: 'CRITICAL' },
        },
        {
          agentName: '3. Geospatial Agent',
          role: 'Spatial Mapping',
          status: 'COMPLETED',
          durationMs: 31,
          summary: '[DEMO] 32.7768, -79.9278',
          structuredOutput: { source: 'DEMO_SCENARIO' },
        },
        {
          agentName: '4. Risk Assessment Agent',
          role: 'Risk Ranking',
          status: 'COMPLETED',
          durationMs: 22,
          summary: '[DEMO] Risk 88/100 (P1)',
          structuredOutput: { priority: 'P1' },
        },
        {
          agentName: '5. Rescue Planning Agent',
          role: 'Action Synthesis',
          status: 'COMPLETED',
          durationMs: 55,
          summary: '[DEMO] 1 P1 recommendation',
          structuredOutput: { decision_support: 'true' },
        },
        {
          agentName: '6. Resource Planning Agent',
          role: 'Unit Allocation',
          status: 'COMPLETED',
          durationMs: 29,
          summary: '[DEMO] 3 units allocated',
          structuredOutput: { units: '3' },
        },
      ],
    },
    {
      id: 'demo_inc_02',
      title: '[DEMO] Market District Stalled Convoy',
      mediaKind: 'VIDEO',
      timestampIso: '2026-11-30T20:02:00Z',
      createdAtEpochMs: 1796068920000,
      isDemoData: true,
      zoneName: 'Sector Bravo — Lower Market',
      coordinates: {
        latitude: 32.7815,
        longitude: -79.9315,
        source: 'DEMO_SCENARIO',
        note: 'Simulated coastal drill coordinate',
      },
      severity: 'HIGH',
      priority: 'P2',
      riskScore: 67,
      detections: [
        {
          id: 'd6',
          label: 'Stalled Delivery Truck',
          category: 'VEHICLE',
          confidence: 0.84,
          boundingBox: { left: 0.31, top: 0.34, right: 0.43, bottom: 0.42 },
          sourceEngine: 'Demo Scenario',
        },
        {
          id: 'd7',
          label: 'Debris Cluster',
          category: 'DEBRIS',
          confidence: 0.76,
          boundingBox: { left: 0.45, top: 0.4, right: 0.65, bottom: 0.65 },
          sourceEngine: 'Demo Scenario',
        },
        {
          id: 'd8',
          label: 'Commercial Block',
          category: 'BUILDING',
          confidence: 0.8,
          boundingBox: { left: 0.05, top: 0.14, right: 0.34, bottom: 0.56 },
          sourceEngine: 'Demo Scenario',
        },
      ],
      sceneLabels: [
        { label: 'Street', confidence: 0.88 },
        { label: 'Flood', confidence: 0.82 },
      ],
      pixelMetrics: {
        floodWaterRatio: 0.36,
        debrisEdgeDensity: 0.27,
        darkSmokeOrShadowRatio: 0.11,
        averageBrightness: 0.52,
        resolutionWidth: 1280,
        resolutionHeight: 720,
      },
      evidenceReasons: [
        '[DEMO DATA] Standing water (~36%) and floating debris obstructing arterial lanes.',
        '[DEMO DATA] Multi-frame sweep indicates stalled vehicles blocking transit.',
      ],
      capabilityLimitations: ['Cannot confirm vehicle occupancy under tinted windshields.'],
      uncertaintyScore: 0.46,
      uncertaintyMessage: 'Moderate visibility under overcast glare; confirm occupants inside stalled vehicles.',
      potentiallyBlockedRoutes: ['[DEMO] Lower Market St Connector'],
      riskFactors: [
        { name: 'Human Exposure', scoreContribution: 12, maxScore: 35, explanation: 'Unconfirmed stalled vehicle occupancy.' },
        { name: 'Flood Inundation', scoreContribution: 25, maxScore: 35, explanation: '36% surface water coverage.' },
        { name: 'Debris / Structure Complexity', scoreContribution: 20, maxScore: 20, explanation: 'Debris obstruction across lanes.' },
        { name: 'Corridor Access Obstruction', scoreContribution: 10, maxScore: 10, explanation: 'Connector road blocked.' },
      ],
      rescueRecommendations: [
        {
          id: 'demo_rec_2',
          title: '[DEMO Decision Support] High-Clearance Sweep & Debris Clearing',
          priority: 'P2',
          rationale: 'Verify stalled vehicle occupancy and clear primary intersection for ambulance rerouting.',
          targetZone: 'Sector Bravo — Lower Market',
          inaccessibleRouteWarning: 'Lower Market St Connector partially obstructed by debris.',
          isDecisionSupportOnly: true,
        },
      ],
      resourceAllocations: [
        {
          resourceType: 'Urban Search & Rescue Squads',
          allocatedUnits: 2,
          availableUnits: 8,
          targetZone: 'Sector Bravo',
          deploymentRationale: '[DEMO] Vehicle occupancy sweep',
        },
      ],
      agentTraces: [],
    },
  ];
}

/**
 * Generates deterministic high-detail aerial baseline & flooded canvas data URLs in browser
 * so evaluators can test real pixel CV and Before/After heatmap diffs without local sample files.
 */
export function generateDemoAerialCanvasDataUrls(): { beforeDataUrl: string; afterDataUrl: string } {
  const w = 640;
  const h = 360;

  const drawScene = (flooded: boolean): string => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    // Sky
    ctx.fillStyle = flooded ? '#64748B' : '#38BDF8';
    ctx.fillRect(0, 0, w, 90);

    // Coastal bay water on right
    ctx.fillStyle = flooded ? '#7C5E3B' : '#0284C7';
    ctx.fillRect(360, 90, 280, 270);

    // Ground / street corridor
    ctx.fillStyle = flooded ? '#8A663A' : '#475569';
    ctx.fillRect(0, 90, 380, 270);

    // Bridge span
    ctx.fillStyle = flooded ? '#94A3B8' : '#CBD5E1';
    ctx.beginPath();
    ctx.moveTo(220, 360);
    ctx.quadraticCurveTo(470, 210, 440, 90);
    ctx.lineTo(485, 90);
    ctx.quadraticCurveTo(530, 215, 290, 360);
    ctx.closePath();
    ctx.fill();

    // Buildings on left
    ctx.fillStyle = '#7C2D12';
    ctx.fillRect(16, 120, 120, 140);
    ctx.fillStyle = '#334155';
    ctx.fillRect(28, 136, 95, 22);
    ctx.fillRect(28, 170, 95, 22);

    // Vehicles
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(210, 200, 34, 18);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(280, 270, 38, 20);

    if (flooded) {
      // Debris & stranded people indicators
      ctx.fillStyle = '#FF9100';
      ctx.fillRect(150, 225, 14, 14);
      ctx.fillRect(168, 228, 14, 14);
      ctx.fillStyle = '#3F2E1D';
      ctx.fillRect(320, 210, 46, 10);
      ctx.fillRect(240, 300, 55, 8);
    }

    return canvas.toDataURL('image/png');
  };

  return {
    beforeDataUrl: drawScene(false),
    afterDataUrl: drawScene(true),
  };
}
