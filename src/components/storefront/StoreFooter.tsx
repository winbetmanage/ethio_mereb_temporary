import Link from "next/link";
import { IconMail, IconPhone, IconShieldCheck } from "@tabler/icons-react";
import { STOREFRONT_FOOTER_NAV } from "@/config/navigation";
import { getMarketplaceRules } from "@/server/services/settings.service";
import { EthiomerebLogo } from "@/components/ui/EthiomerebLogo";

/** Storefront footer with marketplace, seller and trust links. */
export async function StoreFooter() {
  const rules = await getMarketplaceRules();

  return (
    <footer className="mt-16 border-t border-line bg-white">
      <div className="em-page py-12">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <EthiomerebLogo size="md" />
            <p className="mt-4 max-w-sm text-sm leading-6 text-ink-muted">
              {rules.brand.tagline} {rules.brand.supportLine}
            </p>
            <div className="mt-5 inline-flex items-start gap-2.5 rounded-xl border border-brand/20 bg-brand-light/60 px-3.5 py-3 text-sm text-brand-dark">
              <IconShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p>
                Every manual payment is verified by an admin and held in escrow until you confirm
                delivery. Disputes pause the release for a fair review.
              </p>
            </div>
            <ul className="mt-5 space-y-1.5 text-sm text-ink-muted">
              <li className="flex items-center gap-2">
                <IconMail className="size-4 text-ink-faint" aria-hidden="true" />
                Pay with {rules.payment.text}
              </li>
              <li className="flex items-center gap-2">
                <IconPhone className="size-4 text-ink-faint" aria-hidden="true" />
                Payouts processed weekly · minimum ETB {rules.payouts.minAmountEtb}
              </li>
            </ul>
          </div>

          <div className="grid gap-8 sm:grid-cols-3">
            {STOREFRONT_FOOTER_NAV.map((group) => (
              <div key={group.heading}>
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink">
                  {group.heading}
                </h2>
                <ul className="mt-3 space-y-2">
                  {group.links.map((link) => (
                    <li key={`${group.heading}-${link.href}-${link.label}`}>
                      <Link
                        href={link.href}
                        className="focus-ring rounded text-sm text-ink-muted transition hover:text-brand-dark"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-line pt-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {rules.brand.name}. Prices in Ethiopian Birr (ETB), VAT inclusive.
          </p>
          <p>
            Seller commission {rules.commission.summary} ·
            Listing fee ETB {rules.listing.feeEtb}.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default StoreFooter;
