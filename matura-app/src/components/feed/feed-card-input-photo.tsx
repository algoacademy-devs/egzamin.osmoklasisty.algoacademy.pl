"use client";

import { useEffect, useRef, useState } from "react";

export interface FeedCardInputPhotoProps {
  taskId: string;
  /**
   * Pre-picked file from the intro tap. The intro AI button drives the
   * file picker directly so the user only takes one tap to start; this
   * component then shows preview + send. May be null if the user lands
   * here some other way (programmatic phase change, retry path).
   */
  initialFile: File | null;
  onSubmit: (formData: FormData) => void;
  onCancel: () => void;
}

interface PickedFile {
  file: File;
  previewUrl: string;
}

export function FeedCardInputPhoto({
  taskId,
  initialFile,
  onSubmit,
  onCancel,
}: FeedCardInputPhotoProps) {
  const [picked, setPicked] = useState<PickedFile | null>(() => {
    if (!initialFile) return null;
    return { file: initialFile, previewUrl: URL.createObjectURL(initialFile) };
  });
  const [studentText, setStudentText] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Release preview URL on unmount / when picked changes.
  useEffect(() => {
    if (!picked) return;
    return () => {
      URL.revokeObjectURL(picked.previewUrl);
    };
  }, [picked]);

  function handlePicked(event: React.ChangeEvent<HTMLInputElement>) {
    const f = event.target.files?.[0] ?? null;
    if (!f) {
      setPicked(null);
      return;
    }
    const url = URL.createObjectURL(f);
    setPicked({ file: f, previewUrl: url });
  }

  function handleSend() {
    if (!picked) return;
    const fd = new FormData();
    fd.set("taskId", taskId);
    fd.set("photo", picked.file);
    if (studentText.trim()) fd.set("studentText", studentText.trim());
    onSubmit(fd);
  }

  return (
    <div className="flex flex-col gap-3 px-5 pb-5 sm:px-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePicked}
        className="hidden"
      />
      {!picked && (
        // Fallback path — initialFile from intro tap should always carry
        // us straight to the preview branch. This branch fires only if
        // the user reaches capture phase without a pre-picked file
        // (e.g. retry after error, programmatic phase change).
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="rounded-pill bg-accent px-4 py-3 text-sm font-semibold text-accent-ink-on-solid hover:bg-accent-dark"
        >
          📷 Zrób zdjęcie rozwiązania
        </button>
      )}
      {picked && (
        <>
          <div className="overflow-hidden rounded-sm border border-border bg-surface">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={picked.previewUrl}
              alt="Podgląd rozwiązania"
              className="block max-h-[35dvh] w-full object-contain"
            />
          </div>
          <textarea
            value={studentText}
            onChange={(e) => setStudentText(e.target.value)}
            placeholder="Krótki opis tego, co liczyłeś (opcjonalnie)"
            className="min-h-[60px] resize-none rounded-sm border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-accent/30"
            maxLength={2000}
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSend}
              className="flex-1 rounded-pill bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink-on-solid hover:bg-accent-dark"
            >
              Wyślij do oceny
            </button>
            <button
              type="button"
              onClick={() => {
                setPicked(null);
                setStudentText("");
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
              className="rounded-pill border border-border bg-surface px-4 py-2.5 text-sm text-ink-muted hover:text-ink"
            >
              Zmień
            </button>
          </div>
        </>
      )}
      <button
        type="button"
        onClick={onCancel}
        className="self-start text-xs text-ink-subtle hover:text-ink-muted"
      >
        Wróć
      </button>
    </div>
  );
}

export default FeedCardInputPhoto;
