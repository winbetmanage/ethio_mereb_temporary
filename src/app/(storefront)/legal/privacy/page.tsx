import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/storefront/LegalPage";
import { MARKETPLACE_RULES } from "@/config/marketplace";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Ethiomereb collects, uses, stores and protects personal data — including payment receipts, KYC documents and download logs.",
};

const RULES = MARKETPLACE_RULES;

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      description={`How ${RULES.brand.name} handles your personal information when you buy, sell or browse on the marketplace.`}
    >
      <p>
        This Privacy Policy explains what information {RULES.brand.name} (&ldquo;we&rdquo;,
        &ldquo;us&rdquo;) collects when you use the marketplace, why we collect it, how it is stored
        and the choices you have. It applies to buyers, sellers and visitors.
      </p>

      <h2>1. Information we collect</h2>
      <h3>Account information</h3>
      <ul>
        <li>
          Name, email address, phone number, hashed password and preferred language when you
          register or update your profile.
        </li>
        <li>
          Your role on the platform (buyer, seller or admin) and, for sellers, your store details
          (store name, bio, region, city, business phone and payout account details).
        </li>
      </ul>
      <h3>Order and payment information</h3>
      <ul>
        <li>
          Items in your cart, orders placed, the payment method you choose, the transaction reference,
          payer name, payer phone and the receipt image or PDF you upload.
        </li>
        <li>
          Delivery notes, order events, reports and dispute descriptions, including any evidence you
          attach.
        </li>
      </ul>
      <h3>Seller verification (KYC) information</h3>
      <ul>
        <li>
          When KYC is required (lifetime released sales of {RULES.kyc.lifetimeSalesThresholdEtb.toLocaleString("en-US")}{" "}
          ETB or before the {RULES.kyc.payoutCountThreshold}rd payout), we ask for the ID type, ID
          number, legal name and a scanned copy of your document.
        </li>
        <li>
          Payout requests, payout method details and payout history.
        </li>
      </ul>
      <h3>Usage and technical information</h3>
      <ul>
        <li>
          Session cookies used to keep you signed in, wishlist and cart contents, and download logs
          recording which files were accessed by which account and when.
        </li>
        <li>Audit log entries recording administrative actions and account status changes.</li>
      </ul>

      <h2>2. How we use your information</h2>
      <ul>
        <li>
          <strong>To operate orders and escrow.</strong> To create orders, verify manual payments,
          hold funds in escrow, deliver products and release or refund payments.
        </li>
        <li>
          <strong>To review sellers and payouts.</strong> To verify identities and payout accounts,
          comply with KYC requirements and process weekly payouts.
        </li>
        <li>
          <strong>To resolve disputes and moderate listings.</strong> To investigate disputes, review
          reported listings and enforce our Terms.
        </li>
        <li>
          <strong>To secure the platform.</strong> To detect fraud, abuse and suspicious activity,
          and to maintain audit logs of sensitive actions.
        </li>
        <li>
          <strong>To communicate with you.</strong> To respond to support requests and send
          transactional messages about your orders, payments, payouts and verification.
        </li>
      </ul>

      <h2>3. Legal and contractual basis</h2>
      <p>
        We process your information to perform our contract with you (operating your account and
        orders), to comply with legal and regulatory obligations (such as seller verification and
        record-keeping), for our legitimate interests in preventing fraud and securing the
        marketplace, and with your consent where we ask for it.
      </p>

      <h2>4. Manual payments and receipts</h2>
      <p>
        {RULES.brand.name} currently uses a <strong>manual payment flow</strong>: you send payment
        directly to the account shown at checkout and upload
        a receipt. Payment receipts are stored privately and are visible only to you (the buyer) and
        to authorised administrators reviewing your payment. Automated payment providers are not
        enabled in this version.
      </p>

      <h2>5. Who can see your information</h2>
      <ul>
        <li>
          <strong>Sellers</strong> see the order details needed to deliver: the items ordered, your
          name and the delivery note you provide. They do not see your payment receipt or KYC data.
        </li>
        <li>
          <strong>Administrators</strong> can access payment proofs, KYC submissions, dispute
          evidence, reports and audit logs to carry out reviews.
        </li>
        <li>
          <strong>Service providers</strong> that host our infrastructure and storage may process data
          on our behalf under confidentiality obligations.
        </li>
        <li>
          <strong>Authorities</strong> where required by law or to protect the rights and safety of
          users.
        </li>
      </ul>
      <p>We do not sell your personal information.</p>

      <h2>6. Storage, retention and security</h2>
      <ul>
        <li>
          Files you upload (receipts, product files, KYC documents, deliverables and dispute
          evidence) are stored privately and served only through access-controlled download routes.
        </li>
        <li>
          Passwords are stored as one-way hashes. Sessions use signed, HTTP-only cookies.
        </li>
        <li>
          Order, payment, payout and audit records are retained for as long as necessary to operate
          the marketplace and meet legal obligations.
        </li>
      </ul>

      <h2>7. Your rights</h2>
      <p>
        You may ask to access, correct or delete your personal information, or object to certain
        processing, by contacting{" "}
        <Link href="/contact">our support team</Link>. Some records (such as completed orders and
        payout history) may be retained where required for legal or accounting purposes. You can
        update your name, phone number and language from your Profile page at any time.
      </p>

      <h2>8. Cookies</h2>
      <p>
        We use a strictly necessary session cookie to keep you signed in. We do not use advertising
        trackers in this version.
      </p>

      <h2>9. Children</h2>
      <p>
        The marketplace is not intended for children under 18. If you believe a minor has created an
        account, please contact us so we can remove it.
      </p>

      <h2>10. Changes to this policy</h2>
      <p>
        We may update this policy as the marketplace evolves. Material changes will be reflected by
        the &ldquo;Last updated&rdquo; date at the top of this page.
      </p>
    </LegalPage>
  );
}
