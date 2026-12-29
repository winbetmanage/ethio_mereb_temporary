import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { IconBuildingStore, IconKey } from "@tabler/icons-react";
import { ProfileForm } from "@/components/buyer/ProfileForm";
import { Button } from "@/components/ui/Button";
import { requireRole } from "@/lib/auth/guards";
import { getBuyerProfile } from "@/server/queries/buyer.queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "My details" };

export default async function ProfilePage() {
  const session = await requireRole("BUYER", "/profile");
  const profile = await getBuyerProfile(session.id);
  if (!profile) redirect("/login?next=%2Fprofile");

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">My details</h1>
        <p className="mt-1 break-words text-[15px] text-ink-muted">Signed in as {profile.email}</p>
      </div>

      <section className="em-card p-5 sm:p-6">
        <ProfileForm defaults={{ name: profile.name, phone: profile.phone, locale: profile.locale }} />
      </section>

      <section className="em-card divide-y divide-line">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-base font-semibold text-ink">Password</p>
          <Button href="/account/password" variant="outline">
            <IconKey className="size-4" aria-hidden="true" />
            Change password
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-base font-semibold text-ink">Want to sell on Ethiomereb?</p>
          <Button href="/become-seller" variant="outline">
            <IconBuildingStore className="size-4" aria-hidden="true" />
            Become a seller
          </Button>
        </div>
      </section>
    </div>
  );
}
