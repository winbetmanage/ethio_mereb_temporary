"use client";

import type { CSSProperties } from "react";
import { IconAlertCircle, IconAlertTriangle, IconCircleCheck, IconInfoCircle } from "@tabler/icons-react";
import { Toaster as Sonner, toast, type ToasterProps } from "sonner";

/** shadcn/ui toast (Sonner) in Ethiomereb's colours. Mounted once in the root layout. */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      richColors
      closeButton
      duration={5000}
      mobileOffset={{ bottom: 80 }}
      icons={{
        success: <IconCircleCheck className="size-5" aria-hidden="true" />,
        error: <IconAlertCircle className="size-5" aria-hidden="true" />,
        warning: <IconAlertTriangle className="size-5" aria-hidden="true" />,
        info: <IconInfoCircle className="size-5" aria-hidden="true" />,
      }}
      toastOptions={{
        classNames: {
          toast: "!gap-3 !rounded-xl !p-4 !font-sans !text-[15px] !leading-snug !shadow-lift",
          icon: "!m-0 !size-5",
          title: "!font-medium",
        },
      }}
      style={
        {
          "--success-bg": "#043827",
          "--success-border": "#043827",
          "--success-text": "#ffffff",
          "--error-bg": "#fef2f2",
          "--error-border": "#fca5a5",
          "--error-text": "#991b1b",
        } as CSSProperties
      }
      {...props}
    />
  );
}

export { Toaster, toast };
