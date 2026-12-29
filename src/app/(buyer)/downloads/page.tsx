import type { Metadata } from "next";
import { IconDownload } from "@tabler/icons-react";
import { FileRow } from "@/components/buyer/FileRow";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { getBuyerDownloads } from "@/server/queries/buyer.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "My files" };

export default async function DownloadsPage() {
  const session = await requireRole("BUYER", "/downloads");
  const files = await getBuyerDownloads(session.id);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">My files</h1>
        {files.length > 0 ? (
          <p className="mt-1 text-[15px] text-ink-muted">These files are for you only. Please don&apos;t share them.</p>
        ) : null}
      </div>

      {files.length === 0 ? (
        <EmptyState
          icon={IconDownload}
          title="No files yet"
          description="When you buy a digital product, its files appear here as soon as we confirm your payment."
          action={
            <Button href="/catalog?type=DIGITAL_DOWNLOAD" size="lg">
              Find digital products
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {files.map((file) => (
            <FileRow key={`${file.orderItemId}-${file.fileId}`} file={file} />
          ))}
        </ul>
      )}
    </div>
  );
}
