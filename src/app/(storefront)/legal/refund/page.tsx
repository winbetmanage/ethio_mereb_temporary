import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/storefront/LegalPage";
import { getMarketplaceRules } from "@/server/services/settings.service";

export const metadata: Metadata = {
  title: "Refund Policy",
  description:
    "When Ethiomereb refunds orders, how escrow disputes work, and how approved refunds are paid back.",
};

export default async function RefundPolicyPage() {
  const RULES = await getMarketplaceRules();

  return (
    <LegalPage
      title="Refund Policy"
      description={`How refunds work on ${RULES.brand.name}, including the escrow dispute window, what happens before payment is confirmed, and how approved refunds are returned.`}
    >
      <p>
        Every order on {RULES.brand.name} is protected by escrow. Funds are held by the platform —
        not the seller — until you confirm delivery or the {RULES.escrow.holdAdjective} dispute window closes.
        This policy explains when you can get your money back and how disputes are decided.
      </p>

      <h2>1. Before your payment is confirmed</h2>
      <ul>
        <li>
          Orders awaiting payment or payment review never enter escrow. If you decide not to proceed,
          simply do not send payment — no seller is paid.
        </li>
        <li>
          If an administrator rejects your payment proof, the order is marked as rejected and you can
          submit a new proof from the order page. If you sent money that cannot be matched to an
          order, contact support with your transaction reference.
        </li>
      </ul>

      <h2>2. After payment is confirmed — the dispute window</h2>
      <p>
        Once payment is confirmed, the funds are held in escrow. You have{" "}
        <strong>{RULES.escrow.holdText} from the date the order is fully delivered</strong> to confirm
        delivery or ask for a refund. If you do neither, escrow becomes eligible for automatic release
        to the seller and refunds are no longer available through the dispute process.
      </p>

      <h3>When a refund is normally approved</h3>
      <ul>
        <li>
          <strong>Non-delivery.</strong> The seller did not deliver the order or its deliverables
          within the agreed timeline and the issue is not resolved during the dispute.
        </li>
        <li>
          <strong>Materially different from the listing.</strong> The delivered product or service
          does not match the description, fixed scope or deliverables shown on the listing.
        </li>
        <li>
          <strong>Defective or unusable digital files.</strong> Files are corrupted, incomplete or
          cannot be accessed, and the seller cannot provide a working replacement.
        </li>
        <li>
          <strong>Duplicate or fraudulent payment.</strong> An administrator confirms the order was
          paid twice or the payment was not authorised.
        </li>
        <li>
          <strong>Unlawful content.</strong> The listing breaches our Terms or infringes
          third-party rights.
        </li>
      </ul>

      <h3>When a refund is normally declined</h3>
      <ul>
        <li>
          You changed your mind after downloading a digital product that works as described. Digital
          downloads cannot be &ldquo;returned&rdquo; once accessed, unless materially different from
          the listing.
        </li>
        <li>
          The work matches the fixed scope but you want additional revisions or work beyond what the
          listing included.
        </li>
        <li>
          You confirmed delivery — confirmation releases escrow immediately and is final, except for
          duplicate or fraudulent payment.
        </li>
        <li>
          You did not raise the issue within the {RULES.escrow.holdAdjective} dispute window.
        </li>
        <li>
          Delays caused by information or materials the listing said the buyer must provide.
        </li>
      </ul>

      <h2>3. How to ask for a refund</h2>
      <ol>
        <li>
          Go to the order in <Link href="/orders">My orders</Link> and choose{" "}
          <strong>Ask for a refund</strong> while the order is eligible.
        </li>
        <li>
          Select a reason, describe what went wrong, leave a phone number or email where we can
          reach you, and attach any evidence (screenshots, files,
          messages). Evidence can be an image, PDF, short video or text file.
        </li>
        <li>
          Escrow is frozen immediately. The seller cannot be paid while the dispute is open.
        </li>
        <li>
          An administrator reviews the listing, delivery, order events and the evidence from both
          parties, and records a decision: <strong>refund the buyer</strong> or{" "}
          <strong>release the funds to the seller</strong>. The decision is written to the audit log.
        </li>
      </ol>

      <h2>4. How approved refunds are paid</h2>
      <ul>
        <li>
          Approved refunds are returned using the same payment method you used to pay, with the details associated with your payment or provided by you
          in the refund request.
        </li>
        <li>
          Refunds are processed manually by the admin team. Because payments are verified manually in
          this version, refunds are also made manually and may take several working days.
        </li>
        <li>
          The refund amount is the order total held in escrow. If an order contains multiple items,
          an administrator may refund the whole order or the affected portion, and the remainder is
          released to the seller as appropriate.
        </li>
        <li>
          Platform commission is not charged to buyers; where a partial refund is issued, commission
          is recalculated on the amount actually paid to the seller.
        </li>
      </ul>

      <h2>5. Chargebacks and payment disputes</h2>
      <p>
        Because payments are made directly via mobile money or bank transfer, chargebacks are not
        automatic. If you believe your account was used without authorisation, contact your payment
        provider and{" "}
        <Link href="/contact">our support team</Link> immediately. We may freeze the related order
        and escrow while the issue is investigated.
      </p>

      <h2>6. Sellers</h2>
      <p>
        If a dispute is resolved in the buyer&apos;s favour, the order is not released to the seller
        and any related pending earnings are reversed. Sellers should respond to disputes through the
        order page with evidence of delivery. Repeated disputes may lead to account review or
        suspension under the <Link href="/legal/seller-terms">Seller Terms</Link>.
      </p>

      <h2>7. Contact</h2>
      <p>
        Need help with an order? Read the <Link href="/help#escrow">escrow FAQ</Link> or{" "}
        <Link href="/contact">contact support</Link> with your order number.
      </p>
    </LegalPage>
  );
}
