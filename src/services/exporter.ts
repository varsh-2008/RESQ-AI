import { IncidentAssessment } from '../types/disaster';
import { sanitizeCsvCell } from '../security/mediaValidator';

export function exportToCsv(incidents: IncidentAssessment[]): string {
  const header = [
    'incident_id',
    'title',
    'is_demo_data',
    'media_kind',
    'zone_name',
    'object_class',
    'confidence_score',
    'bbox_left',
    'bbox_top',
    'bbox_right',
    'bbox_bottom',
    'latitude',
    'longitude',
    'coordinate_source',
    'timestamp',
    'severity',
    'priority',
    'risk_score',
    'uncertainty_note',
  ].join(',');

  const lines = [header];
  for (const inc of incidents) {
    const lat = inc.coordinates ? inc.coordinates.latitude.toFixed(6) : '';
    const lon = inc.coordinates ? inc.coordinates.longitude.toFixed(6) : '';
    const coordSource = inc.coordinates ? inc.coordinates.source : 'UNAVAILABLE';
    const uncertainty = inc.uncertaintyMessage ?? 'None';

    if (inc.detections.length === 0) {
      lines.push(
        [
          inc.id,
          inc.title,
          String(inc.isDemoData),
          inc.mediaKind,
          inc.zoneName,
          'NoObjectDetected',
          '0.00',
          '',
          '',
          '',
          '',
          lat,
          lon,
          coordSource,
          inc.timestampIso,
          inc.severity,
          inc.priority,
          String(inc.riskScore),
          uncertainty,
        ]
          .map(sanitizeCsvCell)
          .join(','),
      );
    } else {
      for (const det of inc.detections) {
        lines.push(
          [
            inc.id,
            inc.title,
            String(inc.isDemoData),
            inc.mediaKind,
            inc.zoneName,
            `${det.category} (${det.label})`,
            det.confidence.toFixed(3),
            det.boundingBox.left.toFixed(3),
            det.boundingBox.top.toFixed(3),
            det.boundingBox.right.toFixed(3),
            det.boundingBox.bottom.toFixed(3),
            lat,
            lon,
            coordSource,
            inc.timestampIso,
            inc.severity,
            inc.priority,
            String(inc.riskScore),
            uncertainty,
          ]
            .map(sanitizeCsvCell)
            .join(','),
        );
      }
    }
  }
  return lines.join('\n');
}

export function exportToGeoJson(incidents: IncidentAssessment[]): string {
  const features: Array<Record<string, unknown>> = [];
  for (const inc of incidents) {
    const geometry = inc.coordinates
      ? {
          type: 'Point',
          coordinates: [inc.coordinates.longitude, inc.coordinates.latitude],
        }
      : null;

    const baseProps = {
      incident_id: inc.id,
      title: inc.title,
      is_demo_data: inc.isDemoData,
      media_kind: inc.mediaKind,
      zone_name: inc.zoneName,
      coordinate_source: inc.coordinates?.source ?? 'UNAVAILABLE',
      timestamp: inc.timestampIso,
      severity: inc.severity,
      priority: inc.priority,
      risk_score: inc.riskScore,
      uncertainty_note: inc.uncertaintyMessage ?? null,
    };

    if (inc.detections.length === 0) {
      features.push({
        type: 'Feature',
        geometry,
        properties: {
          ...baseProps,
          object_class: 'IncidentSummary',
          confidence_score: null,
          bounding_box: null,
        },
      });
    } else {
      for (const det of inc.detections) {
        features.push({
          type: 'Feature',
          geometry,
          properties: {
            ...baseProps,
            detection_id: det.id,
            object_class: det.category,
            object_label: det.label,
            confidence_score: det.confidence,
            bounding_box: [
              det.boundingBox.left,
              det.boundingBox.top,
              det.boundingBox.right,
              det.boundingBox.bottom,
            ],
            detection_engine: det.sourceEngine,
          },
        });
      }
    }
  }

  return JSON.stringify({ type: 'FeatureCollection', features }, null, 2);
}

export function triggerBrowserDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
