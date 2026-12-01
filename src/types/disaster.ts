export type SeverityLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';

export type CoordinateSource =
  | 'EXIF_GPS'
  | 'OPERATOR_VERIFIED'
  | 'DEMO_SCENARIO'
  | 'UNAVAILABLE';

export interface GeoPoint {
  latitude: number;
  longitude: number;
  source: CoordinateSource;
  note: string;
}

export type DetectionCategory =
  | 'PERSON'
  | 'VEHICLE'
  | 'BUILDING'
  | 'BOAT'
  | 'DEBRIS'
  | 'FLOODWATER'
  | 'OTHER';

export interface BoundingBoxNorm {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface DetectedObject {
  id: string;
  label: string;
  category: DetectionCategory;
  confidence: number;
  boundingBox: BoundingBoxNorm;
  frameTimestampMs?: number;
  sourceEngine: string;
}

export interface PixelDisasterMetrics {
  floodWaterRatio: number;
  debrisEdgeDensity: number;
  darkSmokeOrShadowRatio: number;
  averageBrightness: number;
  resolutionWidth: number;
  resolutionHeight: number;
}

export interface VideoFrameResult {
  frameIndex: number;
  timestampMs: number;
  detections: DetectedObject[];
  metrics: PixelDisasterMetrics;
  previewDataUrl: string;
}

export interface AgentStepTrace {
  agentName: string;
  role: string;
  status: 'COMPLETED' | 'UNCERTAIN';
  durationMs: number;
  summary: string;
  structuredOutput: Record<string, string>;
}

export interface RiskFactor {
  name: string;
  scoreContribution: number;
  maxScore: number;
  explanation: string;
}

export interface RescueRecommendation {
  id: string;
  title: string;
  priority: string;
  rationale: string;
  targetZone: string;
  inaccessibleRouteWarning: string | null;
  isDecisionSupportOnly: true;
}

export interface ResourceAllocation {
  resourceType: string;
  allocatedUnits: number;
  availableUnits: number;
  targetZone: string;
  deploymentRationale: string;
}

export interface IncidentAssessment {
  id: string;
  title: string;
  mediaKind: 'IMAGE' | 'VIDEO';
  timestampIso: string;
  createdAtEpochMs: number;
  isDemoData: boolean;
  zoneName: string;
  coordinates: GeoPoint | null;
  severity: SeverityLevel;
  priority: string;
  riskScore: number;
  detections: DetectedObject[];
  sceneLabels: Array<{ label: string; confidence: number }>;
  pixelMetrics: PixelDisasterMetrics;
  evidenceReasons: string[];
  capabilityLimitations: string[];
  uncertaintyScore: number;
  uncertaintyMessage: string | null;
  potentiallyBlockedRoutes: string[];
  riskFactors: RiskFactor[];
  rescueRecommendations: RescueRecommendation[];
  resourceAllocations: ResourceAllocation[];
  agentTraces: AgentStepTrace[];
  previewDataUrl?: string;
  videoFrames?: VideoFrameResult[];
}

export interface EmergencyFacility {
  id: string;
  name: string;
  type: 'HOSPITAL' | 'FIRE_STATION' | 'SHELTER' | 'STAGING_HUB';
  latitude: number;
  longitude: number;
  capacityNote: string;
  isDemoData: boolean;
}

export interface AffectedZone {
  id: string;
  name: string;
  centerLat: number;
  centerLon: number;
  radiusMeters: number;
  severity: SeverityLevel;
  summary: string;
  isDemoData: boolean;
}

export interface BlockedCorridor {
  id: string;
  roadName: string;
  points: Array<[number, number]>;
  reason: string;
  isDemoData: boolean;
}

export interface BeforeAfterComparisonResult {
  beforeLabel: string;
  afterLabel: string;
  isDemoPair: boolean;
  beforeDataUrl: string;
  afterDataUrl: string;
  heatmapDataUrl: string;
  changedPixelPercent: number;
  floodExpansionDeltaPercent: number;
  structuralEdgeDeltaPercent: number;
  beforeDetections: DetectedObject[];
  afterDetections: DetectedObject[];
  progressionSteps: string[];
  uncertaintyNote: string;
}

export interface TimelinePoint {
  stepIndex: number;
  label: string;
  floodPct: number;
  edgePct: number;
  deltaFromPreviousPct: number;
}
