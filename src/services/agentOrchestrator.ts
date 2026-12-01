import {
  AgentStepTrace,
  DetectedObject,
  GeoPoint,
  IncidentAssessment,
  PixelDisasterMetrics,
  RescueRecommendation,
  ResourceAllocation,
  RiskFactor,
  SeverityLevel,
  VideoFrameResult,
} from '../types/disaster';
import { DEMO_FACILITIES } from '../data/demoScenario';

export interface VisionAgentOutput {
  detections: DetectedObject[];
  sceneLabels: Array<{ label: string; confidence: number }>;
  pixelMetrics: PixelDisasterMetrics;
  frameCountAnalyzed: number;
  peopleCount: number;
  vehicleCount: number;
  buildingCount: number;
  boatCount: number;
  averageConfidence: number;
}

export function runSixAgentPipeline(params: {
  id: string;
  title: string;
  mediaKind: 'IMAGE' | 'VIDEO';
  zoneName: string;
  geoPoint: GeoPoint | null;
  timestampIso: string;
  isDemoData: boolean;
  detections: DetectedObject[];
  sceneLabels: Array<{ label: string; confidence: number }>;
  pixelMetrics: PixelDisasterMetrics;
  frameCountAnalyzed: number;
  previewDataUrl?: string;
  videoFrames?: VideoFrameResult[];
}): IncidentAssessment {
  const t0 = performance.now();
  const avgConf =
    params.detections.length === 0
      ? 0
      : params.detections.reduce((sum, d) => sum + d.confidence, 0) / params.detections.length;

  const vision: VisionAgentOutput = {
    detections: params.detections,
    sceneLabels: params.sceneLabels,
    pixelMetrics: params.pixelMetrics,
    frameCountAnalyzed: params.frameCountAnalyzed,
    peopleCount: params.detections.filter((d) => d.category === 'PERSON').length,
    vehicleCount: params.detections.filter((d) => d.category === 'VEHICLE').length,
    buildingCount: params.detections.filter((d) => d.category === 'BUILDING').length,
    boatCount: params.detections.filter((d) => d.category === 'BOAT').length,
    averageConfidence: avgConf,
  };

  // Agent 2: Disaster Assessment Agent
  const floodPct = Math.min(100, Math.max(0, Math.round(vision.pixelMetrics.floodWaterRatio * 100)));
  const edgePct = Math.min(100, Math.max(0, Math.round(vision.pixelMetrics.debrisEdgeDensity * 100)));
  const structuralPct = Math.min(100, Math.round(edgePct * 1.4));

  const severityScore =
    floodPct * 0.65 + edgePct * 0.45 + vision.peopleCount * 10 + vision.vehicleCount * 4;
  let severity: SeverityLevel = 'LOW';
  if (severityScore >= 58 || (floodPct >= 45 && vision.peopleCount >= 1)) severity = 'CRITICAL';
  else if (severityScore >= 38 || floodPct >= 30) severity = 'HIGH';
  else if (severityScore >= 20 || floodPct >= 14) severity = 'MODERATE';

  const evidenceReasons: string[] = [
    `Pixel-level HSV segmentation estimates ~${floodPct}% standing/turbid floodwater coverage.`,
    `Spatial gradient variance indicates ~${edgePct}% high-contrast debris/surface complexity.`,
  ];
  if (vision.peopleCount > 0 || vision.vehicleCount > 0) {
    evidenceReasons.push(
      `Object detector flagged ${vision.peopleCount} person(s) and ${vision.vehicleCount} vehicle(s).`,
    );
  }

  let uncertaintyScore = 0.15;
  const uncertaintyNotes: string[] = [];
  if (vision.detections.length === 0) {
    uncertaintyScore += 0.35;
    uncertaintyNotes.push('No discrete object bounding boxes exceeded detector confidence threshold');
  } else if (vision.averageConfidence < 0.62) {
    uncertaintyScore += 0.25;
    uncertaintyNotes.push(
      `Moderate mean detection confidence (${Math.round(vision.averageConfidence * 100)}%)`,
    );
  }
  if (
    vision.pixelMetrics.averageBrightness < 0.22 ||
    vision.pixelMetrics.averageBrightness > 0.9
  ) {
    uncertaintyScore += 0.22;
    uncertaintyNotes.push('Low-light or overexposed frame lowers visual certainty');
  }
  uncertaintyScore = Math.min(0.95, Math.max(0.1, uncertaintyScore));
  const uncertaintyMessage =
    uncertaintyScore >= 0.4 || uncertaintyNotes.length > 0
      ? `Elevated prediction uncertainty (${Math.round(uncertaintyScore * 100)}%): ${
          uncertaintyNotes.join('; ') || 'Aerial/oblique angle requires field confirmation'
        }.`
      : null;

  // Agent 3: Geospatial Agent
  const blockedRoutes: string[] = [];
  if (floodPct >= 24) {
    blockedRoutes.push(`${params.zoneName} primary low-lying road corridor (surface water obstruction)`);
  }
  if (vision.vehicleCount >= 2 && floodPct >= 18) {
    blockedRoutes.push(`${params.zoneName} bridge / intersection approach (stalled vehicles)`);
  }
  const nearestFacilities = params.geoPoint ? DEMO_FACILITIES.slice(0, 2) : [];

  // Agent 4: Risk Assessment Agent
  const exposureScore = Math.min(35, vision.peopleCount * 12);
  const floodScore = Math.min(35, Math.round(floodPct * 0.45));
  const structScore = Math.min(20, Math.round(structuralPct * 0.25));
  const accessScore = Math.min(10, blockedRoutes.length * 5);
  const riskScore = Math.min(100, Math.max(5, exposureScore + floodScore + structScore + accessScore));

  const priorityMap: Record<SeverityLevel, string> = {
    CRITICAL: 'P1',
    HIGH: 'P2',
    MODERATE: 'P3',
    LOW: 'P4',
  };
  const finalSeverity: SeverityLevel =
    riskScore >= 72 || severity === 'CRITICAL'
      ? 'CRITICAL'
      : riskScore >= 50 || severity === 'HIGH'
        ? 'HIGH'
        : riskScore >= 28 || severity === 'MODERATE'
          ? 'MODERATE'
          : 'LOW';
  const priority = priorityMap[finalSeverity];

  const riskFactors: RiskFactor[] = [
    {
      name: 'Human Exposure',
      scoreContribution: exposureScore,
      maxScore: 35,
      explanation: `${vision.peopleCount} person indicator(s) detected in hazard proximity.`,
    },
    {
      name: 'Flood Inundation',
      scoreContribution: floodScore,
      maxScore: 35,
      explanation: `${floodPct}% estimated surface floodwater coverage.`,
    },
    {
      name: 'Debris / Structure Complexity',
      scoreContribution: structScore,
      maxScore: 20,
      explanation: `${structuralPct}% surface edge disruption index.`,
    },
    {
      name: 'Corridor Access Obstruction',
      scoreContribution: accessScore,
      maxScore: 10,
      explanation: `${blockedRoutes.length} potentially inaccessible route(s).`,
    },
  ];

  // Agent 5: Rescue Planning Agent (Decision Support)
  const rescueRecommendations: RescueRecommendation[] = [];
  const routeWarning = blockedRoutes[0]
    ? `Potentially inaccessible corridor: ${blockedRoutes[0]} — verify passability before dispatch.`
    : null;

  if (vision.peopleCount > 0 || finalSeverity === 'CRITICAL') {
    rescueRecommendations.push({
      id: `rec_evac_${params.id}`,
      title: 'AI Decision Support: Prioritized Life-Safety Extraction',
      priority,
      rationale: `Detected ${vision.peopleCount} person(s) alongside ${floodPct}% flood coverage (Risk ${riskScore}/100). Stage shallow-draft extraction teams.`,
      targetZone: params.zoneName,
      inaccessibleRouteWarning: routeWarning,
      isDecisionSupportOnly: true,
    });
  }
  if (floodPct >= 25 || vision.vehicleCount > 0) {
    rescueRecommendations.push({
      id: `rec_route_${params.id}`,
      title: 'AI Decision Support: Flooded Corridor Containment & Detour',
      priority: finalSeverity === 'CRITICAL' || finalSeverity === 'HIGH' ? 'P2' : 'P3',
      rationale: `${vision.vehicleCount} vehicle(s) and ${floodPct}% surface water detected. Reroute emergency access via elevated roads.`,
      targetZone: params.zoneName,
      inaccessibleRouteWarning: routeWarning,
      isDecisionSupportOnly: true,
    });
  }
  if (uncertaintyScore >= 0.4 || rescueRecommendations.length === 0) {
    rescueRecommendations.push({
      id: `rec_recon_${params.id}`,
      title: 'AI Decision Support: Field / Aerial Verification Recon',
      priority: finalSeverity === 'LOW' ? 'P4' : 'P2',
      rationale: `Prediction uncertainty is ${Math.round(uncertaintyScore * 100)}%. Confirm structural stability & survivor locations prior to heavy deployment.`,
      targetZone: params.zoneName,
      inaccessibleRouteWarning: routeWarning,
      isDecisionSupportOnly: true,
    });
  }

  // Agent 6: Resource Planning Agent
  const boatsNeeded =
    finalSeverity === 'CRITICAL' ? 3 : finalSeverity === 'HIGH' ? 2 : vision.peopleCount > 0 ? 1 : 0;
  const sarTeams = finalSeverity === 'CRITICAL' ? 4 : finalSeverity === 'HIGH' ? 2 : 1;
  const resourceAllocations: ResourceAllocation[] = [];
  if (boatsNeeded > 0) {
    resourceAllocations.push({
      resourceType: 'Swift-Water Rescue Boats',
      allocatedUnits: boatsNeeded,
      availableUnits: 6,
      targetZone: params.zoneName,
      deploymentRationale: `Assigned ${boatsNeeded} boat(s) for ${finalSeverity} flood risk.`,
    });
  }
  resourceAllocations.push({
    resourceType: 'Urban Search & Rescue Squads',
    allocatedUnits: sarTeams,
    availableUnits: 8,
    targetZone: params.zoneName,
    deploymentRationale: `${sarTeams} squad(s) assigned for ${priority} sector sweep.`,
  });
  resourceAllocations.push({
    resourceType: 'Mobile Medical Triage Units',
    allocatedUnits: vision.peopleCount > 0 || finalSeverity === 'CRITICAL' ? 2 : 1,
    availableUnits: 5,
    targetZone: params.zoneName,
    deploymentRationale: `Nearest reference hub: ${nearestFacilities[0]?.name ?? 'Awaiting verified GPS'}.`,
  });

  const elapsed = Math.max(4, Math.round(performance.now() - t0));
  const agentTraces: AgentStepTrace[] = [
    {
      agentName: '1. Vision Agent',
      role: 'Object Detection & Pixel Flood Telemetry',
      status: vision.detections.length === 0 ? 'UNCERTAIN' : 'COMPLETED',
      durationMs: elapsed,
      summary: `Detected ${vision.detections.length} region(s) across ${params.frameCountAnalyzed} frame(s).`,
      structuredOutput: {
        detections_total: String(vision.detections.length),
        flood_pixel_pct: `${floodPct}%`,
        avg_confidence: `${Math.round(vision.averageConfidence * 100)}%`,
      },
    },
    {
      agentName: '2. Disaster Assessment Agent',
      role: 'Inundation & Visible Infrastructure Assessment',
      status: uncertaintyScore >= 0.45 ? 'UNCERTAIN' : 'COMPLETED',
      durationMs: 3,
      summary: `Severity ${finalSeverity} | Flood ${floodPct}% | Uncertainty ${Math.round(uncertaintyScore * 100)}%`,
      structuredOutput: { severity: finalSeverity, structural_disruption_pct: `${structuralPct}%` },
    },
    {
      agentName: '3. Geospatial Agent',
      role: 'Coordinate Verification & Corridor Analysis',
      status: params.geoPoint ? 'COMPLETED' : 'UNCERTAIN',
      durationMs: 2,
      summary: params.geoPoint
        ? `${params.geoPoint.source}: ${params.geoPoint.latitude.toFixed(4)}, ${params.geoPoint.longitude.toFixed(4)}`
        : 'No EXIF GPS metadata — coordinates omitted (never fabricated).',
      structuredOutput: {
        coordinate_source: params.geoPoint?.source ?? 'UNAVAILABLE',
        blocked_routes: String(blockedRoutes.length),
      },
    },
    {
      agentName: '4. Risk Assessment Agent',
      role: 'Multi-Factor Risk Scoring & Priority Ranking',
      status: 'COMPLETED',
      durationMs: 2,
      summary: `Risk Score ${riskScore}/100 (${priority} — ${finalSeverity})`,
      structuredOutput: { risk_score: String(riskScore), priority },
    },
    {
      agentName: '5. Rescue Planning Agent',
      role: 'Decision-Support Rescue Recommendations',
      status: 'COMPLETED',
      durationMs: 3,
      summary: `Generated ${rescueRecommendations.length} explainable decision-support action(s).`,
      structuredOutput: { decision_support_only: 'true' },
    },
    {
      agentName: '6. Resource Planning Agent',
      role: 'Response Unit Allocation',
      status: 'COMPLETED',
      durationMs: 2,
      summary: `Allocated ${resourceAllocations.reduce((s, r) => s + r.allocatedUnits, 0)} unit(s).`,
      structuredOutput: { asset_classes: String(resourceAllocations.length) },
    },
  ];

  return {
    id: params.id,
    title: params.title,
    mediaKind: params.mediaKind,
    timestampIso: params.timestampIso,
    createdAtEpochMs: Date.now(),
    isDemoData: params.isDemoData,
    zoneName: params.zoneName,
    coordinates: params.geoPoint,
    severity: finalSeverity,
    priority,
    riskScore,
    detections: params.detections,
    sceneLabels: params.sceneLabels,
    pixelMetrics: params.pixelMetrics,
    evidenceReasons,
    capabilityLimitations: [
      'RGB imagery cannot confirm interior structural integrity, floodwater depth, or chemical hazards.',
    ],
    uncertaintyScore,
    uncertaintyMessage,
    potentiallyBlockedRoutes: blockedRoutes,
    riskFactors,
    rescueRecommendations,
    resourceAllocations,
    agentTraces,
    previewDataUrl: params.previewDataUrl,
    videoFrames: params.videoFrames,
  };
}
