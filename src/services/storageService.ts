import { IncidentAssessment } from '../types/disaster';
import { buildDemoIncidents } from '../data/demoScenario';

const STORAGE_KEY = 'resq_ai_incidents_v1';

export function loadStoredIncidents(): IncidentAssessment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = buildDemoIncidents();
      saveStoredIncidents(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : buildDemoIncidents();
  } catch {
    return buildDemoIncidents();
  }
}

export function saveStoredIncidents(incidents: IncidentAssessment[]): void {
  try {
    // Strip heavy base64 previews beyond the latest 4 user items to stay well under localStorage quota
    const compact = incidents.map((inc, idx) =>
      idx > 4 ? { ...inc, previewDataUrl: undefined, videoFrames: undefined } : inc,
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Ignore quota overflow cleanly
  }
}
