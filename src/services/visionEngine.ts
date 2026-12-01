import * as exifr from 'exifr';
import { DetectedObject, DetectionCategory, GeoPoint, PixelDisasterMetrics } from '../types/disaster';
import { validateCoordinates } from '../security/mediaValidator';
import { sampleCanvasImageData } from './pixelAnalyzer';

interface CocoPrediction {
  bbox: [number, number, number, number];
  class: string;
  score: number;
}

interface CocoModel {
  detect(img: HTMLImageElement | HTMLCanvasElement): Promise<CocoPrediction[]>;
}

let cachedModelPromise: Promise<CocoModel | null> | null = null;

async function getCocoSsdModel(): Promise<CocoModel | null> {
  if (!cachedModelPromise) {
    cachedModelPromise = (async () => {
      try {
        await import('@tensorflow/tfjs');
        const cocoSsd = await import('@tensorflow-models/coco-ssd');
        return await cocoSsd.load();
      } catch {
        return null;
      }
    })();
  }
  return cachedModelPromise;
}

function mapCocoClassToCategory(cls: string): DetectionCategory {
  const lower = cls.toLowerCase();
  if (lower === 'person') return 'PERSON';
  if (['car', 'truck', 'bus', 'motorcycle', 'bicycle', 'train'].includes(lower)) return 'VEHICLE';
  if (lower === 'boat') return 'BOAT';
  if (['traffic light', 'stop sign', 'fire hydrant', 'bench'].includes(lower)) return 'DEBRIS';
  return 'OTHER';
}

export async function extractRealExifLocationAndTime(
  file: File,
): Promise<{ geoPoint: GeoPoint | null; timestampIso: string | null }> {
  try {
    const gps = await exifr.gps(file);
    const parsed = await exifr.parse(file, ['DateTimeOriginal', 'CreateDate']);

    let geoPoint: GeoPoint | null = null;
    if (gps && typeof gps.latitude === 'number' && typeof gps.longitude === 'number') {
      const check = validateCoordinates(String(gps.latitude), String(gps.longitude));
      if (check.ok) {
        geoPoint = {
          latitude: check.value.latitude,
          longitude: check.value.longitude,
          source: 'EXIF_GPS',
          note: 'Extracted directly from image EXIF GPS metadata',
        };
      }
    }

    const dt = parsed?.DateTimeOriginal ?? parsed?.CreateDate;
    const timestampIso = dt instanceof Date && !Number.isNaN(dt.getTime()) ? dt.toISOString() : null;
    return { geoPoint, timestampIso };
  } catch {
    return { geoPoint: null, timestampIso: null };
  }
}

export function loadImageElement(srcUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to decode selected image.'));
    img.src = srcUrl;
  });
}

export async function detectDisasterObjectsOnElement(
  source: HTMLImageElement | HTMLCanvasElement,
  origWidth: number,
  origHeight: number,
  frameTimestampMs?: number,
): Promise<{
  detections: DetectedObject[];
  sceneLabels: Array<{ label: string; confidence: number }>;
  metrics: PixelDisasterMetrics;
  usedCocoModel: boolean;
}> {
  const { metrics, floodClusters } = sampleCanvasImageData(source, origWidth, origHeight);
  const model = await getCocoSsdModel();

  let cocoDetections: DetectedObject[] = [];
  if (model) {
    try {
      const preds = await model.detect(source);
      cocoDetections = preds
        .filter((p) => p.score >= 0.4)
        .map((p, i) => {
          const [x, y, w, h] = p.bbox;
          return {
            id: `coco_${i}_${Math.round(p.score * 100)}`,
            label: p.class,
            category: mapCocoClassToCategory(p.class),
            confidence: Math.min(1, Math.max(0, p.score)),
            boundingBox: {
              left: Math.min(1, Math.max(0, x / Math.max(1, origWidth))),
              top: Math.min(1, Math.max(0, y / Math.max(1, origHeight))),
              right: Math.min(1, Math.max(0, (x + w) / Math.max(1, origWidth))),
              bottom: Math.min(1, Math.max(0, (y + h) / Math.max(1, origHeight))),
            },
            frameTimestampMs,
            sourceEngine: 'TFJS COCO-SSD',
          };
        });
    } catch {
      cocoDetections = [];
    }
  }

  const combined = [
    ...cocoDetections,
    ...floodClusters.map((c) => ({ ...c, frameTimestampMs })),
  ].slice(0, 16);

  const sceneLabels: Array<{ label: string; confidence: number }> = [];
  if (metrics.floodWaterRatio >= 0.18) {
    sceneLabels.push({
      label: 'Floodwater Surface',
      confidence: Math.min(0.95, 0.55 + metrics.floodWaterRatio),
    });
  }
  if (cocoDetections.some((d) => d.category === 'VEHICLE')) {
    sceneLabels.push({ label: 'Vehicles Present', confidence: 0.82 });
  }
  if (cocoDetections.some((d) => d.category === 'PERSON')) {
    sceneLabels.push({ label: 'People Detected', confidence: 0.85 });
  }

  return {
    detections: combined,
    sceneLabels,
    metrics,
    usedCocoModel: Boolean(model),
  };
}

export async function extractVideoKeyframes(
  videoUrl: string,
  maxFrames = 5,
): Promise<Array<{ timestampMs: number; canvas: HTMLCanvasElement; dataUrl: string }>> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = videoUrl;

  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = () => reject(new Error('Failed to load video metadata for frame extraction.'));
  });

  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 3;
  const w = Math.min(960, video.videoWidth || 640);
  const h = Math.round((w * (video.videoHeight || 360)) / Math.max(1, video.videoWidth || 640));
  const frames: Array<{ timestampMs: number; canvas: HTMLCanvasElement; dataUrl: string }> = [];

  for (let i = 0; i < maxFrames; i++) {
    const targetSec = (duration * i) / maxFrames;
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve();
      video.currentTime = targetSec;
    });
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, w, h);
      frames.push({
        timestampMs: Math.round(targetSec * 1000),
        canvas,
        dataUrl: canvas.toDataURL('image/jpeg', 0.85),
      });
    }
  }

  return frames;
}
