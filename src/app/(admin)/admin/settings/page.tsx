import type { Metadata } from "next";
import type { ReactNode } from "react";
import { IconBuildingBank, IconClock, IconPercentage, IconWallet, type TablerIcon } from "@tabler/icons-react";
import { PaymentAccounts } from "@/components/admin/PaymentAccounts";
import { PayoutTypes } from "@/components/admin/PayoutTypes";
import { CommissionForm, EscrowTimeForm } from "@/components/admin/SettingsForms";
import { requireRole } from "@/lib/auth/guards";
import { listPaymentAccounts, readPayoutTypes, readSettings } from "@/server/services/settings.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Settings" };

function SettingsCard({
  icon: Icon,
  title,
  description,
  className,
  children,
}: {
  icon: TablerIcon;
  title: string;
  description: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`em-card p-5 sm:p-6 ${className ?? ""}`}>
      <h2 className="flex items-center gap-2.5 text-lg font-bold text-ink">
        <Icon className="size-5 text-brand" aria-hidden="true" />
        {title}
      </h2>
      <p className="mb-5 mt-1 text-sm leading-6 text-ink-muted">{description}</p>
      {children}
    </section>
  );
}

export default async function AdminSettingsPage() {
  await requireRole("ADMIN", "/admin/settings");
  const [settings, accounts, payoutTypes] = await Promise.all([
    readSettings(),
    listPaymentAccounts(),
    readPayoutTypes(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Settings</h1>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <SettingsCard
          icon={IconBuildingBank}
          title="Payment accounts"
          description="Buyers send their money to these accounts."
          className="xl:col-span-2"
        >
          <PaymentAccounts accounts={accounts} />
        </SettingsCard>
        <SettingsCard
          icon={IconWallet}
          title="Accounts sellers can use"
          description="Sellers choose one of these when they tell us where to send their earnings."
          className="xl:col-span-2"
        >
          <PayoutTypes types={payoutTypes} />
        </SettingsCard>
        <SettingsCard icon={IconPercentage} title="Commission" description="Your share of every sale. The seller gets the rest.">
          <CommissionForm standardRate={settings.standardRate} newSellerRate={settings.newSellerRate} />
        </SettingsCard>
        <SettingsCard
          icon={IconClock}
          title="Escrow time"
          description="How long we keep the money before the seller can be paid, unless the buyer confirms earlier."
        >
          <EscrowTimeForm holdHours={settings.holdHours} />
        </SettingsCard>
      </div>
    </div>
  );
}
