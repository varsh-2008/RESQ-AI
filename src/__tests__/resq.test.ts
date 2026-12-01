import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../App';
import {
  sanitizeCsvCell,
  sanitizeTextInput,
  validateCoordinates,
  validateMediaFile,
} from '../security/mediaValidator';
import { runSixAgentPipeline } from '../services/agentOrchestrator';
import { exportToCsv, exportToGeoJson } from '../services/exporter';
import { analyzeImageDataMetrics, compareImageDataDiff } from '../services/pixelAnalyzer';

vi.mock('leaflet', () => {
  const layerMock = {
    clearLayers: vi.fn(),
    addTo: vi.fn().mockReturnThis(),
    bindPopup: vi.fn().mockReturnThis(),
    on: vi.fn().mockReturnThis(),
  };
  const mapMock = {
    setView: vi.fn(),
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
    remove: vi.fn(),
  };
  return {
    default: {
      map: vi.fn(() => mapMock),
      tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
      layerGroup: vi.fn(() => layerMock),
      circle: vi.fn(() => layerMock),
      polyline: vi.fn(() => layerMock),
      circleMarker: vi.fn(() => layerMock),
    },
  };
});

describe('RESQ AI Security Validators', () => {
  it('accepts genuine JPEG magic bytes within size limits', async () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    const file = new File([bytes], 'flood.jpg', { type: 'image/jpeg' });
    const res = await validateMediaFile(file, false);
    expect(res.ok).toBe(true);
  });

  it('rejects spoofed JPEG MIME with text magic bytes', async () => {
    const bytes = new TextEncoder().encode('<script>alert(1)</script>');
    const file = new File([bytes], 'evil.jpg', { type: 'image/jpeg' });
    const res = await validateMediaFile(file, false);
    expect(res.ok).toBe(false);
  });

  it('rejects unsupported MIME types and null-island (0,0) coordinates', async () => {
    const exe = new File([new Uint8Array(32)], 'payload.exe', { type: 'application/x-msdownload' });
    expect((await validateMediaFile(exe)).ok).toBe(false);
    expect(validateCoordinates('0', '0').ok).toBe(false);
    expect(validateCoordinates('95', '-79').ok).toBe(false);
    expect(validateCoordinates('32.7768', '-79.9278').ok).toBe(true);
  });

  it('sanitizes HTML tags and CSV formula prefixes', () => {
    expect(sanitizeTextInput('<b>Zone A</b>\u0007')).toBe('Zone A');
    expect(sanitizeCsvCell('=CMD|calc')).toBe('"\'=CMD|calc"');
  });
});

describe('RESQ AI Pixel Analyzer & 6-Agent Orchestrator', () => {
  it('classifies high inundation + exposed person as CRITICAL without fabricating GPS', () => {
    const assessment = runSixAgentPipeline({
      id: 'test_1',
      title: 'Sector Surge',
      mediaKind: 'IMAGE',
      zoneName: 'Lower Pier',
      geoPoint: null,
      timestampIso: '2026-11-30T20:00:00Z',
      isDemoData: false,
      detections: [
        {
          id: 'p1',
          label: 'person',
          category: 'PERSON',
          confidence: 0.88,
          boundingBox: { left: 0.1, top: 0.2, right: 0.3, bottom: 0.5 },
          sourceEngine: 'TFJS COCO-SSD',
        },
      ],
      sceneLabels: [{ label: 'Floodwater Surface', confidence: 0.9 }],
      pixelMetrics: {
        floodWaterRatio: 0.55,
        debrisEdgeDensity: 0.3,
        darkSmokeOrShadowRatio: 0.1,
        averageBrightness: 0.5,
        resolutionWidth: 1280,
        resolutionHeight: 720,
      },
      frameCountAnalyzed: 1,
    });

    expect(assessment.severity).toBe('CRITICAL');
    expect(assessment.priority).toBe('P1');
    expect(assessment.coordinates).toBeNull();
    expect(assessment.agentTraces).toHaveLength(6);
    expect(assessment.rescueRecommendations.every((r) => r.isDecisionSupportOnly)).toBe(true);
  });

  it('flags elevated uncertainty when no objects detected in dark frame', () => {
    const assessment = runSixAgentPipeline({
      id: 'test_2',
      title: 'Dark Frame',
      mediaKind: 'IMAGE',
      zoneName: 'North Alley',
      geoPoint: null,
      timestampIso: '2026-11-30T20:00:00Z',
      isDemoData: false,
      detections: [],
      sceneLabels: [],
      pixelMetrics: {
        floodWaterRatio: 0.05,
        debrisEdgeDensity: 0.05,
        darkSmokeOrShadowRatio: 0.7,
        averageBrightness: 0.12,
        resolutionWidth: 640,
        resolutionHeight: 360,
      },
      frameCountAnalyzed: 1,
    });

    expect(assessment.uncertaintyScore).toBeGreaterThanOrEqual(0.5);
    expect(assessment.uncertaintyMessage).toBeTruthy();
  });

  it('computes real pixel diff percentage between baseline and altered ImageData', () => {
    const w = 16;
    const h = 16;
    const beforeBuf = new Uint8ClampedArray(w * h * 4);
    const afterBuf = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      beforeBuf[p] = 56;
      beforeBuf[p + 1] = 189;
      beforeBuf[p + 2] = 248;
      beforeBuf[p + 3] = 255;

      // Muddy brown flood shift across half the pixels
      if (i < (w * h) / 2) {
        afterBuf[p] = 138;
        afterBuf[p + 1] = 102;
        afterBuf[p + 2] = 58;
        afterBuf[p + 3] = 255;
      } else {
        afterBuf[p] = 56;
        afterBuf[p + 1] = 189;
        afterBuf[p + 2] = 248;
        afterBuf[p + 3] = 255;
      }
    }

    const bMetrics = analyzeImageDataMetrics(new ImageData(beforeBuf, w, h), w, h);
    expect(bMetrics.averageBrightness).toBeGreaterThan(0);

    const diff = compareImageDataDiff(
      new ImageData(beforeBuf, w, h),
      new ImageData(afterBuf, w, h),
      { w, h },
      { w, h },
    );
    expect(diff.changedPixelPercent).toBeGreaterThan(40);
  });
});

describe('RESQ AI Exporters', () => {
  it('outputs null geometry in GeoJSON when coordinates are absent', () => {
    const assessment = runSixAgentPipeline({
      id: 'exp_1',
      title: '=MaliciousTitle',
      mediaKind: 'IMAGE',
      zoneName: 'Harbor',
      geoPoint: null,
      timestampIso: '2026-11-30T20:00:00Z',
      isDemoData: false,
      detections: [],
      sceneLabels: [],
      pixelMetrics: {
        floodWaterRatio: 0.2,
        debrisEdgeDensity: 0.1,
        darkSmokeOrShadowRatio: 0.1,
        averageBrightness: 0.5,
        resolutionWidth: 800,
        resolutionHeight: 600,
      },
      frameCountAnalyzed: 1,
    });

    const geo = JSON.parse(exportToGeoJson([assessment])) as {
      type: string;
      features: Array<{ geometry: unknown }>;
    };
    expect(geo.type).toBe('FeatureCollection');
    expect(geo.features[0].geometry).toBeNull();

    const csv = exportToCsv([assessment]);
    expect(csv).toContain("'=MaliciousTitle");
  });
});

describe('RESQ AI Web App UI', () => {
  it('renders Command Dashboard and navigates to Agents and Export views', () => {
    render(<App />);
    expect(screen.getByText('Disaster Command Overview')).toBeInTheDocument();

    fireEvent.click(screen.getAllByText('Agents')[0]);
    expect(screen.getByText(/6-Agent Orchestration/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByText('Export')[0]);
    expect(screen.getByText(/Structured Data Export/i)).toBeInTheDocument();
  });
});
