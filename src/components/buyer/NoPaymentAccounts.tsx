import { IconClock } from "@tabler/icons-react";

/** Shown instead of the payment form while no account is visible to buyers. */
export function NoPaymentAccounts() {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-accent/30 bg-accent-soft p-4 text-sm leading-6 text-accent-dark">
      <IconClock className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <p>
        <strong className="block font-semibold">You can&apos;t pay right now</strong>
        Please do not send any money yet. Try again a little later.
      </p>
    </div>
  );
}
