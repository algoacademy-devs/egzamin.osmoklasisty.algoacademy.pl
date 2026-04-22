const MAX_LONGEST_EDGE_PX = 1600;
const JPEG_QUALITY = 0.85;

export function computeTargetDimensions(
  width: number,
  height: number,
  maxEdge: number = MAX_LONGEST_EDGE_PX,
): { width: number; height: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width: 0, height: 0 };
  }

  const longest = Math.max(width, height);
  if (longest <= maxEdge) {
    return { width: Math.round(width), height: Math.round(height) };
  }

  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Normalise a camera/album photo for grading upload:
 *  - apply EXIF rotation (iOS photos routinely arrive rotated)
 *  - resize to max 1600px on the longest edge
 *  - re-encode as JPEG at q=0.85
 *
 * Falls back to the original file if any browser API fails (HEIC without support,
 * `createImageBitmap` refusing, OffscreenCanvas unavailable in Safari < 16.4, etc.).
 * Server still validates size, so the fallback is safe.
 */
export async function prepareUploadImage(file: File): Promise<File> {
  if (typeof window === "undefined") return file;
  if (typeof createImageBitmap !== "function") return file;

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch (error) {
    console.warn("[image-processing] createImageBitmap failed — uploading original", error);
    return file;
  }

  try {
    const { width, height } = computeTargetDimensions(bitmap.width, bitmap.height);
    if (width === 0 || height === 0) {
      return file;
    }

    const blob = await encodeBitmap(bitmap, width, height);
    if (!blob) return file;

    // Rare: re-encoded blob larger than the original (already-optimised small JPEG).
    // Keep the smaller of the two.
    if (blob.size >= file.size && file.type === "image/jpeg") {
      return file;
    }

    return new File([blob], "solution.jpg", {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch (error) {
    console.warn("[image-processing] encode failed — uploading original", error);
    return file;
  } finally {
    bitmap?.close?.();
  }
}

async function encodeBitmap(
  bitmap: ImageBitmap,
  width: number,
  height: number,
): Promise<Blob | null> {
  if (typeof OffscreenCanvas === "function") {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, width, height);
    return canvas.convertToBlob({ type: "image/jpeg", quality: JPEG_QUALITY });
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, width, height);

  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", JPEG_QUALITY);
  });
}
