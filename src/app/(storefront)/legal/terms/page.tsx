import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/storefront/LegalPage";
import { getMarketplaceRules } from "@/server/services/settings.service";
import { formatETB } from "@/lib/utils/money";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "The rules for buying and selling on Ethiomereb: accounts, manual payments, escrow, delivery, disputes, commissions and acceptable use.",
};

export default async function TermsOfServicePage() {
  const RULES = await getMarketplaceRules();

  return (
    <LegalPage
      title="Terms of Service"
      description={`These Terms govern your use of ${RULES.brand.name}. By creating an account or placing an order you agree to them.`}
    >
      <p>
        Welcome to {RULES.brand.name} — {RULES.brand.tagline.toLowerCase()} {RULES.brand.supportLine}
      </p>

      <h2>1. About the marketplace</h2>
      <p>
        {RULES.brand.name} is an online marketplace that connects buyers in Ethiopia and the diaspora
        with Ethiopian sellers of digital products and fixed-scope services (service packs, website
        packs and preorders). We operate the platform, verify manual payments, hold funds in escrow
        and mediate disputes. Sellers are independent and are responsible for their listings and
        deliveries.
      </p>

      <h2>2. Accounts</h2>
      <ul>
        <li>You must provide accurate information and be at least 18 years old.</li>
        <li>
          Accounts have a single role: buyer, seller or administrator. When a seller application is
          approved, the account becomes a seller account. Administrator accounts cannot apply to sell.
        </li>
        <li>Keep your password secure. You are responsible for activity under your account.</li>
        <li>
          We may suspend or close accounts that breach these Terms, engage in fraud or abuse, or
          break the law. Suspended users cannot sign in.
        </li>
      </ul>

      <h2>3. Buying</h2>
      <h3>Orders and pricing</h3>
      <ul>
        <li>
          All prices are listed in Ethiopian Birr (ETB) and are inclusive of VAT where applicable.
          The buyer pays the listed price — there is no buyer-side platform fee.
        </li>
        <li>
          Product prices range from {formatETB(RULES.pricing.minProductPriceEtb)} to{" "}
          {formatETB(RULES.pricing.maxProductPriceEtb)}. Quantity per item is limited to{" "}
          {RULES.pricing.minQuantityPerItem}–{RULES.pricing.maxQuantityPerItem}.
        </li>
        <li>
          A contract of sale is formed between you and the seller when an admin confirms your payment
          and the order enters escrow.
        </li>
      </ul>

      <h3>Manual payment verification</h3>
      <ul>
        <li>
          Payments in this version are made manually via{" "}
          {RULES.payment.text}. You must send the exact total to the account shown at checkout and
          submit the transaction ID or a clear screenshot.
        </li>
        <li>
          An administrator reviews your proof. If approved, the order moves to paid and the funds are
          held in escrow. If rejected, you will see the reason on the order page and may submit a new
          proof.
        </li>
        <li>
          Submitting false, duplicated or altered payment proof is prohibited and may result in
          account suspension.
        </li>
      </ul>

      <h2>4. Escrow and delivery</h2>
      <div>
        <ul>
          <li>
            <strong>Escrow hold.</strong> Once your payment is approved, {RULES.brand.name} holds the
            funds. Sellers are not paid directly by buyers.
          </li>
          <li>
            <strong>Digital downloads.</strong> Private download links unlock when payment is
            confirmed and funds enter escrow. Files are licensed for your own use unless the listing
            states otherwise.
          </li>
          <li>
            <strong>Fixed-scope services.</strong> Service packs, website packs and preorders are
            delivered through the order page with deliverable files and/or a delivery note, within
            the delivery days stated on the listing. Deliverables must match the listed scope.
          </li>
          <li>
            <strong>Confirmation.</strong> When every item is delivered you may confirm delivery,
            which releases escrow to the seller immediately.
          </li>
          <li>
            <strong>Auto-release.</strong> If you neither confirm nor ask for a refund within{" "}
            {RULES.escrow.holdText} of the order being fully delivered, the escrow becomes eligible for
            automatic release to the seller.
          </li>
        </ul>
      </div>

      <h2>5. Disputes and refunds</h2>
      <ul>
        <li>
          If something is wrong with an order, ask for a refund from the order page within {RULES.escrow.holdText}{" "}
          after delivery. Escrow is frozen immediately while the dispute is open.
        </li>
        <li>
          An administrator reviews the listing, the delivery, the order history and evidence from both
          sides, then either refunds the buyer or releases the funds to the seller. The decision is
          recorded in the platform&apos;s audit log.
        </li>
        <li>
          Refund eligibility is described in the{" "}
          <Link href="/legal/refund">Refund Policy</Link>, which forms part of these Terms.
        </li>
      </ul>

      <h2>6. Selling</h2>
      <ul>
        <li>
          You must apply and be approved before listing. Listings cost{" "}
          <strong>ETB {RULES.listing.feeEtb}</strong> to publish and are reviewed by an administrator
          before going live.
        </li>
        <li>
          <strong>Commission.</strong> {RULES.brand.name} deducts a commission from each
          sale: {RULES.commission.summary}. Each order keeps the rate that applied when it was placed;
          the buyer never pays extra.
        </li>
        <li>
          <strong>Payouts.</strong> Released earnings can be withdrawn in weekly batches with a
          minimum of {formatETB(RULES.payouts.minAmountEtb)}. You may have{" "}
          {RULES.payouts.maxPendingRequestsPerSeller} payout request open at a time.
        </li>
        <li>
          <strong>KYC.</strong> We may require identity verification once your lifetime released
          sales reach {formatETB(RULES.kyc.lifetimeSalesThresholdEtb)} or before your{" "}
          {RULES.kyc.payoutCountThreshold}rd payout, whichever comes first.
        </li>
        <li>
          Seller-specific obligations (ownership of content, delivery standards, prohibited items)
          are set out in the <Link href="/legal/seller-terms">Seller Terms</Link>.
        </li>
      </ul>

      <h2>7. Acceptable use</h2>
      <p>You agree not to:</p>
      <ul>
        <li>Post illegal, hateful, deceptive, counterfeit or infringing content or products.</li>
        <li>
          Take transactions off-platform to avoid escrow, or ask buyers or sellers to pay outside
          the platform.
        </li>
        <li>Upload malware, harvest data or attempt to bypass access controls on private files.</li>
        <li>Misrepresent your identity, work or credentials.</li>
        <li>Manipulate reviews, ratings or the reporting system.</li>
      </ul>
      <p>
        You can report a listing using &ldquo;Report this listing&rdquo; on any product page.
        Administrators may remove listings, suspend accounts and cooperate with authorities.
      </p>

      <h2>8. Intellectual property</h2>
      <ul>
        <li>
          Sellers keep ownership of their work and grant {RULES.brand.name} a licence to host,
          display and deliver it to buyers for the purpose of operating the marketplace.
        </li>
        <li>
          Buyers receive the licence described in each listing. Redistribution or resale of
          downloaded files is prohibited unless the listing expressly permits it.
        </li>
        <li>
          The {RULES.brand.name} name, logo and platform software belong to us.
        </li>
      </ul>

      <h2>9. Limitation of liability</h2>
      <p>
        {RULES.brand.name} provides the platform and escrow service with reasonable care but is not
        the producer of seller content. To the extent permitted by law, our liability for any claim
        arising from an order is limited to the amount held in escrow for that order. Nothing in
        these Terms excludes liability that cannot be excluded by Ethiopian law.
      </p>

      <h2>10. Changes and termination</h2>
      <p>
        We may update these Terms and will change the &ldquo;Last updated&rdquo; date above. Continued
        use after changes take effect constitutes acceptance. You may stop using the marketplace at
        any time; obligations on open orders, disputes and payouts survive closure.
      </p>

      <h2>11. Contact</h2>
      <p>
        Questions about these Terms? <Link href="/contact">Contact support</Link> or read the{" "}
        <Link href="/help">Help &amp; FAQ</Link>.
      </p>
    </LegalPage>
  );
}
