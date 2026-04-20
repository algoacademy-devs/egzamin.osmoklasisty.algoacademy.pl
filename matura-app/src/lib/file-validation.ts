export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;

export function validateSubmissionFile(photo: File): string | null {
  if (!(photo instanceof File)) {
    return "Brakuje zdjęcia albo plik jest nieprawidłowy.";
  }

  if (!photo.type.startsWith("image/")) {
    return "Plik musi być obrazem.";
  }

  if (photo.size <= 0) {
    return "Plik ze zdjęciem jest pusty.";
  }

  if (photo.size > MAX_PHOTO_BYTES) {
    return "Plik ze zdjęciem jest zbyt duży. Maksymalny rozmiar to 15 MB.";
  }

  return null;
}
