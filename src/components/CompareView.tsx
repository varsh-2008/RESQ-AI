import React, { useRef, useState } from 'react';
import { ArrowLeftRight, Layers, Sparkles, Upload } from 'lucide-react';
import { generateDemoAerialCanvasDataUrls } from '../data/demoScenario';
import { validateMediaFile } from '../security/mediaValidator';
import { compareImageDataDiff, sampleCanvasImageData } from '../services/pixelAnalyzer';
import { detectDisasterObjectsOnElement, loadImageElement } from '../services/visionEngine';
import { BeforeAfterComparisonResult, TimelinePoint } from '../types/disaster';
import { DataOriginBadge } from './SharedBadges';

export const CompareView: React.FC = () => {
  const beforeRef = useRef<HTMLInputElement>(null);
  const afterRef = useRef<HTMLInputElement>(null);
  const sequenceRef = useRef<HTMLInputElement>(null);

  const [beforeUrl, setBeforeUrl] = useState<string | null>(null);
  const [afterUrl, setAfterUrl] = useState<string | null>(null);
  const [beforeLabel, setBeforeLabel] = useState('Baseline Capture');
  const [afterLabel, setAfterLabel] = useState('Post-Event Capture');
  const [isDemoPair, setIsDemoPair] = useState(false);

  const [overlayOpacity, setOverlayOpacity] = useState(0.55);
  const [comparison, setComparison] = useState<BeforeAfterComparisonResult | null>(null);
  const [timeline, setTimeline] = useState<TimelinePoint[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const runComparison = async (bSrc: string, aSrc: string, bName: string, aName: string, demoFlag: boolean) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const [bImg, aImg] = await Promise.all([loadImageElement(bSrc), loadImageElement(aSrc)]);
      const bSample = sampleCanvasImageData(bImg, bImg.naturalWidth || 640, bImg.naturalHeight || 360);
      const aSample = sampleCanvasImageData(aImg, aImg.naturalWidth || 640, aImg.naturalHeight || 360);

      const diff = compareImageDataDiff(
        bSample.gridData,
        aSample.gridData,
        { w: bImg.naturalWidth || 640, h: bImg.naturalHeight || 360 },
        { w: aImg.naturalWidth || 640, h: aImg.naturalHeight || 360 },
      );

      const heatCanvas = document.createElement('canvas');
      heatCanvas.width = diff.heatmapImageData.width;
      heatCanvas.height = diff.heatmapImageData.height;
      const hCtx = heatCanvas.getContext('2d');
      hCtx?.putImageData(diff.heatmapImageData, 0, 0);

      const [bVis, aVis] = await Promise.all([
        detectDisasterObjectsOnElement(bImg, bImg.naturalWidth || 640, bImg.naturalHeight || 360),
        detectDisasterObjectsOnElement(aImg, aImg.naturalWidth || 640, aImg.naturalHeight || 360),
      ]);

      setComparison({
        beforeLabel: bName,
        afterLabel: aName,
        isDemoPair: demoFlag,
        beforeDataUrl: bSrc,
        afterDataUrl: aSrc,
        heatmapDataUrl: heatCanvas.toDataURL('image/png'),
        changedPixelPercent: diff.changedPixelPercent,
        floodExpansionDeltaPercent: diff.floodExpansionDeltaPercent,
        structuralEdgeDeltaPercent: diff.structuralEdgeDeltaPercent,
        beforeDetections: bVis.detections,
        afterDetections: aVis.detections,
        progressionSteps: [
          `Changed RGB pixels (>16% shift): ${diff.changedPixelPercent.toFixed(1)}%`,
          `Floodwater HSV coverage delta: ${diff.floodExpansionDeltaPercent >= 0 ? '+' : ''}${diff.floodExpansionDeltaPercent.toFixed(1)}%`,
          `Surface edge disruption delta: ${diff.structuralEdgeDeltaPercent >= 0 ? '+' : ''}${diff.structuralEdgeDeltaPercent.toFixed(1)}%`,
        ],
        uncertaintyNote:
          'Pixel differencing compares aligned RGB intensity and HSV inundation cues; camera angle shifts or lighting differences can amplify apparent pixel change.',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to compare images.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadDemoPair = async () => {
    const { beforeDataUrl, afterDataUrl } = generateDemoAerialCanvasDataUrls();
    setBeforeUrl(beforeDataUrl);
    setAfterUrl(afterDataUrl);
    setBeforeLabel('[DEMO] Pre-Surge Coastal Baseline');
    setAfterLabel('[DEMO] Post-Surge Inundation');
    setIsDemoPair(true);
    await runComparison(
      beforeDataUrl,
      afterDataUrl,
      '[DEMO] Pre-Surge Coastal Baseline',
      '[DEMO] Post-Surge Inundation',
      true,
    );
  };

  const handleUploadImage = async (file: File | undefined, slot: 'before' | 'after') => {
    if (!file) return;
    setErrorMsg(null);
    const check = await validateMediaFile(file, false);
    if (!check.ok) {
      setErrorMsg(check.reason);
      return;
    }
    const url = URL.createObjectURL(file);
    const nextBefore = slot === 'before' ? url : beforeUrl;
    const nextAfter = slot === 'after' ? url : afterUrl;
    const nextBLabel = slot === 'before' ? check.value.safeName : beforeLabel;
    const nextALabel = slot === 'after' ? check.value.safeName : afterLabel;

    if (slot === 'before') {
      setBeforeUrl(url);
      setBeforeLabel(check.value.safeName);
    } else {
      setAfterUrl(url);
      setAfterLabel(check.value.safeName);
    }
    setIsDemoPair(false);

    if (nextBefore && nextAfter) {
      await runComparison(nextBefore, nextAfter, nextBLabel, nextALabel, false);
    }
  };

  const handleSequenceUpload = async (files: FileList | null) => {
    if (!files || files.length < 2) {
      setErrorMsg('Select between 2 and 5 chronological images for progression tracking.');
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      const selected = Array.from(files).slice(0, 5);
      const pts: TimelinePoint[] = [];
      let prevData: ImageData | null = null;

      for (let i = 0; i < selected.length; i++) {
        const check = await validateMediaFile(selected[i], false);
        if (!check.ok) throw new Error(check.reason);
        const url = URL.createObjectURL(selected[i]);
        const img = await loadImageElement(url);
        const sample = sampleCanvasImageData(img, img.naturalWidth || 640, img.naturalHeight || 360);
        URL.revokeObjectURL(url);

        let deltaPct = 0;
        if (prevData) {
          const d = compareImageDataDiff(
            prevData,
            sample.gridData,
            { w: 640, h: 360 },
            { w: 640, h: 360 },
          );
          deltaPct = d.changedPixelPercent;
        }
        prevData = sample.gridData;

        pts.push({
          stepIndex: i + 1,
          label: check.value.safeName,
          floodPct: Math.round(sample.metrics.floodWaterRatio * 100),
          edgePct: Math.round(sample.metrics.debrisEdgeDensity * 100),
          deltaFromPreviousPct: Number(deltaPct.toFixed(1)),
        });
      }
      setTimeline(pts);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Progression sequence failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-cmd-surface border border-cmd-border rounded-2xl p-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Before &amp; After Temporal Comparison
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Side-by-side imagery, pixel-level RGB change heatmap overlay, and multi-image flood
            progression tracker.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadDemoPair}
          disabled={busy}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cmd-cyan hover:bg-cyan-300 text-slate-950 font-semibold text-xs transition"
        >
          <Sparkles className="w-4 h-4" />
          Load Procedural Coastal Flood Pair
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-cmd-red/15 border border-cmd-red/40 text-xs text-rose-100">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <input
          ref={beforeRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => handleUploadImage(e.target.files?.[0], 'before')}
          className="hidden"
        />
        <input
          ref={afterRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => handleUploadImage(e.target.files?.[0], 'after')}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => beforeRef.current?.click()}
          className="p-4 rounded-xl bg-cmd-surface border border-cmd-border hover:border-cmd-cyan flex items-center justify-between text-xs"
        >
          <span className="font-semibold text-white flex items-center gap-2">
            <Upload className="w-4 h-4 text-cmd-cyan" /> Upload BEFORE Image
          </span>
          <span className="text-slate-400 truncate max-w-[180px]">{beforeLabel}</span>
        </button>
        <button
          type="button"
          onClick={() => afterRef.current?.click()}
          className="p-4 rounded-xl bg-cmd-surface border border-cmd-border hover:border-cmd-cyan flex items-center justify-between text-xs"
        >
          <span className="font-semibold text-white flex items-center gap-2">
            <Upload className="w-4 h-4 text-cmd-amber" /> Upload AFTER Image
          </span>
          <span className="text-slate-400 truncate max-w-[180px]">{afterLabel}</span>
        </button>
      </div>

      {comparison && (
        <div className="bg-cmd-surface border border-cmd-border rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-cmd-cyan" />
              <h2 className="font-display font-semibold text-white">Side-by-Side &amp; Pixel Diff Heatmap</h2>
              <DataOriginBadge isDemo={isDemoPair} />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              Heatmap Opacity: {Math.round(overlayOpacity * 100)}%
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={overlayOpacity}
                onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                className="accent-cmd-cyan"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-mono text-slate-400">BEFORE: {comparison.beforeLabel}</div>
              <img
                src={comparison.beforeDataUrl}
                alt="Before capture"
                className="w-full rounded-xl border border-cmd-border"
              />
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-mono text-slate-400">
                AFTER + CHANGE HEATMAP: {comparison.afterLabel}
              </div>
              <div className="relative rounded-xl overflow-hidden border border-cmd-border">
                <img src={comparison.afterDataUrl} alt="After capture" className="w-full block" />
                <img
                  src={comparison.heatmapDataUrl}
                  alt="Pixel change heatmap"
                  style={{ opacity: overlayOpacity }}
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-cmd-navy border border-cmd-border">
              <div className="text-slate-400 font-mono text-[10px]">PIXEL CHANGE AREA</div>
              <div className="font-mono text-lg font-bold text-cmd-red">
                {comparison.changedPixelPercent.toFixed(1)}%
              </div>
            </div>
            <div className="p-3 rounded-xl bg-cmd-navy border border-cmd-border">
              <div className="text-slate-400 font-mono text-[10px]">FLOOD COVERAGE DELTA</div>
              <div className="font-mono text-lg font-bold text-cmd-cyan">
                {comparison.floodExpansionDeltaPercent >= 0 ? '+' : ''}
                {comparison.floodExpansionDeltaPercent.toFixed(1)}%
              </div>
            </div>
            <div className="p-3 rounded-xl bg-cmd-navy border border-cmd-border">
              <div className="text-slate-400 font-mono text-[10px]">DETECTIONS BEFORE &rarr; AFTER</div>
              <div className="font-mono text-lg font-bold text-cmd-amber">
                {comparison.beforeDetections.length} &rarr; {comparison.afterDetections.length}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-400 italic">{comparison.uncertaintyNote}</p>
        </div>
      )}

      <div className="bg-cmd-surface border border-cmd-border rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-cmd-cyan" />
              Multi-Image Disaster Progression Tracker (2–5 Frames)
            </h2>
            <p className="text-xs text-slate-400">
              Select 2–5 chronological photos to quantify inundation and edge change across time.
            </p>
          </div>
          <input
            ref={sequenceRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => handleSequenceUpload(e.target.files)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => sequenceRef.current?.click()}
            className="px-4 py-2 rounded-xl bg-cmd-high hover:bg-cmd-border border border-cmd-border text-xs font-semibold text-white"
          >
            Upload Progression Sequence
          </button>
        </div>

        {timeline.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {timeline.map((pt) => (
              <div key={pt.stepIndex} className="p-3 rounded-xl bg-cmd-navy border border-cmd-border text-xs space-y-1">
                <div className="font-mono text-[10px] text-cmd-cyan">FRAME #{pt.stepIndex}</div>
                <div className="font-semibold text-white truncate">{pt.label}</div>
                <div className="text-slate-300">Flood: {pt.floodPct}%</div>
                <div className="text-slate-300">Edge Complexity: {pt.edgePct}%</div>
                <div className="text-cmd-amber font-mono">
                  Delta vs Prev: {pt.stepIndex === 1 ? 'Baseline' : `${pt.deltaFromPreviousPct}%`}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
