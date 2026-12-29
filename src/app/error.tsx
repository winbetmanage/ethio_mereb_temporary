"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { IconRotateClockwise } from "@tabler/icons-react";
import { Button } from "@/components/ui/Button";

/** Shown when a page fails to load, for example when the database is slow to answer. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">This page didn&apos;t load</h1>
      <p className="max-w-md text-[15px] leading-6 text-ink-muted">
        The connection was too slow or was interrupted. Try again in a moment.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button type="button" onClick={retry} disabled={pending}>
          <IconRotateClockwise className="size-4" aria-hidden="true" />
          {pending ? "Trying again…" : "Try again"}
        </Button>
        <Button href="/" variant="outline">
          Go to the storefront
        </Button>
      </div>
    </main>
  );
}
