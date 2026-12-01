import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Film,
  ImagePlus,
  Loader2,
  MapPin,
  ShieldCheck,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react';
import { generateDemoAerialCanvasDataUrls } from '../data/demoScenario';
import {
  sanitizeTextInput,
  validateCoordinates,
  validateMediaFile,
} from '../security/mediaValidator';
import { runSixAgentPipeline } from '../services/agentOrchestrator';
import {
  detectDisasterObjectsOnElement,
  extractRealExifLocationAndTime,
  extractVideoKeyframes,
  loadImageElement,
} from '../services/visionEngine';
import { GeoPoint, IncidentAssessment, VideoFrameResult } from '../types/disaster';
import {
  DataOriginBadge,
  DecisionSupportBanner,
  DetectionOverlayCanvas,
  SeverityBadge,
  UncertaintyAlert,
} from './SharedBadges';

interface AnalyzeMediaViewProps {
  onIncidentCreated: (incident: IncidentAssessment) => void;
  onInspectAgents: (incidentId: string) => void;
}

export const AnalyzeMediaView: React.FC<AnalyzeMediaViewProps> = ({
  onIncidentCreated,
  onInspectAgents,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [zoneName, setZoneName] = useState('Coastal Sector Field Upload');
  const [includeManualCoords, setIncludeManualCoords] = useState(false);
  const [latInput, setLatInput] = useState('');
  const [lonInput, setLonInput] = useState('');

  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [statusDetail, setStatusDetail] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<IncidentAssessment | null>(null);
  const [selectedFrameIndex, setSelectedFrameIndex] = useState(0);

  const resolveOperatorCoordinates = (): { ok: true; geo: GeoPoint | null } | { ok: false; reason: string } => {
    if (!includeManualCoords) return { ok: true, geo: null };
    const check = validateCoordinates(latInput, lonInput);
    if (!check.ok) return check;
    return {
      ok: true,
      geo: {
        latitude: check.value.latitude,
        longitude: check.value.longitude,
        source: 'OPERATOR_VERIFIED',
        note: 'Manually verified by incident operator',
      },
    };
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorMessage(null);
    setStatus('loading');
    setStatusDetail('Validating file signature (MIME + magic bytes) & size limits...');

    const fileCheck = await validateMediaFile(file);
    if (!fileCheck.ok) {
      setStatus('error');
      setErrorMessage(fileCheck.reason);
      return;
    }

    const opCoords = resolveOperatorCoordinates();
    if (!opCoords.ok) {
      setStatus('error');
      setErrorMessage(opCoords.reason);
      return;
    }

    const cleanZone = sanitizeTextInput(zoneName, 100) || 'Field Sector';
    const objectUrl = URL.createObjectURL(file);

    try {
      if (!fileCheck.value.isVideo) {
        setStatusDetail('Extracting EXIF metadata & running TensorFlow.js COCO-SSD + HSV pixel CV...');
        const [exif, img] = await Promise.all([
          extractRealExifLocationAndTime(file),
          loadImageElement(objectUrl),
        ]);

        const vision = await detectDisasterObjectsOnElement(
          img,
          img.naturalWidth || img.width,
          img.naturalHeight || img.height,
        );

        const canvas = document.createElement('canvas');
        const targetW = Math.min(960, img.naturalWidth || 640);
        const targetH = Math.round(
          (targetW * (img.naturalHeight || 360)) / Math.max(1, img.naturalWidth || 640),
        );
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, targetW, targetH);
        const previewDataUrl = canvas.toDataURL('image/jpeg', 0.86);

        const geoPoint = exif.geoPoint ?? opCoords.geo;
        const assessment = runSixAgentPipeline({
          id: `inc_${Date.now()}`,
          title: fileCheck.value.safeName,
          mediaKind: 'IMAGE',
          zoneName: cleanZone,
          geoPoint,
          timestampIso: exif.timestampIso ?? new Date().toISOString(),
          isDemoData: false,
          detections: vision.detections,
          sceneLabels: vision.sceneLabels,
          pixelMetrics: vision.metrics,
          frameCountAnalyzed: 1,
          previewDataUrl,
        });

        setResult(assessment);
        setSelectedFrameIndex(0);
        setStatus('success');
        setStatusDetail(
          vision.usedCocoModel
            ? 'Analysis complete via TFJS COCO-SSD + HSV Pixel Telemetry + 6-Agent Pipeline.'
            : 'Analysis complete via HSV Pixel Telemetry + 6-Agent Pipeline (TFJS model offline).',
        );
        onIncidentCreated(assessment);
      } else {
        setStatusDetail('Sampling video keyframes & running multi-frame CV detection...');
        const keyframes = await extractVideoKeyframes(objectUrl, 5);
        if (keyframes.length === 0) {
          throw new Error('Could not decode frames from the selected video.');
        }

        const frameResults: VideoFrameResult[] = [];
        for (let i = 0; i < keyframes.length; i++) {
          const kf = keyframes[i];
          const res = await detectDisasterObjectsOnElement(
            kf.canvas,
            kf.canvas.width,
            kf.canvas.height,
            kf.timestampMs,
          );
          frameResults.push({
            frameIndex: i,
            timestampMs: kf.timestampMs,
            detections: res.detections,
            metrics: res.metrics,
            previewDataUrl: kf.dataUrl,
          });
        }

        const peakFrame = [...frameResults].sort(
          (a, b) =>
            b.metrics.floodWaterRatio +
            b.detections.length * 0.1 -
            (a.metrics.floodWaterRatio + a.detections.length * 0.1),
        )[0];

        const aggregatedDetections = frameResults.flatMap((f) => f.detections).slice(0, 20);
        const assessment = runSixAgentPipeline({
          id: `inc_vid_${Date.now()}`,
          title: fileCheck.value.safeName,
          mediaKind: 'VIDEO',
          zoneName: cleanZone,
          geoPoint: opCoords.geo,
          timestampIso: new Date().toISOString(),
          isDemoData: false,
          detections: aggregatedDetections,
          sceneLabels: [{ label: 'Multi-Frame Video Sweep', confidence: 0.85 }],
          pixelMetrics: peakFrame.metrics,
          frameCountAnalyzed: frameResults.length,
          previewDataUrl: peakFrame.previewDataUrl,
          videoFrames: frameResults,
        });

        setResult(assessment);
        setSelectedFrameIndex(peakFrame.frameIndex);
        setStatus('success');
        setStatusDetail(`Analyzed ${frameResults.length} video keyframes across 6-Agent Pipeline.`);
        onIncidentCreated(assessment);
      }
    } catch (err) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Unexpected failure during media analysis.');
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const handleRunProceduralDemoCv = async () => {
    setErrorMessage(null);
    setStatus('loading');
    setStatusDetail('Generating procedural coastal flood aerial & executing live browser CV...');
    try {
      const { afterDataUrl } = generateDemoAerialCanvasDataUrls();
      const img = await loadImageElement(afterDataUrl);
      const vision = await detectDisasterObjectsOnElement(img, 640, 360);
      const opCoords = resolveOperatorCoordinates();
      const cleanZone = sanitizeTextInput(zoneName, 100) || 'Procedural Demo Coastal Surge';

      const assessment = runSixAgentPipeline({
        id: `cv_sample_${Date.now()}`,
        title: '[DEMO SAMPLE] Live CV Coastal Flood Sweep',
        mediaKind: 'IMAGE',
        zoneName: cleanZone,
        geoPoint: opCoords.ok ? opCoords.geo : null,
        timestampIso: new Date().toISOString(),
        isDemoData: true,
        detections: vision.detections,
        sceneLabels: vision.sceneLabels,
        pixelMetrics: vision.metrics,
        frameCountAnalyzed: 1,
        previewDataUrl: afterDataUrl,
      });

      setResult(assessment);
      setSelectedFrameIndex(0);
      setStatus('success');
      setStatusDetail('Live CV pipeline executed on procedural coastal flood sample.');
      onIncidentCreated(assessment);
    } catch (err) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Failed to run CV sample.');
    }
  };

  const activeFrame =
    result?.videoFrames && result.videoFrames[selectedFrameIndex]
      ? result.videoFrames[selectedFrameIndex]
      : null;

  return (
    <div className="space-y-6">
      <div className="bg-cmd-surface border border-cmd-border rounded-2xl p-5">
        <h1 className="font-display text-2xl font-bold text-white">
          Image &amp; Video Disaster Analysis
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Runs real browser-side TensorFlow.js COCO-SSD object detection, HSV floodwater segmentation,
          EXIF GPS extraction, and 6-agent triage.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4 bg-cmd-surface border border-cmd-border rounded-2xl p-5">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Sector / Zone Label
            </label>
            <input
              type="text"
              value={zoneName}
              maxLength={100}
              onChange={(e) => setZoneName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-cmd-navy border border-cmd-border text-sm text-white focus:outline-none focus:border-cmd-cyan"
              placeholder="e.g. Harbor East Causeway"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-cmd-navy border border-cmd-border space-y-3">
            <label className="flex items-center justify-between text-xs font-semibold text-slate-200 cursor-pointer">
              <span className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-cmd-cyan" />
                Attach Operator-Verified GPS (Fallback if no EXIF)
              </span>
              <input
                type="checkbox"
                checked={includeManualCoords}
                onChange={(e) => setIncludeManualCoords(e.target.checked)}
                className="accent-cmd-cyan"
              />
            </label>
            {includeManualCoords ? (
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                  placeholder="Lat (e.g. 32.7768)"
                  className="px-3 py-2 rounded-lg bg-cmd-surface border border-cmd-border text-xs font-mono text-white focus:outline-none focus:border-cmd-cyan"
                />
                <input
                  type="text"
                  value={lonInput}
                  onChange={(e) => setLonInput(e.target.value)}
                  placeholder="Lon (e.g. -79.9278)"
                  className="px-3 py-2 rounded-lg bg-cmd-surface border border-cmd-border text-xs font-mono text-white focus:outline-none focus:border-cmd-cyan"
                />
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">
                If an image lacks EXIF GPS metadata, RESQ AI omits coordinates rather than
                fabricating fake map pins.
              </p>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,video/3gpp"
            onChange={(e) => handleFileSelected(e.target.files?.[0])}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={status === 'loading'}
            className="w-full py-6 px-4 rounded-xl border-2 border-dashed border-cmd-cyan/50 hover:border-cmd-cyan bg-cmd-navy/70 hover:bg-cmd-navy transition flex flex-col items-center gap-2 text-center disabled:opacity-60"
          >
            <Upload className="w-7 h-7 text-cmd-cyan" />
            <span className="text-sm font-semibold text-white">
              Select Disaster Image or Video
            </span>
            <span className="text-xs text-slate-400">
              JPEG / PNG / WEBP (&le; 15 MB) &bull; MP4 / WEBM / MOV (&le; 50 MB)
            </span>
          </button>

          <button
            type="button"
            onClick={handleRunProceduralDemoCv}
            disabled={status === 'loading'}
            className="w-full py-2.5 px-4 rounded-xl bg-cmd-high hover:bg-cmd-border border border-cmd-border text-xs font-semibold text-cmd-cyan flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            Run Live CV Pipeline on Procedural Flood Sample
          </button>

          <div className="flex items-start gap-2 text-[11px] text-slate-400 pt-1">
            <ShieldCheck className="w-4 h-4 text-cmd-emerald shrink-0 mt-0.5" />
            <span>
              Security checks enforce MIME allow-lists, 12-byte file magic signatures, size limits,
              and input sanitization before decoding.
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {status === 'loading' && (
            <div className="p-8 rounded-2xl bg-cmd-surface border border-cmd-cyan/40 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-8 h-8 text-cmd-cyan animate-spin" />
              <div className="text-sm font-semibold text-white">Running Multi-Agent Analysis</div>
              <div className="text-xs text-slate-400">{statusDetail}</div>
            </div>
          )}

          {status === 'error' && errorMessage && (
            <div className="p-4 rounded-2xl bg-cmd-red/15 border border-cmd-red/50 flex items-start gap-3 text-sm text-rose-100">
              <XCircle className="w-5 h-5 text-cmd-red shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Validation / Analysis Rejected</div>
                <div className="text-xs mt-1">{errorMessage}</div>
              </div>
            </div>
          )}

          {status === 'success' && (
            <div className="p-3 rounded-xl bg-cmd-emerald/15 border border-cmd-emerald/40 flex items-center gap-2 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-cmd-emerald shrink-0" />
              <span>{statusDetail}</span>
            </div>
          )}

          {result ? (
            <div className="bg-cmd-surface border border-cmd-border rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <SeverityBadge severity={result.severity} />
                  <span className="px-2 py-0.5 rounded bg-cmd-high font-mono text-xs font-bold text-white">
                    {result.priority} &bull; Risk {result.riskScore}/100
                  </span>
                  <DataOriginBadge isDemo={result.isDemoData} />
                </div>
                <button
                  type="button"
                  onClick={() => onInspectAgents(result.id)}
                  className="text-xs font-semibold text-cmd-cyan hover:underline"
                >
                  Open Agent Breakdown &rarr;
                </button>
              </div>

              {(activeFrame?.previewDataUrl ?? result.previewDataUrl) && (
                <DetectionOverlayCanvas
                  imageSrc={activeFrame?.previewDataUrl ?? result.previewDataUrl ?? ''}
                  detections={activeFrame ? activeFrame.detections : result.detections}
                  alt={result.title}
                />
              )}

              {result.videoFrames && result.videoFrames.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    <Film className="w-4 h-4 text-cmd-cyan" />
                    Video Keyframe Timeline ({result.videoFrames.length} frames)
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {result.videoFrames.map((f) => (
                      <button
                        key={f.frameIndex}
                        type="button"
                        onClick={() => setSelectedFrameIndex(f.frameIndex)}
                        className={`shrink-0 rounded-lg border p-1 transition text-left ${
                          selectedFrameIndex === f.frameIndex
                            ? 'border-cmd-cyan bg-cmd-cyan/10'
                            : 'border-cmd-border bg-cmd-navy'
                        }`}
                      >
                        <img
                          src={f.previewDataUrl}
                          alt={`Frame ${f.frameIndex + 1}`}
                          className="w-24 h-14 object-cover rounded"
                        />
                        <div className="text-[10px] font-mono text-slate-300 mt-1">
                          {(f.timestampMs / 1000).toFixed(1)}s &bull; {f.detections.length} box
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <MetricPill
                  label="Flood Water"
                  value={`${Math.round(result.pixelMetrics.floodWaterRatio * 100)}%`}
                />
                <MetricPill
                  label="Edge Debris"
                  value={`${Math.round(result.pixelMetrics.debrisEdgeDensity * 100)}%`}
                />
                <MetricPill label="Detections" value={String(result.detections.length)} />
                <MetricPill
                  label="GPS Source"
                  value={result.coordinates?.source ?? 'UNAVAILABLE'}
                />
              </div>

              {result.uncertaintyMessage && <UncertaintyAlert message={result.uncertaintyMessage} />}

              <div className="space-y-1.5 text-xs text-slate-300">
                <div className="font-semibold text-white">Severity Explanation &amp; Limitations</div>
                {result.evidenceReasons.map((r, idx) => (
                  <p key={idx}>&bull; {r}</p>
                ))}
                {result.capabilityLimitations.map((lim, idx) => (
                  <p key={idx} className="text-slate-400 italic">
                    Limitation: {lim}
                  </p>
                ))}
              </div>

              <DecisionSupportBanner />
            </div>
          ) : (
            <div className="p-10 rounded-2xl bg-cmd-surface border border-cmd-border flex flex-col items-center justify-center text-center gap-2 text-slate-400">
              <ImagePlus className="w-9 h-9 text-slate-500" />
              <div className="text-sm font-medium text-slate-300">No Active Media Selected</div>
              <p className="text-xs max-w-md">
                Upload an image or video, or run the live CV pipeline on the procedural coastal
                flood sample to inspect detections, confidence scores, and multi-agent triage.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const MetricPill: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="p-2.5 rounded-xl bg-cmd-navy border border-cmd-border">
    <div className="text-[10px] font-mono text-slate-400 uppercase">{label}</div>
    <div className="font-mono text-sm font-bold text-white mt-0.5">{value}</div>
  </div>
);
