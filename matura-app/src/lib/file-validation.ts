export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;

// Strict allowlist of MIME types we send to OpenAI Vision. Defends against
// the SVG-as-image polyglot prompt-injection vector (image/svg+xml is a
// browser-renderable XML doc that can carry <script> + <foreignObject>),
// and against attackers passing application/* / text/* / video/* through
// the JSON-body grading path which bypasses File-object validation.
// Sync with `readJsonSubmission` in src/app/api/grade/route.ts.
export const PHOTO_MIME_ALLOWLIST = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

export function isAllowedPhotoMime(mime: string): boolean {
  return PHOTO_MIME_ALLOWLIST.has(mime.trim().toLowerCase());
}

export function validateSubmissionFile(photo: File): string | null {
  if (!(photo instanceof File)) {
    return "Brakuje zdjęcia albo plik jest nieprawidłowy.";
  }

  if (!isAllowedPhotoMime(photo.type)) {
    return "Plik musi być obrazem (JPEG, PNG, WebP, HEIC).";
  }

  if (photo.size <= 0) {
    return "Plik ze zdjęciem jest pusty.";
  }

  if (photo.size > MAX_PHOTO_BYTES) {
    return "Plik ze zdjęciem jest zbyt duży. Maksymalny rozmiar to 15 MB.";
  }

  return null;
}
