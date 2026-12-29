"use client";

import { useState } from "react";
import { toast } from "@/components/shadcn/sonner";
import { COVER_MAX_UPLOAD_BYTES } from "@/lib/utils/cover";

/** Make a big photo smaller in the browser so it uploads quickly. The server does the final shrink. */
async function preShrink(file: File): Promise<Blob> {
  if (file.size < 400_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

/** Uploads a cover and returns its link, or null after telling the seller what went wrong. */
export function useCoverUpload() {
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File): Promise<string | null> => {
    setUploading(true);
    try {
      const picture = await preShrink(file);
      if (picture.size > COVER_MAX_UPLOAD_BYTES) throw new Error("This picture is too large. Choose one under 10 MB.");
      const body = new FormData();
      body.append("file", picture, "cover");
      const response = await fetch("/api/covers", { method: "POST", body });
      const result = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!response.ok || !result?.url) throw new Error(result?.error ?? "The cover could not be uploaded.");
      return result.url;
    } catch (error) {
      const offline = error instanceof TypeError;
      toast.error(offline || !(error instanceof Error) ? "The connection dropped. Please try again." : error.message);
      return null;
    } finally {
      setUploading(false);
    }
  };

  return { upload, uploading };
}
