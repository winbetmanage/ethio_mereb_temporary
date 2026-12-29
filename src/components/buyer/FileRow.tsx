import Link from "next/link";
import {
  IconBook,
  IconDownload,
  IconFileMusic,
  IconFileText,
  IconFileZip,
  IconMovie,
  IconPhoto,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/Badge";
import { canReadInline, formatFileSize } from "@/lib/utils/badges";
import type { BuyerDownloadItem } from "@/types";

function fileIconFor(mimeType: string) {
  if (mimeType.startsWith("image/")) return IconPhoto;
  if (mimeType.startsWith("video/")) return IconMovie;
  if (mimeType.startsWith("audio/")) return IconFileMusic;
  if (/zip|rar|7z/.test(mimeType)) return IconFileZip;
  return IconFileText;
}

/** One purchased file with its download button. */
export function FileRow({ file }: { file: BuyerDownloadItem }) {
  const Icon = fileIconFor(file.mimeType);
  return (
    <li className="em-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-base font-bold text-ink">
            <span className="break-words">{file.title}</span>
            {file.downloadCount === 0 ? <Badge tone="brand">New</Badge> : null}
          </p>
          <p className="mt-0.5 text-sm text-ink-muted">
            {file.title !== file.productTitle ? `${file.productTitle} · ` : ""}
            {formatFileSize(file.sizeBytes)} ·{" "}
            <Link href={`/orders/${file.orderId}`} className="em-link">
              View order
            </Link>
          </p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        {canReadInline(file.mimeType) ? (
          <a
            href={`/api/downloads/${file.fileId}?inline=1`}
            target="_blank"
            rel="noreferrer"
            className="focus-ring inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line bg-white px-5 text-sm font-semibold text-ink transition-colors hover:border-brand/40 hover:text-brand-dark"
          >
            <IconBook className="size-4" aria-hidden="true" />
            Read
          </a>
        ) : null}
      {/* A plain link: Next.js could pre-load a <Link>, which would count as a download. */}
      <a
        href={`/api/downloads/${file.fileId}`}
        className="focus-ring inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark"
      >
        <IconDownload className="size-4" aria-hidden="true" />
        Download
      </a>
      </div>
    </li>
  );
}
