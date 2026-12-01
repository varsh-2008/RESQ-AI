export const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

export const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
export const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/3gpp',
  'video/quicktime',
]);

const FORMULA_PREFIXES = new Set(['=', '+', '-', '@', '\t', '\r']);

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; reason: string };

export function sanitizeTextInput(raw: string, maxLength = 200): string {
  const withoutControls = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  const withoutTags = withoutControls.replace(/<[^>]*>/g, '').trim();
  return withoutTags.slice(0, maxLength);
}

export function validateCoordinates(
  latRaw: string,
  lonRaw: string,
): ValidationResult<{ latitude: number; longitude: number }> {
  const lat = Number(latRaw.trim());
  const lon = Number(lonRaw.trim());
  if (!latRaw.trim() || !lonRaw.trim() || Number.isNaN(lat) || Number.isNaN(lon)) {
    return { ok: false, reason: 'Latitude and longitude must be valid decimal numbers.' };
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return { ok: false, reason: 'Coordinates cannot be infinite.' };
  }
  if (lat < -90 || lat > 90) {
    return { ok: false, reason: 'Latitude must be between -90 and 90.' };
  }
  if (lon < -180 || lon > 180) {
    return { ok: false, reason: 'Longitude must be between -180 and 180.' };
  }
  if (lat === 0 && lon === 0) {
    return { ok: false, reason: 'Coordinates (0, 0) rejected to avoid placeholder null-island pins.' };
  }
  return { ok: true, value: { latitude: lat, longitude: lon } };
}

export function verifyMagicBytes(header: Uint8Array, isVideo: boolean): boolean {
  if (header.length < 4) return false;
  if (!isVideo) {
    const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    const isPng =
      header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
    const isWebp =
      header.length >= 12 &&
      header[0] === 0x52 && // R
      header[1] === 0x49 && // I
      header[2] === 0x46 && // F
      header[3] === 0x46 && // F
      header[8] === 0x57 && // W
      header[9] === 0x45 && // E
      header[10] === 0x42 && // B
      header[11] === 0x50; // P
    return isJpeg || isPng || isWebp;
  }
  const isIsoBaseMedia =
    header.length >= 8 &&
    header[4] === 0x66 && // f
    header[5] === 0x74 && // t
    header[6] === 0x79 && // y
    header[7] === 0x70; // p
  const isEbml =
    header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3;
  return isIsoBaseMedia || isEbml;
}

export async function validateMediaFile(
  file: File,
  expectVideo?: boolean,
): Promise<ValidationResult<{ isVideo: boolean; safeName: string; mimeType: string }>> {
  const mime = (file.type || '').toLowerCase().trim();
  const isImage = ALLOWED_IMAGE_MIMES.has(mime);
  const isVideo = ALLOWED_VIDEO_MIMES.has(mime);

  if (!isImage && !isVideo) {
    return {
      ok: false,
      reason: `Unsupported file type '${mime || 'unknown'}'. Allowed images: JPEG, PNG, WEBP. Allowed videos: MP4, WEBM, 3GP, MOV.`,
    };
  }
  if (expectVideo === true && !isVideo) {
    return { ok: false, reason: `Expected a video file, received '${mime}'.` };
  }
  if (expectVideo === false && !isImage) {
    return { ok: false, reason: `Expected an image file, received '${mime}'.` };
  }

  const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > maxBytes) {
    return {
      ok: false,
      reason: `File exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    };
  }
  if (file.size < 16) {
    return { ok: false, reason: 'File appears empty or truncated.' };
  }

  const buffer = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (!verifyMagicBytes(bytes, isVideo)) {
    return {
      ok: false,
      reason: `File signature does not match declared MIME type '${mime}'. Upload rejected.`,
    };
  }

  return {
    ok: true,
    value: {
      isVideo,
      safeName: sanitizeTextInput(file.name || 'uploaded_media', 80) || 'uploaded_media',
      mimeType: mime,
    },
  };
}

export function sanitizeCsvCell(raw: string): string {
  const cleaned = raw.replace(/\r\n|\n|\r/g, ' ');
  const neutralized =
    cleaned.length > 0 && FORMULA_PREFIXES.has(cleaned[0]) ? `'${cleaned}` : cleaned;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
