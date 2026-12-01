# RESQ AI — Agentic Disaster Assessment & Emergency Response System (React + Vite Web Edition)

**RESQ AI** is a browser-based disaster intelligence command center built with **React 18**, **TypeScript**, **Vite**, **Tailwind CSS**, **TensorFlow.js (`@tensorflow-models/coco-ssd`)**, **exifr**, and **Leaflet / OpenStreetMap**.

This web project is a complete conversion of the RESQ AI Android application, preserving its command center dark aesthetic, real computer vision pipeline, 6-agent workflow, before/after pixel-diff comparison, interactive Leaflet mapping, CSV/GeoJSON export, and strict security guardrails.

---

## Key Capabilities

1. **Disaster Command Dashboard**
   - Dynamic telemetry aggregated across active incidents (People, Vehicles, Structures, Blocked Corridors, Average Risk Index).
   - Clear separation and visual badging between **DEMO / SIMULATED** drill layers and **LIVE CV ANALYSIS** uploads.
   - Decision-Support disclaimer banners on all automated triage recommendations.

2. **Real Browser Computer Vision (`visionEngine.ts` + `pixelAnalyzer.ts`)**
   - **Object Detection**: Runs pretrained TensorFlow.js **COCO-SSD** in the browser for people, vehicles, boats, and street hazards with bounding boxes and confidence percentages.
   - **Floodwater & Surface Debris CV**: Pixel-level HSV color segmentation + spatial gradient edge complexity scoring + 4x3 floodwater cluster bounding boxes.
   - **Video Keyframe Analysis**: Extracts up to 5 keyframes via HTML5 `<video>` seeking and runs per-frame detection.
   - **Procedural Demo Sample**: One-click procedural coastal flood canvas lets evaluators run the live CV + 6-agent pipeline immediately without external test files.

3. **6-Agent Multi-Agent Orchestration (`agentOrchestrator.ts`)**
   - **Vision Agent**: Object detection & pixel telemetry.
   - **Disaster Assessment Agent**: Severity classification (`LOW`, `MODERATE`, `HIGH`, `CRITICAL`), explainable evidence reasons, and prediction uncertainty flagging.
   - **Geospatial Agent**: Uses real EXIF GPS (`exifr`) or operator-verified coordinates only — never fabricates GPS coordinates from unlocated imagery.
   - **Risk Assessment Agent**: 4-factor risk scoring waterfall (`0–100`) and `P1–P4` triage ranking.
   - **Rescue Planning Agent**: Explainable decision-support recommendations and inaccessible corridor warnings.
   - **Resource Planning Agent**: Unit allocation estimates (swift-water boats, USAR squads, medical triage).

4. **Interactive Leaflet + OpenStreetMap Tactical Map (`MapView.tsx`)**
   - Layer filter toggles (Incidents, Affected Zones, Emergency Facilities, Blocked Roads), Zoom `+`/`-`/Recenter controls, Legend, and clickable details.
   - Safe DOM-node popups (`document.createElement` + `.textContent`) preventing stored/reflected XSS.

5. **Before & After Temporal Comparison (`CompareView.tsx`)**
   - Side-by-side comparison + interactive RGB pixel-difference heatmap opacity slider.
   - Quantifies changed pixel area, flood coverage delta, and multi-image sequence progression (2–5 frames).

6. **CSV & GeoJSON Export (`exporter.ts`)**
   - Exports RFC 4180 CSV (with formula-injection neutralization) and RFC 7946 GeoJSON (`geometry: null` when coordinates are unavailable).

7. **Security Protections (`mediaValidator.ts`)**
   - Strict MIME allow-lists, 12-byte magic-header verification, file size caps (15 MB image / 50 MB video), text/tag sanitization, `(0, 0)` null-island rejection, and Content-Security-Policy meta headers.

---

## Running Locally in VS Code

### Prerequisites
- **Node.js 18+** and **npm 9+**

### Setup & Run
```bash
cd resq-ai-web
npm install
npm run dev
```
Open the local URL printed by Vite (typically `http://localhost:5173`).

### Build & Test
```bash
# Type-check and create production bundle
npm run build

# Run Vitest unit & component tests
npm test
```

---

## Known Technical Limitations
- Client-side RGB imagery cannot verify interior structural collapse, submerged roadbed washout, exact water depth, or chemical hazards.
- TensorFlow.js COCO-SSD downloads pretrained weights from jsDelivr/TFHub on first live run in online environments; when offline, the HSV pixel flood/debris pipeline still executes and raises an uncertainty notice when discrete bounding boxes are absent.
- Browser persistence uses `localStorage` without a central multi-agency backend.
