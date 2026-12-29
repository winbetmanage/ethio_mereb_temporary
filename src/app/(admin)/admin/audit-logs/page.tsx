import type { Metadata } from "next";
import { IconFileText, IconFilter } from "@tabler/icons-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/utils/badges";
import { firstParam, type SearchParamsRecord } from "@/lib/utils/catalog";
import { listAuditLogs } from "@/server/queries/admin.queries";
import { AUDIT_ACTIONS } from "@/server/services/audit.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Audit logs",
  description: "Immutable audit trail of every sensitive action taken on Ethiomereb.",
};

const ACTION_VALUES: string[] = Array.from(new Set(Object.values(AUDIT_ACTIONS))).sort();

const ROLE_TONE: Record<string, "info" | "brand" | "gold" | "neutral"> = {
  BUYER: "info",
  SELLER: "brand",
  ADMIN: "gold",
};

function actionTone(action: string): "brand" | "warning" | "danger" | "info" | "neutral" {
  if (
    action.includes("rejected") ||
    action.includes("refunded") ||
    action.includes("suspended") ||
    action.includes("status_changed")
  ) {
    return "danger";
  }
  if (action.includes("approved") || action.includes("released") || action.includes("paid") || action.includes("confirmed")) {
    return "brand";
  }
  if (action.includes("submitted") || action.includes("applied") || action.includes("requested") || action.includes("created")) {
    return "warning";
  }
  if (action.includes("dispute") || action.includes("report")) {
    return "info";
  }
  return "neutral";
}

interface AdminAuditLogsPageProps {
  searchParams: Promise<SearchParamsRecord>;
}

export default async function AdminAuditLogsPage({ searchParams }: AdminAuditLogsPageProps) {
  await requireRole("ADMIN", "/admin/audit-logs");
  const raw = await searchParams;
  const actionRaw = (firstParam(raw.action) ?? "").trim();
  const action = ACTION_VALUES.includes(actionRaw) ? actionRaw : "";

  const logs = await listAuditLogs({ action: action || undefined, limit: 200 });

  return (
    <div className="space-y-6">
      <div>
        <p className="em-eyebrow">Accountability</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Audit logs
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
          Every sensitive action — payment approvals, escrow releases, dispute resolutions, payouts,
          user suspensions and moderation decisions — is recorded with the actor, entity and time.
        </p>
      </div>

      {/* Filter */}
      <form
        method="GET"
        action="/admin/audit-logs"
        className="em-card flex flex-col gap-3 p-4 sm:flex-row sm:items-end"
      >
        <div className="min-w-0 flex-1">
          <label htmlFor="audit-action" className="em-label">
            Filter by action
          </label>
          <select id="audit-action" name="action" defaultValue={action} className="em-select">
            <option value="">All actions</option>
            {ACTION_VALUES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <Button type="submit" size="md">
            <IconFilter className="size-4" aria-hidden="true" />
            Apply filter
          </Button>
          {action ? (
            <Button href="/admin/audit-logs" variant="outline" size="md">
              Clear
            </Button>
          ) : null}
        </div>
      </form>

      {logs.length === 0 ? (
        <EmptyState
          icon={IconFileText}
          title={action ? `No log entries for “${action}”` : "No audit log entries yet"}
          description={
            action
              ? "No activity has been recorded for this action. Try clearing the filter."
              : "As soon as users register, orders are placed or admins take decisions, the audit trail will appear here."
          }
          action={
            action ? (
              <Button href="/admin/audit-logs" variant="outline">
                Clear filter
              </Button>
            ) : undefined
          }
        />
      ) : (
        <section className="em-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
            <h2 className="text-sm font-bold text-ink">
              {logs.length} entr{logs.length === 1 ? "y" : "ies"}
              {action ? (
                <>
                  {" "}
                  for <span className="font-mono text-xs text-brand-dark">{action}</span>
                </>
              ) : null}
            </h2>
            <span className="text-[11px] text-ink-faint">Newest first · up to 200 entries</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-muted/50 text-[11px] uppercase tracking-wide text-ink-faint">
                  <th scope="col" className="px-5 py-2.5 font-semibold">When</th>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Actor</th>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Action</th>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Summary</th>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Entity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {logs.map((log) => (
                  <tr key={log.id} className="align-top">
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-ink-muted">
                      <p className="font-medium text-ink">{formatDateTime(log.createdAt)}</p>
                      {log.ipAddress ? (
                        <p className="mt-0.5 font-mono text-[11px] text-ink-faint">{log.ipAddress}</p>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5">
                      {log.actorName || log.actorEmail ? (
                        <>
                          <p className="text-xs font-semibold text-ink">
                            {log.actorName ?? log.actorEmail}
                          </p>
                          <p className="mt-0.5 break-all text-[11px] text-ink-muted">
                            {log.actorEmail ?? "—"}
                          </p>
                          {log.actorRole ? (
                            <div className="mt-1">
                              <Badge tone={ROLE_TONE[log.actorRole] ?? "neutral"}>{log.actorRole}</Badge>
                            </div>
                          ) : null}
                        </>
                      ) : (
                        <span className="text-xs text-ink-faint">System</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <Badge tone={actionTone(log.action)}>{log.action}</Badge>
                    </td>
                    <td className="max-w-[360px] px-5 py-3.5">
                      <p className="text-xs leading-5 text-ink">{log.summary}</p>
                      {log.metadata ? (
                        <details className="mt-1.5">
                          <summary className="focus-ring cursor-pointer rounded text-[11px] font-semibold text-brand-dark hover:underline">
                            View metadata
                          </summary>
                          <pre className="mt-1.5 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-line bg-surface-muted/60 p-2.5 font-mono text-[10px] leading-4 text-ink-muted">
                            {formatMetadata(log.metadata)}
                          </pre>
                        </details>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-ink-muted">
                      <p className="font-semibold text-ink">{log.entityType}</p>
                      {log.entityId ? (
                        <p className="mt-0.5 break-all font-mono text-[11px] text-ink-faint">
                          {log.entityId}
                        </p>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function formatMetadata(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}
