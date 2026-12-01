import { DetectedObject, PixelDisasterMetrics } from '../types/disaster';

const GRID_W = 160;
const GRID_H = 90;

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

export function analyzeImageDataMetrics(
  imageData: ImageData,
  origWidth: number,
  origHeight: number,
): PixelDisasterMetrics {
  const { data, width, height } = imageData;
  let floodPixels = 0;
  let darkPixels = 0;
  let edgePixels = 0;
  let brightnessSum = 0;

  const lumaAt = (x: number, y: number): number => {
    const idx = (y * width + x) * 4;
    return (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      brightnessSum += luma;

      const [hue, sat, valB] = rgbToHsv(r, g, b);
      const isMuddyFlood = hue >= 18 && hue <= 52 && sat >= 0.14 && sat <= 0.68 && valB >= 0.22 && valB <= 0.72;
      const isTurbidWater =
        hue >= 170 && hue <= 225 && sat >= 0.15 && sat <= 0.75 && valB >= 0.18 && valB <= 0.68 && y > height / 4;
      if (isMuddyFlood || isTurbidWater) floodPixels++;
      if (valB < 0.16 && sat < 0.35) darkPixels++;

      if (x < width - 1 && y < height - 1) {
        const grad = Math.abs(luma - lumaAt(x + 1, y)) + Math.abs(luma - lumaAt(x, y + 1));
        if (grad > 0.22) edgePixels++;
      }
    }
  }

  const total = Math.max(1, width * height);
  return {
    floodWaterRatio: Math.min(1, Math.max(0, floodPixels / total)),
    debrisEdgeDensity: Math.min(1, Math.max(0, edgePixels / total)),
    darkSmokeOrShadowRatio: Math.min(1, Math.max(0, darkPixels / total)),
    averageBrightness: Math.min(1, Math.max(0, brightnessSum / total)),
    resolutionWidth: origWidth,
    resolutionHeight: origHeight,
  };
}

export function extractFloodClusterBoxes(imageData: ImageData): DetectedObject[] {
  const { data, width, height } = imageData;
  const cols = 4;
  const rows = 3;
  const cellW = Math.floor(width / cols);
  const cellH = Math.floor(height / rows);
  const clusters: DetectedObject[] = [];

  for (let rIdx = 0; rIdx < rows; rIdx++) {
    for (let cIdx = 0; cIdx < cols; cIdx++) {
      let floodCount = 0;
      const startX = cIdx * cellW;
      const startY = rIdx * cellH;
      for (let y = startY; y < startY + cellH; y++) {
        for (let x = startX; x < startX + cellW; x++) {
          const idx = (y * width + x) * 4;
          const [hue, sat, valB] = rgbToHsv(data[idx], data[idx + 1], data[idx + 2]);
          const isMuddy = hue >= 18 && hue <= 52 && sat >= 0.14 && sat <= 0.68 && valB >= 0.22 && valB <= 0.72;
          const isTurbid =
            hue >= 170 && hue <= 225 && sat >= 0.15 && sat <= 0.75 && valB >= 0.18 && valB <= 0.68 && y > height / 4;
          if (isMuddy || isTurbid) floodCount++;
        }
      }
      const density = floodCount / Math.max(1, cellW * cellH);
      if (density >= 0.32) {
        clusters.push({
          id: `cv_flood_${rIdx}_${cIdx}`,
          label: 'Floodwater Cluster',
          category: 'FLOODWATER',
          confidence: Math.min(0.94, Math.max(0.45, 0.48 + density * 0.45)),
          boundingBox: {
            left: cIdx / cols,
            top: rIdx / rows,
            right: (cIdx + 1) / cols,
            bottom: (rIdx + 1) / rows,
          },
          sourceEngine: 'CV-HSV Cluster',
        });
      }
    }
  }
  return clusters.slice(0, 4);
}

export function sampleCanvasImageData(
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  origWidth: number,
  origHeight: number,
): { metrics: PixelDisasterMetrics; floodClusters: DetectedObject[]; gridData: ImageData } {
  const canvas = document.createElement('canvas');
  canvas.width = GRID_W;
  canvas.height = GRID_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }
  ctx.drawImage(source, 0, 0, GRID_W, GRID_H);
  const gridData = ctx.getImageData(0, 0, GRID_W, GRID_H);
  return {
    metrics: analyzeImageDataMetrics(gridData, origWidth, origHeight),
    floodClusters: extractFloodClusterBoxes(gridData),
    gridData,
  };
}

export function compareImageDataDiff(
  beforeData: ImageData,
  afterData: ImageData,
  beforeOrig: { w: number; h: number },
  afterOrig: { w: number; h: number },
): {
  changedPixelPercent: number;
  floodExpansionDeltaPercent: number;
  structuralEdgeDeltaPercent: number;
  beforeMetrics: PixelDisasterMetrics;
  afterMetrics: PixelDisasterMetrics;
  heatmapImageData: ImageData;
} {
  const beforeMetrics = analyzeImageDataMetrics(beforeData, beforeOrig.w, beforeOrig.h);
  const afterMetrics = analyzeImageDataMetrics(afterData, afterOrig.w, afterOrig.h);

  const w = beforeData.width;
  const h = beforeData.height;
  const out = new Uint8ClampedArray(w * h * 4);
  let changed = 0;

  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    const dr = Math.abs(beforeData.data[p] - afterData.data[p]);
    const dg = Math.abs(beforeData.data[p + 1] - afterData.data[p + 1]);
    const db = Math.abs(beforeData.data[p + 2] - afterData.data[p + 2]);
    const delta = (dr + dg + db) / (3 * 255);

    if (delta > 0.28) {
      changed++;
      out[p] = 255;
      out[p + 1] = 59;
      out[p + 2] = 92;
      out[p + 3] = 190;
    } else if (delta > 0.16) {
      changed++;
      out[p] = 255;
      out[p + 1] = 145;
      out[p + 2] = 0;
      out[p + 3] = 150;
    } else if (delta > 0.1) {
      out[p] = 0;
      out[p + 1] = 229;
      out[p + 2] = 255;
      out[p + 3] = 90;
    } else {
      out[p] = 11;
      out[p + 1] = 19;
      out[p + 2] = 34;
      out[p + 3] = 25;
    }
  }

  return {
    changedPixelPercent: Math.min(100, Math.max(0, (changed / Math.max(1, w * h)) * 100)),
    floodExpansionDeltaPercent: (afterMetrics.floodWaterRatio - beforeMetrics.floodWaterRatio) * 100,
    structuralEdgeDeltaPercent: (afterMetrics.debrisEdgeDensity - beforeMetrics.debrisEdgeDensity) * 100,
    beforeMetrics,
    afterMetrics,
    heatmapImageData: new ImageData(out, w, h),
  };
}
