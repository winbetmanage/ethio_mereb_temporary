import type { Metadata } from "next";
import Link from "next/link";
import {
  IconBuilding,
  IconBuildingStore,
  IconCircleCheck,
  IconExternalLink,
  IconFileText,
  IconMapPin,
  IconPhone,
  IconShieldCheck,
  IconUserCheck,
} from "@tabler/icons-react";
import { reviewKycAction, reviewSellerAction } from "@/actions/admin.actions";
import { DecisionForm, type DecisionOption } from "@/components/shared/DecisionForm";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { requireRole } from "@/lib/auth/guards";
import { formatDate, formatDateTime } from "@/lib/utils/badges";
import { firstParam, type SearchParamsRecord } from "@/lib/utils/catalog";
import { cn } from "@/lib/utils/cn";
import { formatETB } from "@/lib/utils/money";
import {
  listKycQueue,
  listSellerApplications,
} from "@/server/queries/admin.queries";
import { KYC_ID_TYPES } from "@/server/services/payout.service";
import type { KycQueueItem, SellerApplicationItem } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sellers & KYC",
  description: "Review seller applications and identity (KYC) submissions on Ethiomereb.",
};

const SELLER_OPTIONS: DecisionOption[] = [
  {
    value: "APPROVE",
    label: "Approve seller",
    tone: "primary",
    description:
      "The seller can add products and receive payouts after escrow release.",
    confirm: {
      title: "Approve this seller application?",
      description:
        "The seller can start adding products immediately. Make sure the store details are genuine.",
      confirmLabel: "Approve seller",
      variant: "primary",
    },
  },
  {
    value: "REJECT",
    label: "Reject application",
    tone: "danger",
    requiresNote: true,
    noteLabel: "Reason for rejection",
    notePlaceholder:
      "Explain what is missing or why the store cannot be approved (e.g. unclear store description, prohibited products, incomplete details). The applicant will see this note.",
    confirm: {
      title: "Reject this seller application?",
      description:
        "The applicant will see your note and can update their details and re-apply.",
      confirmLabel: "Reject application",
      variant: "danger",
    },
  },
];

const KYC_OPTIONS: DecisionOption[] = [
  {
    value: "APPROVE",
    label: "Verify KYC",
    tone: "primary",
    description:
      "Confirm the legal name matches the ID document, the document is valid and unexpired, and the photo is clear. The seller's payouts unlock and they receive the Verified seller badge.",
    confirm: {
      title: "Verify this seller's identity?",
      description:
        "KYC is marked VERIFIED. The seller's payouts unlock immediately and their public store shows a Verified seller badge.",
      confirmLabel: "Verify KYC",
      variant: "primary",
    },
  },
  {
    value: "REJECT",
    label: "Reject KYC",
    tone: "danger",
    requiresNote: true,
    noteLabel: "Reason for rejection",
    notePlaceholder:
      "Explain the problem (e.g. document unreadable, name does not match, expired ID). The seller can resubmit updated documents.",
    confirm: {
      title: "Reject this KYC submission?",
      description:
        "The seller will see your note and must submit new documents before KYC-gated payouts are unlocked.",
      confirmLabel: "Reject KYC",
      variant: "danger",
    },
  },
];

function idTypeLabel(value: string): string {
  return KYC_ID_TYPES.find((type) => type.value === value)?.label ?? value;
}

function SellerApplicationCard({ application }: { application: SellerApplicationItem }) {
  return (
    <article className="em-card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-surface-muted/40 px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex items-center gap-2 text-base font-bold text-ink">
              <IconBuildingStore className="size-4 text-brand" aria-hidden="true" />
              {application.storeName}
            </h3>
            <StatusBadge kind="seller" status={application.status} />
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Applied {formatDateTime(application.createdAt)} · by {application.userName} (
            <a href={`mailto:${application.userEmail}`} className="em-link">
              {application.userEmail}
            </a>
            )
          </p>
        </div>
        <span className="font-mono text-[11px] text-ink-faint">/seller/{application.slug}</span>
      </div>

      <div className="grid gap-5 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-3 text-sm">
          {application.tagline ? (
            <p className="text-sm font-medium italic text-ink">&ldquo;{application.tagline}&rdquo;</p>
          ) : null}
          {application.bio ? (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                About the store
              </p>
              <p className="mt-1 whitespace-pre-line text-sm leading-6 text-ink-muted">
                {application.bio}
              </p>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">This seller hasn&apos;t filled in their store details yet.</p>
          )}
          <dl className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-ink-muted">
            <div className="flex items-center gap-1.5">
              <IconMapPin className="size-3.5 text-ink-faint" aria-hidden="true" />
              <dt className="sr-only">Location</dt>
              <dd>{[application.city, application.region].filter(Boolean).join(", ") || "—"}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <IconPhone className="size-3.5 text-ink-faint" aria-hidden="true" />
              <dt className="sr-only">Phone</dt>
              <dd>{application.phone ?? application.userPhone ?? "—"}</dd>
            </div>
          </dl>
          {application.status === "APPROVED" && application.approvedAt ? (
            <p className="text-xs text-brand-dark">
              Approved {formatDate(application.approvedAt)} — storefront:{" "}
              <Link href={`/seller/${application.id}`} className="em-link inline-flex items-center gap-1">
                View store
                <IconExternalLink className="size-3" aria-hidden="true" />
              </Link>
            </p>
          ) : null}
          {application.rejectionReason ? (
            <p className="rounded-lg bg-danger-soft px-3 py-2 text-xs leading-5 text-danger">
              <span className="font-semibold">Rejection reason: </span>
              {application.rejectionReason}
            </p>
          ) : null}
        </div>

        <div className="lg:border-l lg:border-line lg:pl-5">
          {application.status === "PENDING" ? (
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                Decision
              </p>
              <DecisionForm
                action={reviewSellerAction}
                hiddenFields={{ sellerId: application.id }}
                options={SELLER_OPTIONS}
                submitLabel="Submit decision"
                compact
              />
            </div>
          ) : (
            <div className="rounded-xl border border-line bg-surface-muted/50 px-3.5 py-3 text-xs leading-5 text-ink-muted">
              <p className="flex items-center gap-1.5 font-semibold text-ink">
                <IconCircleCheck className="size-3.5 text-brand" aria-hidden="true" />
                Reviewed
              </p>
              <p className="mt-0.5">
                This application was {application.status === "APPROVED" ? "approved" : application.status.toLowerCase()}.
              </p>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function KycCard({ submission }: { submission: KycQueueItem }) {
  return (
    <article className="em-card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-surface-muted/40 px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-ink">{submission.storeName}</h3>
            <StatusBadge kind="kyc" status={submission.status} />
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Submitted {formatDateTime(submission.submittedAt)} · {submission.sellerEmail} · lifetime
            sales {formatETB(submission.lifetimeSales)}
          </p>
        </div>
        <Link
          href={`/admin/users?q=${encodeURIComponent(submission.sellerEmail)}`}
          className="em-link inline-flex items-center gap-1 text-xs"
        >
          <IconUserCheck className="size-3.5" aria-hidden="true" />
          Seller account
        </Link>
      </div>

      <div className="grid gap-5 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-3">
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                Legal name
              </dt>
              <dd className="mt-0.5 font-semibold text-ink">{submission.legalName}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                ID document
              </dt>
              <dd className="mt-0.5 font-medium text-ink">
                {idTypeLabel(submission.idType)} ·{" "}
                <span className="font-mono text-xs">{submission.idNumber}</span>
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-2">
            <a
              href={`/api/downloads/${submission.documentFileId}?inline=1`}
              target="_blank"
              rel="noreferrer"
              className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand/40 hover:text-brand-dark"
            >
              <IconFileText className="size-3.5" aria-hidden="true" />
              {submission.documentFileName}
              <IconExternalLink className="size-3" aria-hidden="true" />
            </a>
            {submission.businessLicenseFileId ? (
              <a
                href={`/api/downloads/${submission.businessLicenseFileId}?inline=1`}
                target="_blank"
                rel="noreferrer"
                className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand/40 hover:text-brand-dark"
              >
                <IconBuilding className="size-3.5" aria-hidden="true" />
                {submission.businessLicenseFileName ?? "Business licence"}
                <IconExternalLink className="size-3" aria-hidden="true" />
              </a>
            ) : null}
          </div>

          {submission.reviewNotes ? (
            <p
              className={cn(
                "rounded-lg px-3 py-2 text-xs leading-5",
                submission.status === "REJECTED"
                  ? "bg-danger-soft text-danger"
                  : "bg-surface-muted/70 text-ink-muted",
              )}
            >
              <span className="font-semibold">Reviewer notes: </span>
              <span className="whitespace-pre-line">{submission.reviewNotes}</span>
            </p>
          ) : null}
          {submission.reviewedAt ? (
            <p className="text-[11px] text-ink-faint">
              Reviewed {formatDateTime(submission.reviewedAt)}
            </p>
          ) : null}
        </div>

        <div className="lg:border-l lg:border-line lg:pl-5">
          {submission.status === "PENDING" ? (
            <div className="space-y-2.5">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                <IconShieldCheck className="size-3.5" aria-hidden="true" />
                KYC decision
              </p>
              <DecisionForm
                action={reviewKycAction}
                hiddenFields={{ submissionId: submission.id }}
                options={KYC_OPTIONS}
                submitLabel="Submit decision"
                compact
              />
            </div>
          ) : (
            <div className="rounded-xl border border-line bg-surface-muted/50 px-3.5 py-3 text-xs leading-5 text-ink-muted">
              <p className="flex items-center gap-1.5 font-semibold text-ink">
                <IconCircleCheck className="size-3.5 text-brand" aria-hidden="true" />
                Reviewed
              </p>
              <p className="mt-0.5">
                This submission is {submission.status.toLowerCase()}.
              </p>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

interface AdminSellersPageProps {
  searchParams: Promise<SearchParamsRecord>;
}

export default async function AdminSellersPage({ searchParams }: AdminSellersPageProps) {
  await requireRole("ADMIN", "/admin/sellers");
  const raw = await searchParams;
  const tab = firstParam(raw.tab) === "kyc" ? "kyc" : "applications";

  const [applications, kycSubmissions] = await Promise.all([
    listSellerApplications(),
    listKycQueue(),
  ]);

  const pendingApplications = applications.filter((item) => item.status === "PENDING");
  const reviewedApplications = applications.filter((item) => item.status !== "PENDING");
  const pendingKyc = kycSubmissions.filter((item) => item.status === "PENDING");
  const reviewedKyc = kycSubmissions.filter((item) => item.status !== "PENDING");

  const tabs = [
    {
      value: "applications" as const,
      label: "Seller applications",
      count: pendingApplications.length,
      href: "/admin/sellers",
    },
    {
      value: "kyc" as const,
      label: "KYC submissions",
      count: pendingKyc.length,
      href: "/admin/sellers?tab=kyc",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="em-eyebrow">Trust &amp; compliance</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Sellers &amp; KYC
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
          Approve genuine stores before they can list products, and verify seller identities so
          payouts remain compliant. KYC is required at ETB 5,000 lifetime sales or from the 3rd
          payout request.
        </p>
      </div>

      <nav aria-label="Seller review sections" className="scrollbar-none -mx-1 overflow-x-auto">
        <ul className="flex min-w-max items-center gap-1.5 px-1">
          {tabs.map((item) => {
            const active = item.value === tab;
            return (
              <li key={item.value}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "focus-ring inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                    active
                      ? "border-brand bg-brand text-white shadow-sm"
                      : "border-line bg-white text-ink-muted hover:border-brand/40 hover:text-brand-dark",
                  )}
                >
                  {item.label}
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-[10px] tabular-nums",
                      active ? "bg-white/20 text-white" : "bg-surface-muted text-ink-muted",
                    )}
                  >
                    {item.count} pending
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {tab === "applications" ? (
        <div className="space-y-6">
          <section className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-ink">
                Pending applications{" "}
                <span className="text-ink-faint">({pendingApplications.length})</span>
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Oldest first is not guaranteed — review all pending stores before approving.
              </p>
            </div>
            {pendingApplications.length === 0 ? (
              <EmptyState
                icon={IconBuildingStore}
                title="No seller applications waiting"
                description="When someone applies to sell on Ethiomereb, their store details will appear here for approval."
                compact
              />
            ) : (
              pendingApplications.map((application) => (
                <SellerApplicationCard key={application.id} application={application} />
              ))
            )}
          </section>

          {reviewedApplications.length > 0 ? (
            <section className="space-y-4">
              <h2 className="text-base font-bold text-ink">
                Reviewed applications{" "}
                <span className="text-ink-faint">({reviewedApplications.length})</span>
              </h2>
              {reviewedApplications.map((application) => (
                <SellerApplicationCard key={application.id} application={application} />
              ))}
            </section>
          ) : null}
        </div>
      ) : (
        <div className="space-y-6">
          <section className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-ink">
                Pending KYC submissions{" "}
                <span className="text-ink-faint">({pendingKyc.length})</span>
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Open each document and check that the legal name, ID number and photo match.
              </p>
            </div>
            {pendingKyc.length === 0 ? (
              <EmptyState
                icon={IconShieldCheck}
                title="No KYC submissions waiting"
                description="When a seller submits identity documents for verification, they will appear here."
                compact
              />
            ) : (
              pendingKyc.map((submission) => (
                <KycCard key={submission.id} submission={submission} />
              ))
            )}
          </section>

          {reviewedKyc.length > 0 ? (
            <section className="space-y-4">
              <h2 className="text-base font-bold text-ink">
                Reviewed KYC submissions{" "}
                <span className="text-ink-faint">({reviewedKyc.length})</span>
              </h2>
              {reviewedKyc.map((submission) => (
                <KycCard key={submission.id} submission={submission} />
              ))}
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
