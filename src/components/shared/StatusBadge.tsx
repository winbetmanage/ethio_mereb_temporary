import { Badge } from "@/components/ui/Badge";
import {
  DISPUTE_STATUS_META,
  ESCROW_STATUS_META,
  KYC_STATUS_META,
  LEDGER_ENTRY_META,
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  PAYOUT_STATUS_META,
  PRODUCT_STATUS_META,
  PRODUCT_TYPE_META,
  REPORT_STATUS_META,
  SELLER_STATUS_META,
  type StatusMeta,
} from "@/lib/utils/badges";
import { cn } from "@/lib/utils/cn";
import type {
  DisputeStatus,
  EscrowStatus,
  KycStatus,
  OrderStatus,
  PaymentStatus,
  PayoutStatus,
  ProductStatus,
  ProductType,
  ReportStatus,
  SellerLedgerEntryType,
  SellerStatus,
} from "@/types";

type StatusKind =
  | "order"
  | "payment"
  | "escrow"
  | "product"
  | "productType"
  | "seller"
  | "kyc"
  | "payout"
  | "dispute"
  | "report"
  | "ledger";

type StatusValueMap = {
  order: OrderStatus;
  payment: PaymentStatus;
  escrow: EscrowStatus;
  product: ProductStatus;
  productType: ProductType;
  seller: SellerStatus;
  kyc: KycStatus;
  payout: PayoutStatus;
  dispute: DisputeStatus;
  report: ReportStatus;
  ledger: SellerLedgerEntryType;
};

const META_MAPS: { [K in StatusKind]: Record<StatusValueMap[K], StatusMeta> } = {
  order: ORDER_STATUS_META,
  payment: PAYMENT_STATUS_META,
  escrow: ESCROW_STATUS_META,
  product: PRODUCT_STATUS_META,
  productType: PRODUCT_TYPE_META,
  seller: SELLER_STATUS_META,
  kyc: KYC_STATUS_META,
  payout: PAYOUT_STATUS_META,
  dispute: DISPUTE_STATUS_META,
  report: REPORT_STATUS_META,
  ledger: LEDGER_ENTRY_META,
};

export type StatusBadgeProps<K extends StatusKind = StatusKind> = {
  kind: K;
  status: StatusValueMap[K];
  /** Override the label (e.g. PRODUCT_TYPE_META.shortLabel for compact cards). */
  label?: string;
  dot?: boolean;
  className?: string;
};

/** Status → tone/label pill driven by the single *_META maps in lib/utils/badges. */
export function StatusBadge<K extends StatusKind>({
  kind,
  status,
  label,
  dot = true,
  className,
}: StatusBadgeProps<K>) {
  const meta = (META_MAPS[kind] as Record<string, StatusMeta | undefined>)[status as string];
  if (!meta) {
    return (
      <Badge tone="neutral" dot={dot} className={className}>
        {label ?? String(status)}
      </Badge>
    );
  }
  return (
    <Badge tone={meta.tone} dot={dot} className={cn(className)}>
      {label ?? meta.label}
    </Badge>
  );
}

export default StatusBadge;
