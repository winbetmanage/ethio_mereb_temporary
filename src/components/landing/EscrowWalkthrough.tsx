"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  IconArrowRight,
  IconBuildingStore,
  IconFileCheck,
  IconRotate2,
  IconShieldCheck,
  IconUser,
} from "@tabler/icons-react";
import { Button } from "@/components/shadcn/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/shadcn/tabs";
import { cn } from "@/lib/utils/cn";

export interface EscrowWalkthroughProps {
  examplePrice: string;
  sellerReceives: string;
  /** "7 days" */
  holdText: string;
  /** "Telebirr or CBE" */
  paymentText: string;
}

/** Centre of each party's column on the track. */
const AT = { buyer: "16.667%", escrow: "50%", seller: "83.333%" } as const;

const PARTIES = [
  { key: "buyer", label: "You", icon: IconUser },
  { key: "escrow", label: "Ethiomereb", icon: IconShieldCheck },
  { key: "seller", label: "Seller", icon: IconBuildingStore },
] as const;

type Party = (typeof PARTIES)[number]["key"];

/** Interactive example order showing who holds the money at each step. */
export function EscrowWalkthrough({ examplePrice, sellerReceives, holdText, paymentText }: EscrowWalkthroughProps) {
  const reduceMotion = useReducedMotion();

  const steps: { value: string; label: string; title: string; body: string; money: Party; work: Party }[] = [
    {
      value: "pay",
      label: "You pay",
      title: "Send the exact total",
      body: `Pay with ${paymentText}, then give us your transaction ID or a screenshot.`,
      money: "buyer",
      work: "seller",
    },
    {
      value: "hold",
      label: "We hold it",
      title: "Your payment is checked and held",
      body: "An admin checks that the money arrived. From then on Ethiomereb holds the money, and the seller can see the order is paid.",
      money: "escrow",
      work: "seller",
    },
    {
      value: "deliver",
      label: "Work arrives",
      title: "You get what you bought",
      body: "Downloads unlock as soon as the payment is confirmed. Services and websites arrive on your order page. The money still has not moved.",
      money: "escrow",
      work: "buyer",
    },
    {
      value: "release",
      label: "Seller is paid",
      title: "Confirm, and the seller is paid",
      body: `Happy with it? Confirm delivery. If something is wrong, ask for a refund within ${holdText} and the money stays frozen while an admin reviews both sides.`,
      money: "seller",
      work: "buyer",
    },
  ];

  const [current, setCurrent] = useState(steps[0]!.value);
  const index = steps.findIndex((step) => step.value === current);
  const step = steps[index]!;
  const isLast = index === steps.length - 1;
  const transition = reduceMotion ? { duration: 0 } : ({ type: "spring", stiffness: 120, damping: 20 } as const);

  return (
    <Tabs value={current} onValueChange={setCurrent} className="overflow-hidden rounded-3xl border border-line bg-white">
      <TabsList
        aria-label="Steps of an order"
        className="grid h-auto w-full grid-cols-2 gap-1 rounded-none bg-surface-muted p-2 sm:grid-cols-4"
      >
        {steps.map((item) => (
          <TabsTrigger key={item.value} value={item.value} className="rounded-2xl px-2">
            {item.label}
          </TabsTrigger>
        ))}
      </TabsList>

      <div className="px-4 pb-6 pt-8 sm:px-8 sm:pb-8">
        <p className="text-center text-sm text-ink-muted">Example order of {examplePrice}</p>

        <div className="mt-6" aria-hidden="true">
          <div className="grid grid-cols-3 text-center">
            {PARTIES.map((party) => {
              const holding = party.key === step.money;
              return (
                <div key={party.key} className="flex flex-col items-center gap-2">
                  <span
                    className={cn(
                      "flex size-14 items-center justify-center rounded-full transition-colors",
                      holding ? "bg-forest text-sun" : "bg-surface-muted text-ink-muted",
                    )}
                  >
                    <party.icon className="size-6" />
                  </span>
                  <span className="text-[15px] font-semibold text-ink">{party.label}</span>
                </div>
              );
            })}
          </div>

          <div className="relative mt-5 h-11">
            <span className="absolute inset-x-[16.667%] top-1/2 h-1 -translate-y-1/2 rounded-full bg-sun" />
            <motion.span
              className="absolute top-0 h-11"
              initial={false}
              animate={{ left: AT[step.money] }}
              transition={transition}
            >
              <span className="flex h-11 -translate-x-1/2 items-center whitespace-nowrap rounded-full bg-gold px-3 text-[15px] font-bold tabular-nums text-forest sm:px-4">
                {isLast ? sellerReceives : examplePrice}
              </span>
            </motion.span>
          </div>

          <div className="relative mt-3 h-11">
            <span className="absolute inset-x-[16.667%] top-1/2 h-1 -translate-y-1/2 rounded-full bg-brand-light" />
            <motion.span
              className="absolute top-0 h-11"
              initial={false}
              animate={{ left: AT[step.work] }}
              transition={transition}
            >
              <span className="flex h-11 -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-brand-dark px-3 text-[15px] font-semibold text-white sm:px-4">
                <IconFileCheck className="size-4" />
                Product
              </span>
            </motion.span>
          </div>
        </div>

        {steps.map((item) => (
          <TabsContent key={item.value} value={item.value} className="mt-8">
            <h3 className="text-xl font-bold text-ink">{item.title}</h3>
            <p className="mt-2 min-h-[5.25rem] max-w-prose text-base leading-7 text-ink-muted">{item.body}</p>
          </TabsContent>
        ))}

        <Button
          variant="outline"
          className="mt-5"
          onClick={() => setCurrent(steps[isLast ? 0 : index + 1]!.value)}
        >
          {isLast ? "Start again" : "Next step"}
          {isLast ? <IconRotate2 aria-hidden="true" /> : <IconArrowRight aria-hidden="true" />}
        </Button>
        {isLast ? (
          <p className="mt-4 text-sm text-ink-muted">
            The seller receives {sellerReceives} after our commission. You pay only the listed price.
          </p>
        ) : null}
      </div>
    </Tabs>
  );
}
