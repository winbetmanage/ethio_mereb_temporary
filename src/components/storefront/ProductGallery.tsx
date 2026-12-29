"use client";

import { useState } from "react";
import { IconPhoto } from "@tabler/icons-react";
import { coverFit, isUploadedCover } from "@/lib/utils/cover";
import { cn } from "@/lib/utils/cn";

export interface ProductGalleryImage {
  id: string;
  url: string;
  alt: string | null;
}

export interface ProductGalleryProps {
  images: ProductGalleryImage[];
  title: string;
}

/** Product image gallery with a large active image and clickable thumbnails. */
export function ProductGallery({ images, title }: ProductGalleryProps) {
  const [active, setActive] = useState(0);
  const safeIndex = images.length > 0 ? Math.min(active, images.length - 1) : 0;
  const current = images[safeIndex];

  if (!current) {
    return (
      <div className="flex aspect-[16/10] w-full items-center justify-center rounded-3xl border border-line bg-gradient-to-br from-brand-light via-white to-accent-soft text-brand-dark">
        <div className="flex flex-col items-center gap-2 text-center">
          <IconPhoto className="size-10 opacity-60" aria-hidden="true" />
          <span className="text-xs font-medium opacity-70">No preview image</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-3xl border border-line bg-surface-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={current.url}
          alt={current.alt ?? title}
          className={cn("w-full", isUploadedCover(current.url) ? "h-[min(70vh,34rem)]" : "aspect-[16/10]", coverFit(current.url))}
        />
      </div>

      {images.length > 1 ? (
        <div className="scrollbar-none flex gap-2.5 overflow-x-auto pb-1" role="tablist" aria-label="Product images">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              role="tab"
              aria-selected={index === safeIndex}
              aria-label={`Show image ${index + 1} of ${images.length}`}
              onClick={() => setActive(index)}
              className={cn(
                "focus-ring shrink-0 overflow-hidden rounded-xl border-2 bg-white transition",
                index === safeIndex
                  ? "border-brand shadow-sm"
                  : "border-transparent opacity-75 hover:border-line hover:opacity-100",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={image.alt ?? `${title} preview ${index + 1}`}
                className={cn("h-16 w-24", coverFit(image.url))}
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default ProductGallery;
