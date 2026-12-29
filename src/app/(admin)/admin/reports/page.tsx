import type { Metadata } from "next";
import Link from "next/link";
import { IconExternalLink, IconFlag, IconPackage } from "@tabler/icons-react";
import { reviewReportAction } from "@/actions/admin.actions";
import { DecisionForm, type DecisionOption } from "@/components/shared/DecisionForm";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { formatDateTime, REPORT_STATUS_META } from "@/lib/utils/badges";
import { firstParam, type SearchParamsRecord } from "@/lib/utils/catalog";
import { cn } from "@/lib/utils/cn";
import { listAdminReports } from "@/server/queries/admin.queries";
import type { AdminReportItem, ReportStatus } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reports",
  description: "Review buyer reports on Ethiomereb listings and users, suspend listings and record outcomes.",
};

const TABS: { value: ReportStatus | "ALL"; label: string }[] = [
  { value: "OPEN", label: REPORT_STATUS_META.OPEN.label },
  { value: "RESOLVED", label: REPORT_STATUS_META.RESOLVED.label },
  { value: "DISMISSED", label: REPORT_STATUS_META.DISMISSED.label },
  { value: "ALL", label: "All reports" },
];

function reportOptions(report: AdminReportItem): DecisionOption[] {
  const resolve: DecisionOption = {
    value: "RESOLVE",
    label: "Resolve report",
    tone: "primary",
    requiresNote: true,
    noteLabel: "Resolution notes",
    notePlaceholder:
      "Summarise what you found and the action taken. This is recorded on the report and in the audit log.",
    checkbox: report.productId
      ? {
          name: "suspendProduct",
          label:
            "Also suspend this listing (hides it from the catalog and stops new orders until reviewed)",
        }
      : undefined,
    confirm: {
      title: "Resolve this report?",
      description: report.productId
        ? "The report is marked RESOLVED and your notes are saved. Tick the suspend checkbox first if the listing should be taken down as well."
        : "The report is marked RESOLVED and your notes are saved.",
      confirmLabel: "Resolve report",
      variant: "primary",
    },
  };

  const dismiss: DecisionOption = {
    value: "DISMISS",
    label: "Dismiss report",
    tone: "outline",
    requiresNote: true,
    noteLabel: "Resolution notes",
    notePlaceholder:
      "Explain why no action is needed (e.g. the listing matches its description). This is recorded on the report.",
    confirm: {
      title: "Dismiss this report?",
      description:
        "The report is marked DISMISSED and the listing stays live. Your notes are saved for the record.",
      confirmLabel: "Dismiss report",
      variant: "primary",
    },
  };

  return [resolve, dismiss];
}

interface AdminReportsPageProps {
  searchParams: Promise<SearchParamsRecord>;
}

export default async function AdminReportsPage({ searchParams }: AdminReportsPageProps) {
  await requireRole("ADMIN", "/admin/reports");
  const raw = await searchParams;
  const statusRaw = firstParam(raw.status);
  const status: ReportStatus | "ALL" =
    statusRaw === "ALL"
      ? "ALL"
      : statusRaw && statusRaw in REPORT_STATUS_META
        ? (statusRaw as ReportStatus)
        : "OPEN";

  const reports = await listAdminReports(status === "ALL" ? undefined : status);
  const activeTab = TABS.find((tab) => tab.value === status) ?? TABS[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="em-eyebrow">Trust &amp; safety</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Reports
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
            Buyer reports on listings and users. Resolve a report with notes when action is needed
            — you can suspend the listing at the same time — or dismiss it when the listing is fine.
          </p>
        </div>
        <Button href="/admin/products?status=SUSPENDED" variant="outline" size="sm">
          Suspended listings
        </Button>
      </div>

      {/* Status tabs */}
      <nav aria-label="Filter reports by status" className="scrollbar-none -mx-1 overflow-x-auto">
        <ul className="flex min-w-max items-center gap-1.5 px-1">
          {TABS.map((tab) => {
            const active = tab.value === status;
            return (
              <li key={tab.value}>
                <Link
                  href={tab.value === "OPEN" ? "/admin/reports" : `/admin/reports?status=${tab.value}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "focus-ring inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                    active
                      ? "border-brand bg-brand text-white shadow-sm"
                      : "border-line bg-white text-ink-muted hover:border-brand/40 hover:text-brand-dark",
                  )}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {reports.length === 0 ? (
        <EmptyState
          icon={IconFlag}
          title={status === "OPEN" ? "No open reports" : `No reports are “${activeTab.label}”`}
          description={
            status === "OPEN"
              ? "When a buyer reports a listing or user from the product page, it will appear here for review."
              : "Try another tab to see other reports."
          }
          action={
            status === "OPEN" ? (
              <Button href="/admin/reports?status=ALL" variant="outline">
                View all reports
              </Button>
            ) : (
              <Button href="/admin/reports" variant="outline">
                Back to open reports
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          <p className="text-xs font-medium text-ink-muted">
            {reports.length} report{reports.length === 1 ? "" : "s"} · {activeTab.label.toLowerCase()}
          </p>

          {reports.map((report) => {
            const isOpen = report.status === "OPEN";
            return (
              <article key={report.id} className="em-card overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-surface-muted/40 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge kind="report" status={report.status} />
                      <span className="text-sm font-bold text-ink">{report.reason}</span>
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">
                      Reported by {report.reporterName} ({report.reporterEmail}) on{" "}
                      {formatDateTime(report.createdAt)}
                    </p>
                  </div>
                  {report.resolvedAt ? (
                    <p className="text-[11px] text-ink-faint">
                      Reviewed {formatDateTime(report.resolvedAt)}
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-5 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                  <div className="space-y-3">
                    {report.productId ? (
                      <div className="rounded-xl border border-line bg-white px-3.5 py-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                          Reported listing
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <IconPackage className="size-4 text-brand" aria-hidden="true" />
                          <Link
                            href={`/product/${report.productSlug}`}
                            className="em-link inline-flex items-center gap-1 text-sm font-semibold"
                          >
                            {report.productTitle ?? report.productId}
                            <IconExternalLink className="size-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    ) : null}

                    {report.reportedUserId ? (
                      <div className="rounded-xl border border-line bg-white px-3.5 py-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                          Reported user
                        </p>
                        <Link
                          href={`/admin/users?q=${encodeURIComponent(report.reportedUserName ?? "")}`}
                          className="em-link mt-1 inline-block text-sm font-semibold"
                        >
                          {report.reportedUserName ?? report.reportedUserId}
                        </Link>
                      </div>
                    ) : null}

                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                        Report details
                      </p>
                      <p className="mt-1 whitespace-pre-line rounded-xl border border-line bg-surface-muted/50 px-3.5 py-3 text-sm leading-6 text-ink">
                        {report.details}
                      </p>
                    </div>

                    {report.resolutionNotes ? (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                          Resolution notes
                        </p>
                        <p className="mt-1 whitespace-pre-line rounded-xl bg-surface-muted/70 px-3.5 py-3 text-sm leading-6 text-ink-muted">
                          {report.resolutionNotes}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <div className="lg:border-l lg:border-line lg:pl-5">
                    {isOpen ? (
                      <div className="space-y-2.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                          Decision
                        </p>
                        <DecisionForm
                          action={reviewReportAction}
                          hiddenFields={{ reportId: report.id }}
                          options={reportOptions(report)}
                          submitLabel="Submit decision"
                          compact
                        />
                      </div>
                    ) : (
                      <div className="rounded-xl border border-line bg-surface-muted/50 px-3.5 py-3 text-xs leading-5 text-ink-muted">
                        <p className="font-semibold text-ink">
                          {report.status === "RESOLVED" ? "Report resolved" : "Report dismissed"}
                        </p>
                        <p className="mt-0.5">
                          {report.status === "RESOLVED"
                            ? "Action was taken on this report. See the resolution notes for details."
                            : "No action was taken against the listing or user."}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
