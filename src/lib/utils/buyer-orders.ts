import type { OrderStatus } from "@/types";
import type { Tone } from "./badges";

interface BuyerOrderCopy {
  label: string;
  /** What is happening, or what the customer should do now. */
  hint: string;
  action: string;
  tone: Tone;
}

/** Order statuses in everyday words, for the customer's own pages. */
export const BUYER_ORDER_COPY: Record<OrderStatus, BuyerOrderCopy> = {
  AWAITING_PAYMENT: {
    label: "Waiting for your payment",
    hint: "Send the money, then tell us you paid.",
    action: "Pay now",
    tone: "warning",
  },
  PAYMENT_UNDER_REVIEW: {
    label: "Checking your payment",
    hint: "We are checking your payment. You don't need to do anything.",
    action: "View order",
    tone: "info",
  },
  PAYMENT_REJECTED: {
    label: "Payment not accepted",
    hint: "See the reason, then try again.",
    action: "Fix payment",
    tone: "danger",
  },
  PAID_IN_ESCROW: {
    label: "Paid, seller is preparing it",
    hint: "We hold your money safely until you get your order.",
    action: "View order",
    tone: "brand",
  },
  DELIVERED: {
    label: "Delivered, please check it",
    hint: "If everything is fine, confirm that you received it.",
    action: "Check and confirm",
    tone: "warning",
  },
  COMPLETED: { label: "Finished", hint: "This order is complete.", action: "View order", tone: "success" },
  DISPUTED: {
    label: "Refund requested",
    hint: "Your money is on hold until an admin decides.",
    action: "View order",
    tone: "danger",
  },
  REFUNDED: { label: "Refunded", hint: "This order was refunded to you.", action: "View order", tone: "neutral" },
  CANCELLED: { label: "Cancelled", hint: "This order was cancelled.", action: "View order", tone: "neutral" },
};

/** Orders that wait for the customer to do something. */
export const NEEDS_BUYER_STATUSES: OrderStatus[] = ["AWAITING_PAYMENT", "PAYMENT_REJECTED", "DELIVERED"];

export const BUYER_ORDER_FILTERS = [
  { key: "all", label: "All", statuses: null },
  { key: "todo", label: "Needs you", statuses: NEEDS_BUYER_STATUSES },
  {
    key: "progress",
    label: "In progress",
    statuses: ["PAYMENT_UNDER_REVIEW", "PAID_IN_ESCROW", "DISPUTED"] as OrderStatus[],
  },
  { key: "finished", label: "Finished", statuses: ["COMPLETED", "REFUNDED", "CANCELLED"] as OrderStatus[] },
] as const;
