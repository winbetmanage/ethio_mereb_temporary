import type { Metadata } from "next";
import Link from "next/link";
import { IconSearch, IconShieldExclamation, IconUserCheck, IconUsers } from "@tabler/icons-react";
import { updateUserStatusAction } from "@/actions/admin.actions";
import { DecisionForm, type DecisionOption } from "@/components/shared/DecisionForm";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { formatDate, formatDateTime } from "@/lib/utils/badges";
import { firstParam, type SearchParamsRecord } from "@/lib/utils/catalog";
import { listAdminUsers } from "@/server/queries/admin.queries";
import type { AdminUserRow, UserRole } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Users",
  description: "Search Ethiomereb accounts and suspend or reactivate buyers and sellers.",
};

const ROLES: { value: UserRole | "ALL"; label: string }[] = [
  { value: "ALL", label: "All roles" },
  { value: "BUYER", label: "Buyers" },
  { value: "SELLER", label: "Sellers" },
  { value: "ADMIN", label: "Admins" },
];

const ROLE_TONE: Record<UserRole, "info" | "brand" | "gold"> = {
  BUYER: "info",
  SELLER: "brand",
  ADMIN: "gold",
};

function decisionFor(user: AdminUserRow, isSelf: boolean): DecisionOption[] | null {
  if (isSelf || user.role === "ADMIN") return null;
  if (user.status === "ACTIVE") {
    return [
      {
        value: "SUSPENDED",
        label: "Suspend account",
        tone: "danger",
        requiresNote: true,
        noteLabel: "Reason for suspension",
        notePlaceholder:
          "Internal record of why the account is being suspended (e.g. fraud report, sharing purchased files, abusive behaviour). The user is signed out immediately.",
        confirm: {
          title: "Suspend this account?",
          description: `${user.name} (${user.email}) will be signed out immediately and cannot log in, buy or sell until reactivated. Their existing sessions are invalidated on the next request.`,
          confirmLabel: "Suspend account",
          variant: "danger",
        },
      },
    ];
  }
  return [
    {
      value: "ACTIVE",
      label: "Reactivate account",
      tone: "primary",
      description:
        "The account is restored to active status and the user can sign in again with their existing role.",
      confirm: {
        title: "Reactivate this account?",
        description: `${user.name} (${user.email}) will be able to sign in again and use Ethiomereb as a ${user.role.toLowerCase()}.`,
        confirmLabel: "Reactivate account",
        variant: "primary",
      },
    },
  ];
}

interface AdminUsersPageProps {
  searchParams: Promise<SearchParamsRecord>;
}

export default async function AdminUsersPage({ searchParams }: AdminUsersPageProps) {
  const session = await requireRole("ADMIN", "/admin/users");
  const raw = await searchParams;

  const q = (firstParam(raw.q) ?? "").trim();
  const roleRaw = firstParam(raw.role);
  const role: UserRole | "ALL" =
    roleRaw && roleRaw !== "ALL" && ["BUYER", "SELLER", "ADMIN"].includes(roleRaw)
      ? (roleRaw as UserRole)
      : "ALL";

  const users = await listAdminUsers({
    q: q || undefined,
    role: role === "ALL" ? undefined : role,
    limit: 150,
  });

  const suspendedCount = users.filter((user) => user.status === "SUSPENDED").length;
  const filtered = Boolean(q) || role !== "ALL";

  return (
    <div className="space-y-6">
      <div>
        <p className="em-eyebrow">Accounts</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Users
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">
          Search buyers, sellers and admins. Suspending an account signs the user out immediately
          and blocks login, checkout and selling until reactivated. Admin accounts are protected.
        </p>
      </div>

      {/* Search */}
      <form
        method="GET"
        action="/admin/users"
        className="em-card flex flex-col gap-3 p-4 sm:flex-row sm:items-end"
      >
        <div className="min-w-0 flex-1">
          <label htmlFor="user-search" className="em-label">
            Search by name or email
          </label>
          <div className="relative">
            <IconSearch
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
              aria-hidden="true"
            />
            <input
              id="user-search"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="e.g. hana@example.com or Hana"
              className="em-input pl-10"
              maxLength={120}
            />
          </div>
        </div>
        <div className="sm:w-44">
          <label htmlFor="user-role" className="em-label">
            Role
          </label>
          <select id="user-role" name="role" defaultValue={role} className="em-select">
            {ROLES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <Button type="submit" size="md">
            <IconSearch className="size-4" aria-hidden="true" />
            Search
          </Button>
          {filtered ? (
            <Button href="/admin/users" variant="outline" size="md">
              Clear
            </Button>
          ) : null}
        </div>
      </form>

      {users.length === 0 ? (
        <EmptyState
          icon={IconUsers}
          title={filtered ? "No users match your search" : "No users yet"}
          description={
            filtered
              ? "Try a different name, email or role filter, or clear the search to see all accounts."
              : "Registered buyers, sellers and admins will appear here."
          }
          action={
            filtered ? (
              <Button href="/admin/users" variant="outline">
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <section className="em-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
            <h2 className="text-sm font-bold text-ink">
              {users.length} account{users.length === 1 ? "" : "s"}
              {filtered ? " matching" : ""}
            </h2>
            <div className="flex items-center gap-3 text-[11px] text-ink-faint">
              {suspendedCount > 0 ? (
                <span className="inline-flex items-center gap-1 font-semibold text-danger">
                  <IconShieldExclamation className="size-3.5" aria-hidden="true" />
                  {suspendedCount} suspended
                </span>
              ) : null}
              <span>Newest accounts first · up to 150</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-muted/50 text-[11px] uppercase tracking-wide text-ink-faint">
                  <th scope="col" className="px-5 py-2.5 font-semibold">User</th>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Role &amp; status</th>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Store</th>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Activity</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-semibold">Orders</th>
                  <th scope="col" className="px-5 py-2.5 font-semibold">Account action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((user) => {
                  const isSelf = user.id === session.id;
                  const options = decisionFor(user, isSelf);
                  return (
                    <tr key={user.id} className="align-top">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-ink">
                          {user.name}
                          {isSelf ? (
                            <span className="ml-1.5 text-[11px] font-normal text-ink-faint">(you)</span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 break-all text-xs text-ink-muted">{user.email}</p>
                        {user.phone ? (
                          <p className="mt-0.5 text-[11px] text-ink-faint">{user.phone}</p>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-col items-start gap-1.5">
                          <Badge tone={ROLE_TONE[user.role]}>{user.role}</Badge>
                          <Badge tone={user.status === "ACTIVE" ? "success" : "danger"} dot>
                            {user.status === "ACTIVE" ? "Active" : "Suspended"}
                          </Badge>
                          <span className="text-[11px] text-ink-faint">Locale: {user.locale}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        {user.sellerId && user.sellerStoreName ? (
                          <>
                            <Link
                              href={`/seller/${user.sellerId}`}
                              className="em-link text-xs font-semibold"
                            >
                              {user.sellerStoreName}
                            </Link>
                            {user.sellerStatus ? (
                              <div className="mt-1">
                                <StatusBadge kind="seller" status={user.sellerStatus} />
                              </div>
                            ) : null}
                          </>
                        ) : (
                          <span className="text-xs text-ink-faint">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-ink-muted">
                        <p>Joined {formatDate(user.createdAt)}</p>
                        <p className="mt-0.5 text-[11px] text-ink-faint">
                          {user.lastLoginAt
                            ? `Last login ${formatDateTime(user.lastLoginAt)}`
                            : "Never signed in"}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-ink">
                        {user.ordersCount}
                      </td>
                      <td className="w-[260px] px-5 py-3.5">
                        {options ? (
                          <DecisionForm
                            action={updateUserStatusAction}
                            hiddenFields={{ userId: user.id }}
                            decisionField="status"
                            notesField="reason"
                            options={options}
                            submitLabel={user.status === "ACTIVE" ? "Suspend account" : "Reactivate account"}
                            compact
                          />
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-ink-faint">
                            <IconUserCheck className="size-3.5" aria-hidden="true" />
                            {isSelf ? "Your own account" : "Admin accounts are protected"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
