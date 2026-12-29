import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/storefront/LegalPage";
import { getMarketplaceRules } from "@/server/services/settings.service";
import { formatETB } from "@/lib/utils/money";

export const metadata: Metadata = {
  title: "Seller Terms",
  description:
    "Terms for selling on Ethiomereb: applications, listing rules, commissions, escrow delivery, payouts, KYC and prohibited items.",
};

export default async function SellerTermsPage() {
  const RULES = await getMarketplaceRules();

  return (
    <LegalPage
      title="Seller Terms"
      description={`These Seller Terms apply when you apply to sell on ${RULES.brand.name}, list products or receive payouts. They supplement our Terms of Service.`}
    >
      <p>
        As a seller on {RULES.brand.name} you are an independent creator or business — not an
        employee of the platform. These terms explain what you can list, how you get paid, and what
        we expect from you.
      </p>

      <h2>1. Applying to sell</h2>
      <ul>
        <li>
          You need an account in good standing. An administrator reviews your store details, bio
          and location before approval.
        </li>
        <li>
          Information you submit must be accurate. We may reject or later suspend a seller for false
          or misleading information or for breaching these terms.
        </li>
        <li>
          Administrator accounts cannot be seller accounts. Selling requires a separate buyer
          account that is upgraded on approval.
        </li>
        <li>You must be at least 18 years old and legally able to offer the services you list.</li>
      </ul>

      <h2>2. Commission and fees</h2>
      <ul>
        <li>
          <strong>Listing fee: ETB {RULES.listing.feeEtb}.</strong> Publishing listings is free.
        </li>
        <li>
          <strong>Commission: {RULES.commission.summary}</strong> of each sale. We may change the rate.
          Each order keeps the rate that applied when it was placed.
        </li>
        <li>
          Commission is deducted from your line total; the buyer always pays the listed price. Any
          payment processing costs are not charged to buyers as an extra platform fee.
        </li>
        <li>
          Prices must be between {formatETB(RULES.pricing.minProductPriceEtb)} and{" "}
          {formatETB(RULES.pricing.maxProductPriceEtb)} per item, in ETB, VAT inclusive.
        </li>
      </ul>

      <h2>3. Listings and review</h2>
      <ul>
        <li>
          Every new or edited listing is reviewed by an administrator before it goes live. We may
          approve it, request changes with notes, or reject it.
        </li>
        <li>
          You must describe what is included honestly. Fixed-scope listings (service packs, website
          packs and preorders) must show a clear scope summary, deliverables, delivery days and any
          buyer requirements.
        </li>
        <li>
          Digital download listings must include at least one private file. Upload only files you
          own or have the right to distribute.
        </li>
        <li>
          You may remove or update listings, but an edited listing may require re-review. Orders
          already placed are governed by the listing as it was at the time of purchase.
        </li>
      </ul>

      <h3>Prohibited items and conduct</h3>
      <ul>
        <li>Illegal content, malware, stolen or pirated materials, and counterfeit goods.</li>
        <li>
          Content that infringes copyright, trademark or other rights; adult or hateful content;
          misleading claims or fake credentials.
        </li>
        <li>
          Contact details or payment requests intended to move buyers off the platform.
        </li>
        <li>Manipulating reviews, sales, reports or other users&apos; accounts.</li>
      </ul>

      <h2>4. Delivery and escrow</h2>
      <ul>
        <li>
          <strong>You are not paid until escrow releases.</strong> Payment is held by{" "}
          {RULES.brand.name} until the order is delivered and the buyer confirms, or the{" "}
          {RULES.escrow.holdAdjective} window ends without a dispute.
        </li>
        <li>
          <strong>Digital downloads</strong> unlock automatically after payment is confirmed; make
          sure the files are final and usable.
        </li>
        <li>
          <strong>Service packs, website packs and preorders</strong> must be delivered through the{" "}
          <Link href="/seller-dashboard/orders">Sales &amp; Delivery</Link> page with deliverable
          files and/or a delivery note, within the delivery days shown on the listing.
        </li>
        <li>
          Deliverables must match the listed fixed scope. Additional work should be agreed as a
          separate listing or declined.
        </li>
        <li>
          If the buyer does not confirm and does not ask for a refund within {RULES.escrow.holdText} of the order
          being fully delivered, escrow becomes eligible for automatic release.
        </li>
      </ul>

      <h2>5. Disputes</h2>
      <ul>
        <li>
          A buyer may ask for a refund within {RULES.escrow.holdText} of delivery. Escrow is frozen while
          the dispute is open and you cannot request a payout from the frozen amount.
        </li>
        <li>
          You should respond with evidence of delivery (files, delivery note, timeline). An
          administrator decides whether to refund the buyer or release the funds to you. Decisions
          are recorded in the audit log.
        </li>
        <li>
          Repeated disputes, non-delivery or deliveries outside scope may result in listing removal,
          suspension or account closure.
        </li>
      </ul>

      <h2>6. Payouts</h2>
      <ul>
        <li>
          Released earnings become available in your balance. Earnings held for paid but undelivered
          orders remain &ldquo;pending in escrow&rdquo; until release.
        </li>
        <li>
          Payouts are batched <strong>weekly</strong> with a minimum of{" "}
          {formatETB(RULES.payouts.minAmountEtb)}. You may have{" "}
          {RULES.payouts.maxPendingRequestsPerSeller} payout request open at a time.
        </li>
        <li>
          Request payouts from your Payouts page. An administrator approves the request and is
          responsible for sending the funds to your {RULES.payouts.accountText} account.
        </li>
        <li>
          Keep your payout account details accurate and up to date. You are responsible for losses
          caused by incorrect details you provide.
        </li>
      </ul>

      <h2>7. KYC verification</h2>
      <ul>
        <li>
          We require identity verification when your lifetime released sales reach{" "}
          {formatETB(RULES.kyc.lifetimeSalesThresholdEtb)} or before your{" "}
          {RULES.kyc.payoutCountThreshold}rd payout — whichever comes first.
        </li>
        <li>
          Submit a valid national ID, passport, driver&apos;s licence or Kebele ID (front image or
          PDF) plus the legal name and document number from your Verification page.
        </li>
        <li>
          KYC documents are stored privately and reviewed only by administrators. Submitting false
          documents is grounds for immediate suspension and forfeiture of pending payouts where
          permitted by law.
        </li>
      </ul>

      <h2>8. Taxes</h2>
      <p>
        You are responsible for any income tax or other obligations on your earnings. Platform
        prices are VAT-inclusive; {RULES.brand.name} does not provide tax invoices on your behalf in
        this version.
      </p>

      <h2>9. Suspension and termination</h2>
      <ul>
        <li>
          We may suspend a store or remove listings for breach of these terms, fraud, repeated
          disputes, illegal content or risk to buyers.
        </li>
        <li>
          On suspension, your store is hidden, new listings cannot be submitted and pending payouts
          may be held while open orders and disputes are resolved.
        </li>
        <li>
          Completed orders and escrow obligations remain binding after suspension or closure.
        </li>
      </ul>

      <h2>10. Relationship and liability</h2>
      <p>
        You control your listings, pricing and delivery. You indemnify {RULES.brand.name} against
        claims arising from your content, your breach of these terms or your infringement of
        third-party rights. Our liability to you is limited to the commission we earned on the
        affected order, to the extent permitted by law.
      </p>

      <h2>11. Changes and contact</h2>
      <p>
        We may update these Seller Terms and will revise the &ldquo;Last updated&rdquo; date above.
        Questions? Read the <Link href="/seller-guide">seller guide</Link>, check{" "}
        <Link href="/pricing">pricing</Link> or <Link href="/contact">contact support</Link>.
      </p>
    </LegalPage>
  );
}
